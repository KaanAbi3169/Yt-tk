"""Owner settings used by the dashboard and the setup wizard.

* Risk policy edits change configs/risk_policy.toml IN PLACE (comments preserved), are validated
  against the hard ceilings, and automatically INVALIDATE any existing owner signature. Live trading
  therefore always needs a fresh `python -m ats.cli approve-risk` by the owner.
* Secrets are written to .env (chmod 600). They are never returned, logged or shown – only
  "set / not set" is reported.
"""
from __future__ import annotations

import os
import re
import tomllib
from decimal import Decimal, InvalidOperation
from pathlib import Path

from ats.risk_management.policy import PolicyError, RiskPolicy, validate_policy

ROOT = Path(__file__).resolve().parents[2]
RISK_FILE = ROOT / "configs" / "risk_policy.toml"
APP_FILE = ROOT / "configs" / "app.toml"
ENV_FILE = ROOT / ".env"

# key -> (type, min, max, label)
RISK_EDITABLE = {
    "capital.start_capital": ("dec", "0", "10000000", "Startkapital Paper (CHF)"),
    "capital.max_total_capital": ("dec", "0", "10000000", "Maximales Gesamtkapital (CHF)"),
    "capital.live_capital": ("dec", "0", "10000000", "Echtes Handelskapital (CHF) – 0 = kein Live-Handel"),
    "capital.cash_reserve_pct": ("dec", "0.05", "0.9", "Mindestkapitalreserve (Anteil)"),
    "capital.reinvestment_rate": ("dec", "0", "1", "Reinvestitionsquote (Anteil realisierter Nettogewinne)"),
    "per_trade.max_risk_pct": ("dec", "0.0005", "0.02", "Max. Risiko pro Trade (Anteil)"),
    "per_trade.max_position_pct": ("dec", "0.01", "0.25", "Max. Positionsgrösse (Anteil)"),
    "loss_limits.max_daily_loss_pct": ("dec", "0.001", "0.05", "Max. Tagesverlust (Anteil)"),
    "loss_limits.max_weekly_loss_pct": ("dec", "0.001", "0.10", "Max. Wochenverlust (Anteil)"),
    "loss_limits.max_monthly_loss_pct": ("dec", "0.001", "0.20", "Max. Monatsverlust (Anteil)"),
    "loss_limits.max_drawdown_pct": ("dec", "0.01", "0.25", "Max. Drawdown (Anteil)"),
    "portfolio.max_open_positions": ("int", "1", "20", "Max. offene Positionen"),
    "portfolio.max_gross_exposure_pct": ("dec", "0.01", "1", "Max. Gesamt-Exposure (Anteil)"),
    "instruments.fat_finger_max_order_value": ("dec", "1", "1000000", "Max. Wert pro Order (CHF)"),
    "budgets.ai_daily_budget_chf": ("dec", "0", "100", "KI-Budget pro Tag (CHF, Obergrenze)"),
    "budgets.ai_monthly_budget_chf": ("dec", "0", "1000", "KI-Budget pro Monat (CHF, Obergrenze)"),
    "budgets.infra_monthly_budget_chf": ("dec", "0", "1000", "Serverkosten pro Monat (CHF)"),
}
APP_EDITABLE = {
    "execution.entry_style": ("enum", ["maker", "taker"], None, "Einstiegsart (maker = 0.40 %, taker = 0.80 %)"),
    "tax_guard.enabled": ("bool", None, None, "Umsatzwächter KS 36 aktiv"),
    "tax_guard.max_turnover_multiple": ("dec", "0.5", "50", "Max. Jahresumsatz (Vielfaches des Anfangsvermögens)"),
    "notifications.telegram_enabled": ("bool", None, None, "Telegram-Benachrichtigungen"),
    "notifications.email_enabled": ("bool", None, None, "E-Mail-Benachrichtigungen"),
}
SECRETS = {
    "KRAKEN_API_KEY": "Kraken API Key (öffentlich)",
    "KRAKEN_API_SECRET": "Kraken API Secret (privat)",
    "ANTHROPIC_API_KEY": "Anthropic API Key",
    "DASHBOARD_PASSWORD": "Dashboard-Passwort",
    "TELEGRAM_BOT_TOKEN": "Telegram Bot Token",
    "TELEGRAM_CHAT_ID": "Telegram Chat-ID",
    "SMTP_PASSWORD": "SMTP-Passwort",
}
PLAIN_ENV = {"DASHBOARD_USER", "SMTP_HOST", "SMTP_USER", "NOTIFY_EMAIL_TO"}
# safety-critical keys: terminal only (python -m ats.cli setup), never via the web dashboard
CLI_ONLY = {"OWNER_APPROVAL_KEY", "KRAKEN_PRIVATE_ENABLED"}


