"""Execution engine – deterministic, idempotent, crash-safe.

Rules (from KNOWN_ISSUES / failure database):
  * client_order_id is derived deterministically from the decision id -> a retried decision
    can never create a second order.
  * capital is reserved atomically in the same DB transaction that creates the order row.
  * on timeout the order goes to UNKNOWN; we reconcile with the broker BEFORE anything else.
    A resend happens only if the broker proves it never saw the order, and re-uses the same id.
  * bounded retries with exponential backoff; then incident + SAFE_MODE.
"""
from __future__ import annotations

import hashlib
import time
from collections import deque
from datetime import datetime, timezone
from decimal import Decimal

from ats.clients.broker import BrokerClient, BrokerError, BrokerTimeout
from ats.core.clock import Clock
from ats.core.money import D, money
from ats.core.types import TERMINAL_STATUSES, OrderRequest, OrderStatus, Side
from ats.database.db import Database
from ats.execution.state_machine import IllegalTransition, transition


class ExecutionError(Exception):
    pass


class RateLimiter:
    def __init__(self, max_per_minute: int, clock: Clock):
        self.max, self.clock, self.events = max_per_minute, clock, deque()

    def allow(self) -> bool:
        now = self.clock.now().timestamp()
        while self.events and now - self.events[0] > 60:
            self.events.popleft()
        if len(self.events) >= self.max:
            return False
        self.events.append(now)
        return True


def client_order_id_for(decision_id: str, leg: str = "entry") -> str:
    return "ats-" + hashlib.sha256(f"{decision_id}:{leg}".encode()).hexdigest()[:24]


