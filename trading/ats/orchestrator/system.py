"""Master orchestrator: one deterministic trading cycle.

Order of operations each cycle (protective work first):
  1. kill switch / mode       2. broker health + order reconciliation + position check
  3. account state, snapshot  4. circuit breakers (may PAUSE / EMERGENCY_STOP)
  5. protective exits (stops, strategy exits) – run in every mode except SHADOW
  6. new opportunities (only if mode allows): scan -> analyse -> rank -> 17-step gate -> execute
LLM agents are consulted only inside step 6 and can only tighten decisions.
"""
from __future__ import annotations

import json
import tomllib
from dataclasses import dataclass, field
from datetime import datetime, time
from decimal import Decimal
from pathlib import Path

from ats.agents.analysts import DevilsAdvocate, NewsSentimentAgent, rank_opportunities, technical_snapshot
from ats.clients.broker import BrokerClient, BrokerError, PaperBroker
from ats.core.clock import Clock, to_zurich
from ats.core.money import D, money
from ats.core.types import (DataOrigin, Decision, Instrument, OperatingMode as M, OrderRequest, Side, Signal)
from ats.database.db import Database
from ats.execution.engine import ExecutionEngine, ExecutionError, client_order_id_for
from ats.market_data.providers import MarketDataProvider, SyntheticProvider
from ats.market_data.quality import check_bars, check_quote
from ats.orchestrator.gate import GateInputs, make_decision_id, run_gate
from ats.portfolio.accounting import (build_book, consecutive_losses, correlated_exposure, correlation_matrix,
                                      period_starts, pnl_since)
from ats.risk_management.capital import risk_capital
from ats.risk_management.engine import AccountState, RiskEngine
from ats.risk_management.kill_switch import ModeManager
from ats.risk_management.policy import RiskPolicy, is_policy_approved, load_policy
from ats.strategies.library import build

ROOT = Path(__file__).resolve().parents[2]


@dataclass
class CycleReport:
    ts: str
    mode: str
    actions: list[str] = field(default_factory=list)
    decisions: list[dict] = field(default_factory=list)
    issues: list[str] = field(default_factory=list)