class SettingsError(ValueError):
    pass


def _coerce(spec, raw):
    kind, lo, hi, _ = spec
    if kind == "bool":
        if isinstance(raw, bool):
            return raw
        if str(raw).lower() in ("true", "1", "yes", "on"):
            return True
        if str(raw).lower() in ("false", "0", "no", "off"):
            return False
        raise SettingsError("expected true/false")
    if kind == "enum":
        if raw not in lo:
            raise SettingsError(f"allowed: {lo}")
        return raw
    try:
        v = Decimal(str(raw))
    except InvalidOperation:
        raise SettingsError(f"not a number: {raw!r}")
    if not v.is_finite():
        raise SettingsError("not a finite number")
    if v < Decimal(lo) or v > Decimal(hi):
        raise SettingsError(f"out of range [{lo}, {hi}]")
    if kind == "int":
        if v != v.to_integral_value():
            raise SettingsError("integer required")
        return int(v)
    return v


def _toml_literal(v) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, Decimal):
        return f'"{v}"'
    return f'"{v}"'


def _set_in_toml(text: str, dotted: str, literal: str) -> str:
    section, key = dotted.rsplit(".", 1)
    lines = text.split("\n")
    in_sec, sec_found = False, False
    for i, line in enumerate(lines):
        m = re.match(r"^\s*\[([^\]]+)\]\s*(#.*)?$", line)
        if m:
            in_sec = m.group(1).strip() == section
            sec_found = sec_found or in_sec
            continue
        if in_sec and re.match(rf"^\s*{re.escape(key)}\s*=", line):
            old = line.split("=", 1)[1].split("#", 1)[0].strip()
            if old == literal:
                return text
            from datetime import date
            lines[i] = f"{key} = {literal}   # geändert im Dashboard am {date.today().isoformat()} (vorher {old})"
            return "\n".join(lines)
    if not sec_found:
        raise SettingsError(f"section [{section}] not found")
    # key missing in section -> insert after header
    for i, line in enumerate(lines):
        if re.match(rf"^\s*\[{re.escape(section)}\]", line):
            lines.insert(i + 1, f"{key} = {literal}")
            return "\n".join(lines)
    raise SettingsError(f"cannot set {dotted}")


def update_risk_policy(changes: dict, path: Path | None = None) -> dict:
    path = path or RISK_FILE
    """Validate + apply. Returns {applied, sha256}. The previous signature becomes invalid."""
    text = path.read_text()
    applied = {}
    for k, raw in changes.items():
        if k not in RISK_EDITABLE:
            raise SettingsError(f"{k} is not editable here")
        v = _coerce(RISK_EDITABLE[k], raw)
        text = _set_in_toml(text, k, _toml_literal(v))
        applied[k] = str(v)
    import hashlib
    raw = tomllib.loads(text)
    pol = RiskPolicy(raw, hashlib.sha256(text.encode()).hexdigest())
    try:
        validate_policy(pol)
    except PolicyError as e:
        raise SettingsError(str(e))
    if pol.dec("capital.start_capital") > pol.dec("capital.max_total_capital"):
        raise SettingsError("start capital exceeds maximum capital")
    path.write_text(text)
    return {"applied": applied, "sha256": pol.sha256}