class ExecutionEngine:
    def __init__(self, db: Database, broker: BrokerClient, clock: Clock, max_per_minute: int = 6,
                 max_retries: int = 3, backoff_base: float = 0.5, sleep=time.sleep, entry_guard=None):
        self.db, self.broker, self.clock = db, broker, clock
        # entry_guard() is re-evaluated immediately before every NEW-position order (kill switch / mode)
        self.entry_guard = entry_guard
        self.rl = RateLimiter(max_per_minute, clock)
        self.max_retries, self.backoff_base, self.sleep = max_retries, backoff_base, sleep

    # -- helpers --------------------------------------------------------
    def _now(self) -> str:
        return self.clock.now().astimezone(timezone.utc).isoformat()

    def _row(self, cid: str):
        r = self.db.q("SELECT * FROM orders WHERE client_order_id=?", (cid,))
        return r[0] if r else None

    def _set_status(self, cid: str, new: OrderStatus, **fields) -> None:
        with self.db.tx() as c:
            r = c.execute("SELECT status FROM orders WHERE client_order_id=?", (cid,)).fetchone()
            nxt = transition(OrderStatus(r["status"]), new)
            sets = ", ".join(f"{k}=?" for k in fields)
            params = [nxt.value, self._now(), *[str(v) if v is not None else None for v in fields.values()], cid]
            c.execute(f"UPDATE orders SET status=?, updated_at=?{', ' + sets if sets else ''} WHERE client_order_id=?", params)
            if nxt in TERMINAL_STATUSES:
                c.execute("UPDATE orders SET reserved_cash='0' WHERE client_order_id=?", (cid,))

    def _incident(self, severity: str, kind: str, msg: str) -> None:
        self.db.x("INSERT INTO incidents(ts,component,severity,kind,message) VALUES(?,?,?,?,?)",
                  (self._now(), "execution", severity, kind, msg))

    def reserved_cash(self) -> Decimal:
        return sum((D(r["reserved_cash"]) for r in self.db.q("SELECT reserved_cash FROM orders")), Decimal(0))

    def open_orders(self) -> list:
        ph = ",".join("?" * len(TERMINAL_STATUSES))
        return self.db.q(f"SELECT * FROM orders WHERE status NOT IN ({ph})", [s.value for s in TERMINAL_STATUSES])

    # -- submit ---------------------------------------------------------
    def submit(self, req: OrderRequest, cash_available: Decimal, est_fee: Decimal = Decimal("0")) -> OrderStatus:
        cid = req.client_order_id
        if not req.reduce_only and self.entry_guard is not None and not self.entry_guard():
            raise ExecutionError("mode / kill switch forbids new positions")
        if not req.reduce_only and self._row(cid) is None and not self.rl.allow():
            # checked BEFORE any row exists -> a rate-limited order can never linger as NEW
            raise ExecutionError("order rate limit reached")
        reserve = money((req.qty * req.limit_price + est_fee) * req.fx_to_chf) if req.side == Side.BUY else Decimal(0)
        with self.db.tx() as c:
            if c.execute("SELECT 1 FROM orders WHERE client_order_id=?", (cid,)).fetchone():
                return OrderStatus(self._row_unlocked(c, cid)["status"])  # idempotent replay
            ph = ",".join("?" * len(TERMINAL_STATUSES))
            dup = c.execute(f"SELECT client_order_id FROM orders WHERE symbol=? AND side=? AND status NOT IN ({ph})",
                            [req.symbol, req.side.value, *[s.value for s in TERMINAL_STATUSES]]).fetchone()
            if dup:
                raise ExecutionError(f"concurrent open order {dup['client_order_id']} for {req.symbol}")
            reserved = sum((D(r["reserved_cash"]) for r in c.execute("SELECT reserved_cash FROM orders")), Decimal(0))
            if req.side == Side.BUY and reserve > cash_available - reserved:
                raise ExecutionError(f"insufficient unreserved cash: need {reserve}, have {cash_available - reserved}")
            now = self._now()
            c.execute("INSERT INTO orders(client_order_id,decision_id,symbol,side,qty,limit_price,stop_loss,status,"
                      "reserved_cash,origin,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                      (cid, req.decision_id, req.symbol, req.side.value, str(req.qty), str(req.limit_price),
                       str(req.stop_loss) if req.stop_loss else None, OrderStatus.NEW.value, str(reserve),
                       self.broker.origin.value, now, now))
        self.db.audit("execution", "order_created", {"cid": cid, "symbol": req.symbol, "side": req.side.value,
                                                     "qty": str(req.qty), "limit": str(req.limit_price)})
        return self._send(req)

    @staticmethod
    def _row_unlocked(c, cid):
        return c.execute("SELECT * FROM orders WHERE client_order_id=?", (cid,)).fetchone()

    def _send(self, req: OrderRequest) -> OrderStatus:
        cid = req.client_order_id
        for attempt in range(self.max_retries + 1):
            self._set_status(cid, OrderStatus.SUBMITTING)
            self.db.x("UPDATE orders SET attempts=attempts+1 WHERE client_order_id=?", (cid,))
            try:
                bo = self.broker.submit_order(req)
                self._apply_broker_state(cid, bo)
                return OrderStatus(self._row(cid)["status"])
            except BrokerTimeout:
                self._set_status(cid, OrderStatus.UNKNOWN)
                self.db.audit("execution", "order_unknown", {"cid": cid, "attempt": attempt})
                if self.broker.resend_grace_seconds is not None:
                    # real broker: an unseen order may still be queued until its deadline -> NEVER resend
                    # here; later cycles reconcile and only close it after the grace period
                    return self.reconcile_order(cid)
                st = self.reconcile_order(cid, in_send=True)
                if st != OrderStatus.NEW:      # broker knows the order -> never resend
                    return st
                self.sleep(self.backoff_base * (2 ** attempt))
            except BrokerError as e:
                self._set_status(cid, OrderStatus.REJECTED)
                self.db.audit("execution", "order_rejected", {"cid": cid, "error": str(e)})
                return OrderStatus.REJECTED
        # retries exhausted – leave UNKNOWN/NEW for supervisor, do not loop forever
        self._incident("HIGH", "retries_exhausted", f"order {cid} not confirmed")
        cur = OrderStatus(self._row(cid)["status"])
        if cur == OrderStatus.NEW:
            self._set_status(cid, OrderStatus.CANCELED)
            return OrderStatus.CANCELED
        return cur

    # -- reconciliation -------------------------------------------------
    def _apply_broker_state(self, cid: str, bo) -> None:
        cur = OrderStatus(self._row(cid)["status"])
        if bo.status != cur or bo.status == OrderStatus.PARTIALLY_FILLED:
            try:
                self._set_status(cid, bo.status, broker_order_id=bo.broker_order_id, filled_qty=bo.filled_qty,
                                 avg_fill_price=bo.avg_fill_price, fees=bo.fees)
            except IllegalTransition as e:
                self._incident("CRITICAL", "illegal_broker_transition", f"{cid}: {e}")
        for f in self.broker.fills_since(cid):
            if not f.exec_id:
                raise ExecutionError("fill without execution id – cannot deduplicate safely")
            self.db.x("INSERT OR IGNORE INTO fills(client_order_id,symbol,side,qty,price,fee,ts,origin,exec_id,currency,fx_to_chf) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?)", (cid, f.symbol, f.side.value, str(f.qty), str(f.price),
                                                        str(f.fee), f.ts.isoformat(), self.broker.origin.value, f.exec_id,
                                                        f.currency, str(f.fx_to_chf)))

    def reconcile_order(self, cid: str, in_send: bool = False) -> OrderStatus:
        try:
            bo = self.broker.get_order(cid)
        except BrokerError:
            return OrderStatus(self._row(cid)["status"])  # stay UNKNOWN, try later
        if bo is None:
            cur = OrderStatus(self._row(cid)["status"])
            if cur == OrderStatus.UNKNOWN and in_send:
                self._set_status(cid, OrderStatus.NEW)          # caller resends with the SAME id
            elif cur in (OrderStatus.UNKNOWN, OrderStatus.SUBMITTING) and self._within_grace(cid):
                pass                                            # may still appear – wait, do not close
            elif cur in (OrderStatus.NEW, OrderStatus.SUBMITTING, OrderStatus.UNKNOWN):
                # outside the send loop (later cycle / after crash): broker never received it -> close it,
                # release the reservation and alert. A fresh decision may create a new order.
                self._set_status(cid, OrderStatus.CANCELED)
                self._incident("HIGH", "orphan_order_closed", f"{cid} ({cur.value}) unknown to broker – closed locally")
            return OrderStatus(self._row(cid)["status"])
        self._apply_broker_state(cid, bo)
        return OrderStatus(self._row(cid)["status"])

    def _within_grace(self, cid: str) -> bool:
        grace = self.broker.resend_grace_seconds
        if grace is None:
            return False
        upd = datetime.fromisoformat(self._row(cid)["updated_at"])
        return (self.clock.now() - upd).total_seconds() < grace

    def reconcile_all(self) -> list[str]:
        if hasattr(self.broker, "poll"):
            self.broker.poll()
        issues = []
        for r in self.open_orders():
            st = self.reconcile_order(r["client_order_id"])
            if st in (OrderStatus.UNKNOWN, OrderStatus.NEW, OrderStatus.SUBMITTING):
                issues.append(f"order {r['client_order_id']} unresolved ({st.value})")
        return issues

    def local_positions(self) -> dict[str, Decimal]:
        pos: dict[str, Decimal] = {}
        for f in self.db.q("SELECT symbol, side, qty FROM fills"):
            q = D(f["qty"]) * (1 if f["side"] == "BUY" else -1)
            pos[f["symbol"]] = pos.get(f["symbol"], Decimal(0)) + q
        return {s: q for s, q in pos.items() if q != 0}

    def position_mismatches(self) -> dict[str, tuple[Decimal, Decimal]]:
        local, remote = self.local_positions(), self.broker.get_positions()
        return {s: (local.get(s, Decimal(0)), remote.get(s, Decimal(0)))
                for s in set(local) | set(remote) if local.get(s, Decimal(0)) != remote.get(s, Decimal(0))}

    def cancel_stale(self, max_age_seconds: int) -> int:
        n = 0
        now = self.clock.now()
        for r in self.open_orders():
            if r["status"] in (OrderStatus.ACCEPTED.value, OrderStatus.PARTIALLY_FILLED.value):
                age = (now - datetime.fromisoformat(r["updated_at"])).total_seconds()
                if age > max_age_seconds:
                    bo = self.broker.cancel_order(r["client_order_id"])
                    self._apply_broker_state(r["client_order_id"], bo)
                    n += 1
        return n
