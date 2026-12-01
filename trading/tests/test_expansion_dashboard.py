"""Tests for the dashboard expansion/status block (transparency: version history + honest status)."""
from ats.reporting.status_page import (expansion_status, _changelog_entries,
                                        _latest_report_conclusion)


def test_changelog_entries_parsed():
    entries = _changelog_entries(4)
    assert entries, "CHANGELOG should yield at least one entry"
    e = entries[0]
    assert set(e) == {"version", "date", "title"}
    assert e["date"].count("-") == 2 and e["version"]


def test_report_conclusions_present_and_honest():
    fc = _latest_report_conclusion("forecast_calibration_*.md")
    cand = _latest_report_conclusion("candidate_strategies_*.md")
    assert fc and "Fazit" in fc
    assert cand and "Fazit" in cand
    # the honest current state: no skill / no passing candidate
    assert "kein" in fc.lower() or "nicht" in fc.lower()
    assert "kein" in cand.lower() or "nicht" in cand.lower()


def test_expansion_status_shape():
    s = expansion_status()
    assert set(s) == {"changelog", "forecast", "candidates"}
    assert isinstance(s["changelog"], list)
