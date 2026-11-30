"""SQLite persistence (WAL mode). Versioned migrations, hash-chained audit log.

SQLite is sufficient for a single-process trading node. The Repository interface keeps
PostgreSQL as a drop-in option if multi-node operation is ever needed.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

MIGRATIONS: list[str] = [
    # v1 – base schema
    """
    CREATE TABLE IF NOT EXISTS orders (
        client_order_id TEXT PRIMARY KEY,
        broker_order_id TEXT,
        decision_id TEXT,
        symbol TEXT NOT NULL,
        side TEXT NOT NULL,
        qty TEXT NOT NULL,
        limit_price TEXT,
        stop_loss TEXT,
        filled_qty TEXT NOT NULL DEFAULT '0',
        avg_fill_price TEXT,
        fees TEXT NOT NULL DEFAULT '0',
        status TEXT NOT NULL,
        reserved_cash TEXT NOT NULL DEFAULT '0',
        attempts INTEGER NOT NULL DEFAULT 0,
        origin TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS fills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_order_id TEXT NOT NULL,
        symbol TEXT NOT NULL, side TEXT NOT NULL,
        qty TEXT NOT NULL, price TEXT NOT NULL, fee TEXT NOT NULL,
        ts TEXT NOT NULL, origin TEXT NOT NULL, exec_id TEXT NOT NULL,
        UNIQUE(client_order_id, exec_id)
    );
    CREATE TABLE IF NOT EXISTS decisions (
        decision_id TEXT PRIMARY KEY,
        ts TEXT NOT NULL, symbol TEXT, strategy TEXT,
        decision TEXT NOT NULL, reasons TEXT NOT NULL, record TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL, kind TEXT NOT NULL, amount TEXT NOT NULL,
        currency TEXT NOT NULL, ref TEXT, origin TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS equity_snapshots (
        ts TEXT PRIMARY KEY, equity TEXT NOT NULL, cash TEXT NOT NULL,
        invested TEXT NOT NULL, origin TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_usage (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, agent TEXT NOT NULL,
        task TEXT NOT NULL, model TEXT NOT NULL, input_tokens INTEGER, output_tokens INTEGER,
        cache_read_tokens INTEGER, cost_usd TEXT NOT NULL, success INTEGER NOT NULL,
        escalated_from TEXT
    );
    CREATE TABLE IF NOT EXISTS system_state (
        key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, actor TEXT NOT NULL,
        event TEXT NOT NULL, payload TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS incidents (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, component TEXT NOT NULL,
        severity TEXT NOT NULL, kind TEXT NOT NULL, message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'OPEN', attempts INTEGER NOT NULL DEFAULT 0, resolution TEXT
    );
    CREATE TABLE IF NOT EXISTS heartbeats (
        component TEXT PRIMARY KEY, ts TEXT NOT NULL, status TEXT NOT NULL, detail TEXT
    );
    CREATE TABLE IF NOT EXISTS strategy_registry (
        name TEXT NOT NULL, version TEXT NOT NULL, status TEXT NOT NULL,
        variants_tested INTEGER NOT NULL DEFAULT 1, metrics TEXT, updated_at TEXT NOT NULL,
        PRIMARY KEY(name, version)
    );
    """,
    # v2 – multi-currency fills, AI cache, owner approvals, settings proposals
    """
    ALTER TABLE fills ADD COLUMN currency TEXT NOT NULL DEFAULT 'CHF';
    ALTER TABLE fills ADD COLUMN fx_to_chf TEXT NOT NULL DEFAULT '1';
    CREATE TABLE IF NOT EXISTS ai_cache (
        key TEXT PRIMARY KEY, task TEXT NOT NULL, model TEXT NOT NULL, result TEXT NOT NULL,
        created_at TEXT NOT NULL, expires_at TEXT NOT NULL, hits INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS approvals (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL,
        payload TEXT NOT NULL, requested_by TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING',
        decided_at TEXT, decided_by TEXT
    );
    CREATE TABLE IF NOT EXISTS self_checks (
        id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, kind TEXT NOT NULL, passed INTEGER NOT NULL,
        summary TEXT NOT NULL, details TEXT NOT NULL
    );
    """,
]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Database:
    def __init__(self, path: str | Path = ":memory:"):
        self.path = str(path)
        if self.path != ":memory:":
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self.conn = sqlite3.connect(self.path, check_same_thread=False, isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute("PRAGMA foreign_keys=ON")
        self.conn.execute("PRAGMA synchronous=FULL")
        self.migrate()

    # -- schema ---------------------------------------------------------
    def migrate(self) -> int:
        with self._lock:
            ver = self.conn.execute("PRAGMA user_version").fetchone()[0]
            for i, sql in enumerate(MIGRATIONS[ver:], start=ver + 1):
                self.conn.executescript(sql)
                self.conn.execute(f"PRAGMA user_version={i}")
            return self.conn.execute("PRAGMA user_version").fetchone()[0]

    @contextmanager
    def tx(self):
        """Serializable write transaction (BEGIN IMMEDIATE takes the write lock up front)."""
        with self._lock:
            self.conn.execute("BEGIN IMMEDIATE")
            try:
                yield self.conn
                self.conn.execute("COMMIT")
            except BaseException:
                self.conn.execute("ROLLBACK")
                raise

    def q(self, sql: str, params=()) -> list[sqlite3.Row]:
        with self._lock:
            return self.conn.execute(sql, params).fetchall()

    def x(self, sql: str, params=()) -> None:
        with self._lock:
            self.conn.execute(sql, params)

    # -- state ----------------------------------------------------------
    def set_state(self, key: str, value) -> None:
        self.x("INSERT INTO system_state(key,value,updated_at) VALUES(?,?,?) "
               "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
               (key, json.dumps(value), _now()))

    def get_state(self, key: str, default=None):
        rows = self.q("SELECT value FROM system_state WHERE key=?", (key,))
        return json.loads(rows[0]["value"]) if rows else default

    # -- audit (tamper-evident hash chain) -------------------------------
    def audit(self, actor: str, event: str, payload: dict) -> str:
        with self.tx() as c:
            row = c.execute("SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1").fetchone()
            prev = row["hash"] if row else "GENESIS"
            ts = _now()
            body = json.dumps(payload, sort_keys=True, default=str)
            h = hashlib.sha256(f"{prev}|{ts}|{actor}|{event}|{body}".encode()).hexdigest()
            c.execute("INSERT INTO audit_log(ts,actor,event,payload,prev_hash,hash) VALUES(?,?,?,?,?,?)",
                      (ts, actor, event, body, prev, h))
            return h

    def verify_audit_chain(self) -> bool:
        prev = "GENESIS"
        for r in self.q("SELECT * FROM audit_log ORDER BY id"):
            h = hashlib.sha256(f"{prev}|{r['ts']}|{r['actor']}|{r['event']}|{r['payload']}".encode()).hexdigest()
            if r["prev_hash"] != prev or r["hash"] != h:
                return False
            prev = h
        return True

    def heartbeat(self, component: str, status: str = "OK", detail: str = "") -> None:
        self.x("INSERT INTO heartbeats(component,ts,status,detail) VALUES(?,?,?,?) "
               "ON CONFLICT(component) DO UPDATE SET ts=excluded.ts,status=excluded.status,detail=excluded.detail",
               (component, _now(), status, detail))

    def backup(self, dest: str | Path) -> None:
        with self._lock:
            target = sqlite3.connect(str(dest))
            self.conn.backup(target)
            target.close()
