import json
import sys
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from ats.clients.broker import PaperBroker  # noqa: E402
from ats.core.clock import FixedClock  # noqa: E402
from ats.database.db import Database  # noqa: E402
from ats.market_data.providers import SyntheticProvider  # noqa: E402
from ats.risk_management.policy import load_policy  # noqa: E402

_MD = SyntheticProvider(seed=42)


@pytest.fixture
def md():
    return _MD


@pytest.fixture
def db():
    return Database(":memory:")


TEST_POLICY = Path(__file__).parent / "fixtures" / "risk_policy_test.toml"


@pytest.fixture
def policy():
    """Engine tests use a frozen test policy (SIM universe, 10'000 CHF) so they do not change
    whenever the owner edits configs/risk_policy.toml. The owner's file is tested separately."""
    return load_policy(TEST_POLICY)


@pytest.fixture
def clock(md):
    return FixedClock(md.data["SIM_EQ_A"].index[1500].to_pydatetime().replace(hour=16))


@pytest.fixture
def broker(md, clock):
    return PaperBroker(Decimal("10000"), lambda s: md.quote(s, clock.now()), clock)


def register(db, name, status="PAPER", expectancy=0.03, trades=200, win_rate=0.5):
    db.x("INSERT OR REPLACE INTO strategy_registry(name,version,status,variants_tested,metrics,updated_at) VALUES(?,?,?,?,?,?)",
         (name, "1.0", status, 1, json.dumps({"expectancy_ret": expectancy, "trades": trades, "win_rate": win_rate}),
          datetime.now(timezone.utc).isoformat()))


@pytest.fixture
def system(db, md, broker, clock, policy, tmp_path):
    from ats.orchestrator.system import TradingSystem
    import tomllib
    cfg = tomllib.loads((Path(__file__).parent / "fixtures" / "app_test.toml").read_text())
    return TradingSystem(db, md, broker, clock, policy, app_cfg=cfg, data_dir=tmp_path)