class TradingSystem:
    def __init__(self, db: Database, provider: MarketDataProvider, broker: BrokerClient, clock: Clock,
                 policy: RiskPolicy | None = None, app_cfg: dict | None = None, data_dir: Path | None = None,
                 router=None, news_source=None):
        self.db, self.md, self.broker, self.clock = db, provider, broker, clock
        self.policy = policy or load_policy()
        self.cfg = app_cfg or tomllib.loads((ROOT / "configs" / "app.toml").read_text())
        self.data_dir = Path(data_dir or ROOT / self.cfg["runtime"]["data_dir"])
        self.modes = ModeManager(db, self.data_dir)
        self.risk = RiskEngine(self.policy)
        p = self.policy
        self.exe = ExecutionEngine(db, broker, clock, int(p.get("orders.max_orders_per_minute")),
                                   int(p.get("orders.max_order_retries")),
                                   entry_guard=lambda: self.modes.can_open_positions())
        self.router = router
        ag = self.cfg["agents"]
        # LLM agents are consulted only in AI_ASSISTED mode; in ALGORITHM_ONLY everything is deterministic
        ai_on = router is not None and router.ai_mode == "AI_ASSISTED"
        self.advocate = DevilsAdvocate(router, ai_on and ag.get("use_llm_devils_advocate", False))
        self.news = NewsSentimentAgent(router if (ai_on and ag.get("use_llm_news")) else None, news_source)
        if db.get_state("mode") is None:
            db.set_state("mode", self.cfg["runtime"]["initial_mode"])
        if db.get_state("start_capital") is None:
            db.set_state("start_capital", str(p.dec("capital.start_capital")))

    # ------------------------------------------------------------ helpers
    def instrument(self, symbol: str) -> Instrument:
        if isinstance(self.md, SyntheticProvider):
            return Instrument(symbol, SyntheticProvider.CLASSES.get(symbol, "equity_etf"), "CHF")
        ac = self.cfg.get("data", {}).get("asset_class", "crypto")
        return Instrument(symbol, ac, self.md.quote_currency(symbol), Decimal("0.00000001"), Decimal("0.00000001"))

    def fx(self, symbol: str, now: datetime | None = None) -> Decimal:
        return self.md.fx_to_chf(symbol, None if self.live_quotes else now)

    @property
    def live_quotes(self) -> bool:
        return bool(getattr(self.md, "live", False))

    def quote(self, symbol: str, now: datetime):
        return self.md.quote(symbol, None if self.live_quotes else now)

    def is_live(self) -> bool:
        live_cap = self.policy.dec("capital.live_capital") if "live_capital" in self.policy.raw.get("capital", {}) else Decimal(0)
        return self.modes.mode == M.RUNNING and self.broker.origin == DataOrigin.LIVE and live_cap > 0

    def strategy_status(self, name: str) -> tuple[str, dict]:
        rows = self.db.q("SELECT status, metrics FROM strategy_registry WHERE name=? ORDER BY updated_at DESC LIMIT 1", (name,))
        if not rows:
            return "UNVALIDATED", {}
        return rows[0]["status"], json.loads(rows[0]["metrics"] or "{}")

    def within_hours(self, now: datetime) -> bool:
        if isinstance(self.md, SyntheticProvider):
            return True  # simulated market has no session
        th = self.policy.get("markets.trading_hours")
        z = to_zurich(now)
        s, e = (time.fromisoformat(th["start"]), time.fromisoformat(th["end"]))
        return z.isoweekday() in th["days"] and s <= z.time() <= e

    def cost_bps(self, symbol: str | None = None) -> Decimal:
        """Expected round-trip cost in bp: entry fee (maker if post-only) + exit taker fee +
        slippage both ways + spread + FX conversion both ways (USD-quoted pairs only)."""
        fees = self.cfg.get("fees")
        if not fees:   # legacy / synthetic configuration
            pb = self.cfg["paper_broker"]
            return D(pb["fee_bps"]) * 2 + D(pb["slippage_bps"]) * 2 + Decimal(4)
        entry = D(fees["maker_bps"]) if self.cfg.get("execution", {}).get("entry_style") == "maker" else D(fees["taker_bps"])
        fx = D(fees.get("fx_bps", "0")) * 2 if symbol and self.md.quote_currency(symbol) != "CHF" else Decimal(0)
        return entry + D(fees["taker_bps"]) + D(fees["slippage_bps"]) * 2 + D(fees.get("spread_bps", "2")) + fx

    # ------------------------------------------------------------ account
    def account_state(self, now: datetime) -> AccountState:
        book = build_book(self.db)
        cash = money(self.broker.get_cash())
        pos_vals, unreal = {}, Decimal(0)
        for s, p in book.positions.items():
            px = self.quote(s, now).bid * self.fx(s, now)          # CHF
            pos_vals[s] = {"value": money(p.qty * px), "asset_class": self.instrument(s).asset_class}
            unreal += (px - p.avg_cost) * p.qty
        invested = sum((v["value"] for v in pos_vals.values()), Decimal(0))
        equity = money(cash + invested)
        # pending entry orders count against position/exposure limits (they may fill any moment)
        for r in self.exe.open_orders():
            if r["side"] == "BUY":
                pending = money((D(r["qty"]) - D(r["filled_qty"])) * D(r["limit_price"]) * self.fx(r["symbol"], now))
                cur = pos_vals.get(r["symbol"], {"value": Decimal(0), "asset_class": self.instrument(r["symbol"]).asset_class})
                pos_vals[r["symbol"]] = {"value": cur["value"] + pending, "asset_class": cur["asset_class"]}
        peak = max(D(self.db.get_state("peak_equity", str(equity))), equity)
        self.db.set_state("peak_equity", str(peak))
        starts = period_starts(now)
        ai_chf = self.ai_costs_chf()
        rc = risk_capital(self.policy, book.realized, book.fees, ai_chf, Decimal(0), unreal)
        return AccountState(equity, cash, self.exe.reserved_cash(), peak,
                            pnl_since(self.db, equity, starts["day"]), pnl_since(self.db, equity, starts["week"]),
                            pnl_since(self.db, equity, starts["month"]), consecutive_losses(book), pos_vals,
                            {r["symbol"] for r in self.exe.open_orders()},
                            len(self.db.q("SELECT 1 FROM orders WHERE created_at >= ?", (starts["day"].isoformat(),))),
                            risk_capital=rc)

    def ai_costs_chf(self) -> Decimal:
        rows = self.db.q("SELECT cost_usd FROM ai_usage")
        rate = self.router.usd_chf if self.router else Decimal("0.80")
        return sum((D(r["cost_usd"]) for r in rows), Decimal(0)) * rate

    def snapshot(self, now: datetime, acct: AccountState) -> None:
        invested = sum((v["value"] for v in acct.positions.values()), Decimal(0))
        self.db.x("INSERT OR REPLACE INTO equity_snapshots(ts,equity,cash,invested,origin) VALUES(?,?,?,?,?)",
                  (now.isoformat(), str(acct.equity), str(acct.cash), str(invested), self.broker.origin.value))

    # ------------------------------------------------------------ cycle
    def run_cycle(self) -> CycleReport:
        now = self.clock.now()
        rep = CycleReport(now.isoformat(), self.modes.mode.value)
        self.db.heartbeat("orchestrator", "OK", rep.mode)

        # 1b. live mode requires a CURRENTLY valid owner approval (re-checked every cycle)
        if self.modes.mode == M.RUNNING and not is_policy_approved(self.policy)[0]:
            self._incident("risk", "CRITICAL", "policy_not_approved", "RUNNING without valid approval")
            self._safer(M.PAUSED, "risk policy approval invalid", rep)

        # 2. broker + reconciliation
        try:
            if not self.broker.is_healthy():
                raise BrokerError("health check failed")
            rep.issues += self.exe.reconcile_all()
            ttl = self.cfg.get("execution", {}).get("entry_ttl_hours")
            if ttl:
                n = self.exe.cancel_stale(int(float(ttl) * 3600))
                if n:
                    rep.actions.append(f"cancelled {n} unfilled entry order(s) after {ttl} h")
            mism = self.exe.position_mismatches()
            if mism:
                rep.issues.append(f"position mismatch {mism}")
                self._incident("reconciliation", "CRITICAL", "position_mismatch", str(mism))
                self._safer(M.SAFE_MODE, "position mismatch with broker", rep)
        except BrokerError as e:
            rep.issues.append(f"broker: {e}")
            self._incident("broker", "HIGH", "broker_unavailable", str(e))
            self._safer(M.SAFE_MODE, f"broker unavailable: {e}", rep)
            return rep
        except Exception as e:   # unexpected bug in reconciliation: contain it, keep protecting positions
            rep.issues.append(f"reconciliation error: {type(e).__name__}: {e}")
            self._incident("reconciliation", "CRITICAL", type(e).__name__, str(e)[:500])
            self._safer(M.SAFE_MODE, "reconciliation error", rep)
        if self.db.q("SELECT 1 FROM incidents WHERE severity='CRITICAL' AND status='OPEN' LIMIT 1"):
            self._safer(M.SAFE_MODE, "open CRITICAL incident", rep)

        # 3 + 4. account & circuit breakers
        acct = self.account_state(now)
        self.snapshot(now, acct)
        target, why = self.risk.circuit_breakers(acct)
        if target == "EMERGENCY_STOP":
            self.modes.emergency_stop(why)
            rep.actions.append(f"EMERGENCY_STOP: {why}")
        elif target == "PAUSED":
            self._safer(M.PAUSED, why, rep)
        if self.router is not None and self.router.budget_status(now)["exhausted"]:   # only in AI_ASSISTED
            self._safer(M.PAUSED, "AI budget exhausted", rep)

        # 5. protective exits – in EVERY mode (SHADOW only means: no new entries)
        try:
            self.manage_positions(now, rep)
        except Exception as e:
            rep.issues.append(f"exit management error: {type(e).__name__}: {e}")
            self._incident("execution", "CRITICAL", "exit_management_error", str(e)[:500])
            self._safer(M.SAFE_MODE, "exit management error", rep)

        # 6. new positions
        mode = self.modes.mode
        rep.mode = mode.value
        if mode in (M.RUNNING, M.PAPER_TRADING, M.SHADOW_TRADING):
            self.scan_and_trade(now, acct, rep, execute=mode != M.SHADOW_TRADING)
        else:
            rep.actions.append(f"no new positions (mode {mode.value})")
        self.db.heartbeat("orchestrator", "OK", f"cycle done {rep.mode}")
        return rep

    def _safer(self, target: M, why: str, rep: CycleReport) -> None:
        try:
            self.modes.system_transition(target, why)
            rep.actions.append(f"mode -> {target.value}: {why}")
        except Exception:
            pass  # already in an equal/safer mode

    def _incident(self, comp, sev, kind, msg):
        self.db.x("INSERT INTO incidents(ts,component,severity,kind,message) VALUES(?,?,?,?,?)",
                  (self.clock.now().isoformat(), comp, sev, kind, msg))

    # ------------------------------------------------------------ exits
    MAX_EXIT_ATTEMPTS_PER_DAY = 3

    def _stop_from_orders(self, sym: str) -> str | None:
        r = self.db.q("SELECT stop_loss FROM orders WHERE symbol=? AND side='BUY' AND stop_loss IS NOT NULL "
                      "AND CAST(filled_qty AS REAL) > 0 ORDER BY created_at DESC LIMIT 1", (sym,))
        return r[0]["stop_loss"] if r else None

    def manage_positions(self, now: datetime, rep: CycleReport) -> None:
        book = build_book(self.db)
        meta = self.db.get_state("position_meta", {})
        slip = self.policy.dec("instruments.max_limit_slippage_bps") / Decimal(10000)
        for sym, pos in book.positions.items():
            m = meta.setdefault(sym, {})
            if not m.get("stop"):
                recovered = self._stop_from_orders(sym)
                if recovered:
                    m["stop"] = recovered
                    rep.issues.append(f"{sym}: stop restored from order record")
                else:
                    self._incident("risk", "CRITICAL", "position_without_stop", sym)
                    self._safer(M.SAFE_MODE, f"position {sym} has no stop", rep)
            q = self.quote(sym, now)
            reason = None
            if m.get("stop") and q.bid <= D(m["stop"]):
                reason = "stop_loss"
            elif m.get("strategy"):
                df = self.md.bars(sym, now, 400)
                if bool(build(m["strategy"]).generate(df)["exit"].iloc[-1]):
                    reason = "strategy_exit"
            if not reason:
                continue
            open_for_sym = [r for r in self.exe.open_orders() if r["symbol"] == sym]
            if any(r["side"] == "SELL" for r in open_for_sym):
                continue                                   # exit already working
            for r in open_for_sym:                         # resting/partial ENTRY must never block the exit
                try:
                    bo = self.broker.cancel_order(r["client_order_id"])
                    self.exe._apply_broker_state(r["client_order_id"], bo)
                    rep.actions.append(f"CANCEL entry {r['client_order_id']} before exit")
                except Exception as e:
                    rep.issues.append(f"cancel {r['client_order_id']}: {e}")
            pos_qty = build_book(self.db).positions.get(sym, pos).qty
            day_prefix = f"exit:{now.date()}"
            attempts = len(self.db.q("SELECT 1 FROM orders WHERE symbol=? AND side='SELL' AND created_at >= ? "
                                     "AND status IN ('REJECTED','CANCELED','EXPIRED')",
                                     (sym, period_starts(now)["day"].isoformat())))
            if attempts >= self.MAX_EXIT_ATTEMPTS_PER_DAY:
                self._incident("execution", "CRITICAL", "exit_failed", f"{sym}: {attempts} failed exit attempts today")
                self._safer(M.SAFE_MODE, f"exit for {sym} failing", rep)
                continue
            cid = client_order_id_for(f"{sym}|{m.get('entry_decision', 'manual')}", f"{day_prefix}:{attempts}")
            req = OrderRequest(cid, sym, Side.SELL, pos_qty, "limit", (q.bid * (1 - slip)).quantize(Decimal("0.00000001")),
                               decision_id=m.get("entry_decision"), reduce_only=True, fx_to_chf=self.fx(sym, now))
            try:
                st = self.exe.submit(req, self.broker.get_cash())
                rep.actions.append(f"EXIT {sym} {pos_qty} ({reason}) -> {st.value}")
                if st.value == "FILLED":
                    meta.pop(sym, None)
                elif st.value in ("REJECTED", "CANCELED"):
                    self._incident("execution", "HIGH", "exit_rejected", f"{sym} exit {cid} -> {st.value}")
            except ExecutionError as e:
                rep.issues.append(f"exit {sym}: {e}")
                self._incident("execution", "HIGH", "exit_not_placed", f"{sym}: {e}")
        keep = set(build_book(self.db).positions) | {r["symbol"] for r in self.exe.open_orders()}
        meta = {s: v for s, v in meta.items() if s in keep}
        self.db.set_state("position_meta", meta)

    # ------------------------------------------------------------ entries
    def turnover_ytd_chf(self, now: datetime) -> tuple[Decimal, Decimal]:
        from datetime import timezone as _tz
        y0 = to_zurich(now).replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0).astimezone(_tz.utc)
        rows = self.db.q("SELECT qty, price, fx_to_chf FROM fills WHERE ts >= ?", (y0.isoformat(),))
        vol = sum((D(r["qty"]) * D(r["price"]) * D(r["fx_to_chf"]) for r in rows), Decimal(0))
        base_row = self.db.q("SELECT equity FROM equity_snapshots WHERE ts >= ? ORDER BY ts LIMIT 1", (y0.isoformat(),))
        base = D(base_row[0]["equity"]) if base_row else self.policy.dec("capital.start_capital")
        return vol, base

    def scan_and_trade(self, now: datetime, acct: AccountState, rep: CycleReport, execute: bool) -> None:
        p = self.policy
        tg = self.cfg.get("tax_guard", {})
        if tg.get("enabled"):
            vol, base = self.turnover_ytd_chf(now)
            if vol >= base * D(str(tg.get("max_turnover_multiple", 5))):
                rep.actions.append(f"tax guard: turnover {vol:.0f} CHF >= {tg.get('max_turnover_multiple')}x {base:.0f} CHF – no new entries")
                return
        closes, candidates = {}, []
        for sym in p.approved_symbols:
            try:
                df = self.md.bars(sym, now, 400)
            except Exception as e:
                rep.issues.append(f"data {sym}: {e}")
                continue
            closes[sym] = df["close"]
            bq = check_bars(df, now, int(p.get("per_trade.max_bar_age_days")))
            snap = technical_snapshot(df) if len(df) >= 210 else None
            for strat_name in self.cfg["strategies"]["enabled"]:
                strat = build(strat_name)
                sig_df = strat.generate(df)
                if not bool(sig_df["entry"].iloc[-1]) or snap is None:
                    continue
                status, stats = self.strategy_status(strat_name)
                stop_dist = float(sig_df["stop_dist"].iloc[-1])
                last = float(df["close"].iloc[-1])
                sig = Signal(sym, strat_name, Side.BUY, min(1.0, max(0.0, snap["efficiency"])),
                             D(round(last, 4)), D(round(last - stop_dist, 4)), None,
                             float(stats.get("expectancy_ret", 0.0)), float(stats.get("win_rate", 0.0)),
                             str(sig_df["regime"].iloc[-1]), f"{strat_name} entry on {df.index[-1].date()}",
                             df.index[-1].to_pydatetime(), self.md.origin, snap)
                candidates.append({"sig": sig, "df": df, "snap": snap, "bq": bq, "status": status, "stats": stats,
                                   "strat": strat, "strength": sig.strength,
                                   "stop_dist_bps": stop_dist / last * 1e4,
                                   "net_edge_bps": sig.expected_return * 1e4 - float(self.cost_bps(sym))})
        if not candidates:
            rep.actions.append("scan: no qualified signals -> NO_TRADE")
            return
        corr = correlation_matrix(closes) if len(closes) > 1 else None
        for c in candidates:
            c["max_corr"] = max([float(corr.loc[c["sig"].symbol, s]) for s in acct.positions if corr is not None and s in corr.columns] or [0.0])
        ranked = rank_opportunities(candidates)
        seen_symbols = set()
        for rank, c in enumerate(ranked, start=1):
            sig: Signal = c["sig"]
            inst = self.instrument(sig.symbol)
            q = self.quote(sig.symbol, now)
            fx = self.fx(sig.symbol, now)
            qq = check_quote(q, now, float(p.get("per_trade.max_data_age_seconds")), float(c["df"]["close"].iloc[-1]),
                             intraday=self.cfg["data"].get("intraday", False))
            snap = c["snap"]
            pos_vals = {s: v["value"] for s, v in acct.positions.items()}
            corr_exp = correlated_exposure(sig.symbol, corr, pos_vals, float(p.get("portfolio.correlation_threshold"))) if corr is not None else Decimal(0)
            verdict = self.risk.evaluate(sig, inst, q, acct, D(round(snap["adv_value"], 2)) * fx, D(round(snap["adv_volume"], 8)),
                                         self.cost_bps(sig.symbol), corr_exp, fx_to_chf=fx)
            gap_loss = money(verdict.qty * (q.ask - sig.stop_loss) * 2 * fx) if verdict.qty else Decimal(0)
            adv = self.advocate.review(sig, c["df"], snap, {"oos_trades": c["stats"].get("trades", 0)})
            news = self.news.assess(sig.symbol)
            first_for_symbol = sig.symbol not in seen_symbols
            seen_symbols.add(sig.symbol)
            gi = GateInputs(sig, inst, q, c["bq"], qq, c["status"], c["stats"], snap["regime"], c["strat"].allowed_regimes,
                            self.cost_bps(sig.symbol), {"stop_loss_chf": verdict.risk_amount, "gap_through_stop_chf": gap_loss},
                            rank, c["beats_no_trade"] and first_for_symbol, news, adv, acct, verdict,
                            self.broker.is_healthy(), self.within_hours(now), self.modes.can_open_positions(),
                            self.is_live(), self.cfg["agents"].get("news_unknown_policy", "allow_sim"))
            rec = run_gate(gi, now)
            if rec.decision == Decision.APPROVED:
                slip = p.dec("instruments.max_limit_slippage_bps") / Decimal(10000)
                if self.cfg.get("execution", {}).get("entry_style") == "maker":
                    rec.limit_price = str(q.bid)                        # post-only at best bid (maker fee)
                else:
                    rec.limit_price = str((q.ask * (1 + slip)).quantize(Decimal("0.00000001")))
            self.db.x("INSERT OR IGNORE INTO decisions(decision_id,ts,symbol,strategy,decision,reasons,record) VALUES(?,?,?,?,?,?,?)",
                      (rec.decision_id, rec.ts, rec.symbol, rec.strategy, rec.decision.value, json.dumps(rec.reasons), rec.to_json()))
            rep.decisions.append({"symbol": rec.symbol, "strategy": rec.strategy, "decision": rec.decision.value,
                                  "reasons": rec.reasons[:4]})
            if rec.decision == Decision.APPROVED and execute:
                maker = self.cfg.get("execution", {}).get("entry_style") == "maker"
                req = OrderRequest(client_order_id_for(rec.decision_id), sig.symbol, Side.BUY, D(rec.qty), "limit",
                                   D(rec.limit_price), sig.stop_loss, rec.decision_id, post_only=maker, fx_to_chf=fx)
                est_fee = D(rec.qty) * D(rec.limit_price) * self.cost_bps(sig.symbol) / Decimal(10000)
                try:
                    st = self.exe.submit(req, self.broker.get_cash(), est_fee=est_fee)
                    rep.actions.append(f"ENTRY {sig.symbol} {rec.qty} @<= {rec.limit_price} [{sig.strategy}] -> {st.value}")
                    meta = self.db.get_state("position_meta", {})
                    meta[sig.symbol] = {"stop": str(sig.stop_loss), "strategy": sig.strategy, "entry_decision": rec.decision_id}
                    self.db.set_state("position_meta", meta)
                    acct = self.account_state(now)   # refresh exposures before next candidate
                except ExecutionError as e:
                    rep.issues.append(f"entry {sig.symbol}: {e}")


def build_paper_system(db_path: str = ":memory:", start_offset_days: int = 1500, data_dir: Path | None = None,
                       seed: int = 42):
    """Convenience factory: synthetic data + paper broker, clock positioned inside the data."""
    from ats.core.clock import FixedClock
    md = SyntheticProvider(seed=seed)
    first = md.data[md.symbols()[0]].index
    clock = FixedClock(first[start_offset_days].to_pydatetime())
    policy = load_policy()
    db = Database(db_path)
    broker = PaperBroker(policy.dec("capital.start_capital"), lambda s: md.quote(s, clock.now()), clock)
    sysm = TradingSystem(db, md, broker, clock, policy, data_dir=data_dir)
    return sysm, md, clock
