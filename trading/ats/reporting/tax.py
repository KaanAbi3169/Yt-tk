"""Tax documentation export (Switzerland, CHF). This is DOCUMENTATION, not a tax assessment.

Outputs per calendar year (Europe/Zurich):
  transactions_<Y>.csv     every fill: date, pair, side, quantity, price + currency, USD/CHF rate used,
                           gross value CHF, fee CHF, average-cost basis CHF, realised P/L CHF, holding days (FIFO)
  holdings_31-12-<Y>.csv   year-end quantities with an indicative CHF value (Kraken close x USDCHF);
                           for the wealth tax the ESTV Kursliste (ictax.admin.ch) is authoritative
  ks36_indicators_<Y>.md   the safe-haven indicators of ESTV circular no. 36 (applied by analogy to crypto
                           per the ESTV working paper) – computed where data exists, 'unknown' otherwise
Method: average cost (same as dashboard) for P/L; FIFO lots only to measure holding periods.
"""
from __future__ import annotations

import csv
import io
from collections import deque
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

from ats.core.clock import to_zurich
from ats.core.money import D, money
from ats.database.db import Database

FIELDS = ["datum_zuerich", "paar", "richtung", "menge", "preis", "waehrung", "fx_zu_chf", "bruttowert_chf", "gebuehr",
          "gebuehr_chf", "anschaffungswert_chf", "realisiert_chf", "realisiert_nach_gebuehr_chf", "haltedauer_tage",
          "order_id", "ausfuehrungs_id", "herkunft"]


def _rows(db: Database):
    return db.q("SELECT f.*, o.decision_id FROM fills f LEFT JOIN orders o ON o.client_order_id=f.client_order_id ORDER BY f.ts, f.id")


def build_transactions(db: Database, year: int | None = None) -> list[dict]:
    pos: dict[str, tuple[Decimal, Decimal]] = {}           # symbol -> (qty, avg cost CHF)
    lots: dict[str, deque] = {}                              # FIFO lots for holding period
    out = []
    for f in _rows(db):
        ts = datetime.fromisoformat(f["ts"])
        q, px, fee, fx = D(f["qty"]), D(f["price"]), D(f["fee"]), D(f["fx_to_chf"])
        gross, fee_chf = money(q * px * fx), money(fee * fx)
        qty0, avg0 = pos.get(f["symbol"], (Decimal(0), Decimal(0)))
        realised = realised_net = basis = Decimal(0)
        hold = ""
        if f["side"] == "BUY":
            unit = (q * px + fee) * fx / q                    # fees are part of the acquisition cost
            pos[f["symbol"]] = (qty0 + q, (avg0 * qty0 + unit * q) / (qty0 + q))
            lots.setdefault(f["symbol"], deque()).append([q, ts])
            basis = money(unit * q)
        else:
            basis = money(avg0 * q)
            realised = money(q * px * fx - basis)
            realised_net = money(realised - fee_chf)
            pos[f["symbol"]] = (qty0 - q, avg0 if qty0 - q > 0 else Decimal(0))
            remaining, weighted = q, Decimal(0)
            dq = lots.setdefault(f["symbol"], deque())
            while remaining > 0 and dq:
                lq, lts = dq[0]
                take = min(lq, remaining)
                weighted += take * Decimal((ts - lts).total_seconds() / 86400)
                remaining -= take
                if take == lq:
                    dq.popleft()
                else:
                    dq[0][0] = lq - take
            hold = f"{weighted / q:.1f}" if q else ""
        row = {"datum_zuerich": to_zurich(ts).strftime("%Y-%m-%d %H:%M:%S"), "paar": f["symbol"], "richtung": f["side"],
               "menge": str(q), "preis": str(px), "waehrung": f["currency"], "fx_zu_chf": str(fx), "bruttowert_chf": str(gross),
               "gebuehr": str(fee), "gebuehr_chf": str(fee_chf), "anschaffungswert_chf": str(basis),
               "realisiert_chf": str(realised) if f["side"] == "SELL" else "", "realisiert_nach_gebuehr_chf":
               str(realised_net) if f["side"] == "SELL" else "", "haltedauer_tage": hold, "order_id": f["client_order_id"],
               "ausfuehrungs_id": f["exec_id"], "herkunft": f["origin"]}
        if year is None or to_zurich(ts).year == year:
            out.append(row)
    return out