def update_app_settings(changes: dict, path: Path | None = None) -> dict:
    path = path or APP_FILE
    text = path.read_text()
    applied = {}
    for k, raw in changes.items():
        if k not in APP_EDITABLE:
            raise SettingsError(f"{k} is not editable here")
        v = _coerce(APP_EDITABLE[k], raw)
        text = _set_in_toml(text, k, _toml_literal(v) if not isinstance(v, Decimal) else str(v))
        applied[k] = str(v)
    tomllib.loads(text)        # must stay valid TOML
    path.write_text(text)
    return {"applied": applied}


# ---------------------------------------------------------------- secrets (.env)
def _read_env(path: Path) -> list[str]:
    return path.read_text().splitlines() if path.exists() else []


def set_env(values: dict, path: Path | None = None, allow_cli_only: bool = False) -> list[str]:
    path = path or ENV_FILE
    """Write/replace KEY=VALUE lines. Values are never echoed back."""
    lines = _read_env(path)
    changed = []
    for k, v in values.items():
        if k in CLI_ONLY and not allow_cli_only:
            raise SettingsError(f"{k} can only be set in the terminal (python -m ats.cli setup)")
        if k not in SECRETS and k not in PLAIN_ENV and k not in CLI_ONLY:
            raise SettingsError(f"{k} is not a known setting")
        v = str(v).strip()
        if "\n" in v or "\r" in v:
            raise SettingsError("invalid value")
        if k == "DASHBOARD_PASSWORD" and len(v) < 12:
            raise SettingsError("dashboard password must have at least 12 characters")
        if k == "OWNER_APPROVAL_KEY" and len(v) < 16:
            raise SettingsError("owner approval key must have at least 16 characters")
        if k == "KRAKEN_PRIVATE_ENABLED" and v not in ("true", "false"):
            raise SettingsError("true/false")
        lines = [ln for ln in lines if not ln.startswith(f"{k}=")] + [f"{k}={v}"]
        changed.append(k)
    tmp = path.with_name(path.name + ".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)    # never world-readable, not even briefly
    with os.fdopen(fd, "w") as fh:
        fh.write("\n".join(lines) + "\n")
    os.chmod(tmp, 0o600)
    os.replace(tmp, path)
    return changed


def secret_status(path: Path | None = None) -> dict:
    path = path or ENV_FILE
    present = {ln.split("=", 1)[0] for ln in _read_env(path) if "=" in ln and ln.split("=", 1)[1].strip()}
    out = {k: {"label": lbl, "set": k in present or bool(os.environ.get(k))} for k, lbl in SECRETS.items()}
    for k in CLI_ONLY:
        out[k] = {"label": k, "set": k in present or bool(os.environ.get(k)), "cli_only": True}
    for k in PLAIN_ENV:
        val = next((ln.split("=", 1)[1] for ln in _read_env(path) if ln.startswith(f"{k}=")), os.environ.get(k, ""))
        out[k] = {"label": k, "set": bool(val), "value": val if k in ("DASHBOARD_USER", "KRAKEN_PRIVATE_ENABLED") else None}
    return out


def editable_schema() -> dict:
    risk = tomllib.loads(RISK_FILE.read_text())
    app = tomllib.loads(APP_FILE.read_text())

    def get(d, dotted):
        for p in dotted.split("."):
            d = d.get(p, {}) if isinstance(d, dict) else {}
        return d if not isinstance(d, dict) else None

    return {"risk": [{"key": k, "label": s[3], "type": s[0], "min": s[1], "max": s[2], "value": get(risk, k)}
                     for k, s in RISK_EDITABLE.items()],
            "app": [{"key": k, "label": s[3], "type": s[0], "options": s[1] if s[0] == "enum" else None,
                     "value": get(app, k)} for k, s in APP_EDITABLE.items()]}
