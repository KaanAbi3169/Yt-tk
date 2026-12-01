"""iPhone / cloud operation: one-shot `cycle` with control files and owner actions.
Uses LIVE Kraken prices (network) and the cached official archive – skipped otherwise (NOT TESTED)."""
import json
import os
from types import SimpleNamespace

import pytest

from ats.market_data.kraken_history import CACHE


def _ready():
    if not (CACHE / "XBTUSD_1440.csv").exists():
        return False
    try:
        from ats.clients.kraken import KrakenMarketData
        return KrakenMarketData().system_status() == "online"
    except Exception:
        return False


pytestmark = pytest.mark.skipif(not _ready(), reason="Kraken or archive cache unavailable – NOT TESTED")


@pytest.fixture
def state(tmp_path, monkeypatch):
    monkeypatch.setenv("ATS_STATE_DIR", str(tmp_path))
    monkeypatch.setenv("ATS_APPROVAL_FILE", str(tmp_path / "approval.json"))
    monkeypatch.delenv("OWNER_APPROVAL_KEY", raising=False)
    from ats import cli
    run = lambda action="cycle": cli.cmd_cycle(SimpleNamespace(action=action))
    db = lambda: cli._db()
    return tmp_path, run, db


def test_cycle_writes_status_page_and_report(state):
    d, run, db = state
    run()
    assert (d / "STATUS.md").exists() and (d / "equity.svg").exists()
    assert "Paper Trading" in (d / "STATUS.md").read_text()
    assert list((d / "reports").glob("daily_*.md"))
    assert json.loads((d / "alerts.json").read_text()) == []
    dash = json.loads((d / "dashboard.json").read_text())
    assert dash["kpi"]["equity"] == 1000.0 and dash["mode"] == "PAPER_TRADING" and "equity" in dash


def test_stop_and_pause_files_and_owner_actions(state):
    d, run, db = state
    (d / "STOP").write_text("x"); run()
    assert db().get_state("mode") == "EMERGENCY_STOP"
    assert any("EMERGENCY_STOP" in a for a in json.loads((d / "alerts.json").read_text()))
    (d / "STOP").unlink(); run()
    assert db().get_state("mode") == "PAPER_TRADING"            # file-triggered stop cleared by deleting the file
    (d / "PAUSE").write_text("x"); run()
    assert db().get_state("mode") == "PAUSED"
    (d / "PAUSE").unlink(); run()
    assert db().get_state("mode") == "PAPER_TRADING"
    run("emergency-stop"); assert db().get_state("mode") == "EMERGENCY_STOP"
    run()                                                         # no file involved -> stays stopped
    assert db().get_state("mode") == "EMERGENCY_STOP"
    run("resume"); assert db().get_state("mode") == "PAPER_TRADING"
    run("profile-balanced"); assert db().get_state("router_profile") == "BALANCED"


def test_approve_risk_requires_confirmation_and_key(state, monkeypatch):
    d, run, db = state
    run("approve-risk")
    assert not (d / "approval.json").exists()
    assert any("GENEHMIGT" in a for a in json.loads((d / "alerts.json").read_text()))
    monkeypatch.setenv("ATS_CONFIRM", "GENEHMIGT"); monkeypatch.setenv("OWNER_APPROVAL_KEY", "k" * 32)
    run("approve-risk")
    assert (d / "approval.json").exists()
    assert "✅ signiert" in (d / "STATUS.md").read_text()