def holdings_at(db: Database, when: datetime) -> dict[str, Decimal]:
    pos: dict[str, Decimal] = {}
    for f in db.q("SELECT symbol, side, qty FROM fills WHERE ts <= ? ORDER BY ts, id", (when.isoformat(),)):
        pos[f["symbol"]] = pos.get(f["symbol"], Decimal(0)) + D(f["qty"]) * (1 if f["side"] == "BUY" else -1)
    return {s: q for s, q in pos.items() if q != 0}


def ks36_indicators(db: Database, year: int, start_portfolio_chf: Decimal | None) -> dict:
    tx = build_transactions(db, year)
    sells = [t for t in tx if t["richtung"] == "SELL"]
    short = [t for t in sells if t["haltedauer_tage"] and float(t["haltedauer_tage"]) < 182.5]
    volume = sum((D(t["bruttowert_chf"]) for t in tx), Decimal(0))
    ind = {
        "haltedauer_mind_6_monate": {"wert": f"{len(short)} von {len(sells)} Verkäufen < 6 Monate gehalten",
                                     "indikator_privat": len(short) == 0 if sells else None},
        "transaktionsvolumen_max_5x_anfangsvermoegen": {
            "wert": f"Volumen {money(volume)} CHF vs. 5 x Anfangsbestand {money(start_portfolio_chf * 5) if start_portfolio_chf else 'unbekannt'}",
            "indikator_privat": (volume <= start_portfolio_chf * 5) if start_portfolio_chf else None},
        "keine_fremdfinanzierung": {"wert": "kein Hebel / keine Margin (technisch gesperrt)", "indikator_privat": True},
        "keine_derivate": {"wert": "nur Spot (technisch gesperrt)", "indikator_privat": True},
        "kapitalgewinne_unter_50pct_einkommen": {"wert": "nicht bekannt – erfordert Ihr Gesamteinkommen", "indikator_privat": None},
    }
    return {"jahr": year, "indikatoren": ind,
            "hinweis": "Die Kriterien sind eine Vorprüfung (safe haven). Sind nicht alle erfüllt, ist gewerbsmässiger Handel "
                       "NICHT automatisch gegeben – die Beurteilung erfolgt nach allen Umständen durch die Steuerbehörde."}


def export_year(db: Database, year: int, out_dir: Path, price_fn=None, start_portfolio_chf: Decimal | None = None) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    tx = build_transactions(db, year)
    p = out_dir / f"transactions_{year}.csv"
    with p.open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=FIELDS, delimiter=";")
        w.writeheader()
        w.writerows(tx)
    paths.append(p)
    ye = datetime(year, 12, 31, 22, 59, 59, tzinfo=timezone.utc)   # 31.12. 23:59:59 Europe/Zurich
    hold = holdings_at(db, ye)
    p = out_dir / f"holdings_31-12-{year}.csv"
    with p.open("w", newline="") as fh:
        w = csv.writer(fh, delimiter=";")
        w.writerow(["paar", "menge", "indikativer_wert_chf", "quelle", "hinweis"])
        for s, q in sorted(hold.items()):
            val, src = "", "keine Kursquelle"
            if price_fn:
                try:
                    px_chf = price_fn(s, ye)
                    val, src = str(money(q * px_chf)), "Kraken-Schlusskurs x USDCHF"
                except Exception as e:
                    src = f"Kurs nicht verfügbar ({type(e).__name__})"
            w.writerow([s, str(q), val, src, "massgeblich ist die ESTV-Kursliste (ictax.admin.ch)"])
    paths.append(p)
    k = ks36_indicators(db, year, start_portfolio_chf)
    lines = [f"# KS-36-Indikatoren {year} (nur Dokumentation, keine steuerliche Einstufung)", ""]
    for name, v in k["indikatoren"].items():
        st = {True: "erfüllt", False: "NICHT erfüllt", None: "unbekannt"}[v["indikator_privat"]]
        lines.append(f"- **{name}**: {st} – {v['wert']}")
    lines += ["", k["hinweis"], "", "Quellen: ESTV-Arbeitspapier Kryptowährungen (Fn. 7: analoge Anwendung KS Nr. 36 vom 27.7.2012); "
              "Steuerverwaltung Kanton Schwyz, Hinweise zu Kryptowährungen. Siehe docs/STEUERN_REGULATORIK.md."]
    p = out_dir / f"ks36_indicators_{year}.md"
    p.write_text("\n".join(lines) + "\n")
    paths.append(p)
    return paths


def transactions_csv(db: Database, year: int | None = None) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=FIELDS, delimiter=";")
    w.writeheader()
    w.writerows(build_transactions(db, year))
    return buf.getvalue()
