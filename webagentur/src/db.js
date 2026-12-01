'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { nowIso } = require('./util');

const DEFAULTS = {
  place: 'Küssnacht am Rigi', lat: 47.0847, lon: 8.4408, radius_km: 8,
  industries: ['restaurant', 'handwerk', 'coiffeur', 'baeckerei', 'laden', 'gesundheit', 'auto', 'hotel'],
  daily_limit: 20, concurrency: 3, min_priority: 35,
  daily_token_budget: 200000, model_cheap: 'claude-haiku-5-5', model_strong: 'claude-opus-5-5', strong_top_n: 3,
  price_in_per_mtok: '', price_out_per_mtok: '',
  browser_audit: true, daily_run_time: '06:30', auto_merge_maintenance: false,
  sender_name: '', sender_company: '', sender_street: '', sender_zip_city: '', sender_email: '', sender_phone: '',
  sender_uid: '', sender_vat_no: '', sender_iban: '', public_base_url: '', payment_days: 30, vat_bp: 810,
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, core_name TEXT, place TEXT, place_norm TEXT, zip TEXT, street TEXT, street_norm TEXT,
  lat REAL, lon REAL, phone TEXT, phone_norm TEXT, email TEXT, email_norm TEXT,
  website TEXT, domain TEXT, social_url TEXT,
  website_status TEXT NOT NULL DEFAULT 'unbekannt' CHECK (website_status IN ('unbekannt','vorhanden','ohne_website')),
  industry TEXT NOT NULL DEFAULT 'dienstleistung', opening_hours TEXT, extra TEXT NOT NULL DEFAULT '{}',
  is_demo INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'neu' CHECK (status IN ('neu','zu_pruefen','kein_bedarf','entwurf_fertig','kontaktiert','auftrag','fakturiert','gesperrt','abgelehnt')),
  contact_state TEXT NOT NULL DEFAULT 'offen' CHECK (contact_state IN ('offen','kontaktiert','nicht_kontaktieren')),
  dup_review INTEGER NOT NULL DEFAULT 0, dup_of INTEGER, group_key TEXT, fingerprint TEXT UNIQUE,
  priority INTEGER, priority_label TEXT, decision TEXT, status_reason TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_c_domain ON companies(domain);
CREATE INDEX IF NOT EXISTS idx_c_phone ON companies(phone_norm);
CREATE INDEX IF NOT EXISTS idx_c_email ON companies(email_norm);
CREATE INDEX IF NOT EXISTS idx_c_group ON companies(group_key);
CREATE TABLE IF NOT EXISTS company_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  source TEXT NOT NULL, source_id TEXT NOT NULL, license TEXT, attribution TEXT, fetched_at TEXT NOT NULL, raw TEXT,
  UNIQUE(source, source_id)
);
CREATE TABLE IF NOT EXISTS dup_decisions (a INTEGER NOT NULL, b INTEGER NOT NULL, verdict TEXT NOT NULL, ts TEXT NOT NULL, PRIMARY KEY (a,b));
CREATE TABLE IF NOT EXISTS audits (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  input_hash TEXT NOT NULL, url TEXT, http_status INTEGER, load_ms INTEGER, pages TEXT, facts TEXT, findings TEXT, mobile TEXT, error TEXT, created_at TEXT NOT NULL,
  UNIQUE(company_id, input_hash)
);
CREATE TABLE IF NOT EXISTS drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL, brief TEXT, html TEXT NOT NULL, missing TEXT, qa TEXT, engine TEXT, created_at TEXT NOT NULL,
  UNIQUE(company_id, content_hash)
);
CREATE TABLE IF NOT EXISTS mails (
  company_id INTEGER PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  to_addr TEXT, subject TEXT NOT NULL, body TEXT NOT NULL, edited INTEGER NOT NULL DEFAULT 0, engine TEXT, qa TEXT, source_hash TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER, ts TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_e_company ON events(company_id);
CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT NOT NULL, finished_at TEXT, status TEXT NOT NULL, cancel_requested INTEGER NOT NULL DEFAULT 0, note TEXT);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, agent TEXT NOT NULL, company_id INTEGER, input_hash TEXT NOT NULL, payload TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed','abgebrochen')),
  priority INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, error TEXT, cause TEXT, result TEXT,
  created_at TEXT NOT NULL, started_at TEXT, finished_at TEXT, run_id INTEGER,
  UNIQUE(kind, company_id, input_hash)
);
CREATE TABLE IF NOT EXISTS llm_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, day TEXT NOT NULL, task TEXT NOT NULL, company_id INTEGER, model TEXT NOT NULL,
  tier TEXT, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 1, note TEXT
);
CREATE TABLE IF NOT EXISTS contact_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id), kind TEXT NOT NULL, ts TEXT NOT NULL, note TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_first_contact ON contact_log(company_id) WHERE kind='erstkontakt';
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id), order_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL, service_date TEXT NOT NULL, positions TEXT NOT NULL, vat_bp INTEGER NOT NULL, payment_days INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'bestaetigt', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id), number TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL, due_at TEXT NOT NULL, net_rappen INTEGER NOT NULL, vat_rappen INTEGER NOT NULL, total_rappen INTEGER NOT NULL, snapshot TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id), filename TEXT NOT NULL, mime TEXT, size INTEGER NOT NULL,
  sha TEXT NOT NULL, path TEXT NOT NULL, note TEXT, order_id INTEGER, uploaded_at TEXT NOT NULL, UNIQUE(company_id, sha)
);
CREATE TABLE IF NOT EXISTS golive (
  company_id INTEGER PRIMARY KEY REFERENCES companies(id), requirements TEXT NOT NULL DEFAULT '{}', checks TEXT NOT NULL DEFAULT '{}',
  steps TEXT NOT NULL DEFAULT '{}', published_at TEXT, published_via TEXT, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS editors (
  company_id INTEGER PRIMARY KEY REFERENCES companies(id), token_hash TEXT NOT NULL UNIQUE, public_id TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, rotated_at TEXT
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER NOT NULL REFERENCES companies(id), kind TEXT NOT NULL CHECK (kind IN ('news','event')),
  title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', link TEXT, date_from TEXT NOT NULL, date_to TEXT, time TEXT, place TEXT,
  published INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_company ON posts(company_id, kind, published);
CREATE TABLE IF NOT EXISTS maintenance_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, title TEXT NOT NULL, reason TEXT, branch TEXT, base_commit TEXT, merge_commit TEXT,
  status TEXT NOT NULL, files TEXT, test_output TEXT, restore TEXT, data_check TEXT
);
`;

function openDb(file) {
  const p = file || process.env.AGENCY_DB || path.join(__dirname, '..', 'data', 'agentur.db');
  if (p !== ':memory:') fs.mkdirSync(path.dirname(p), { recursive: true });
  const db = new DatabaseSync(p);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=8000; PRAGMA synchronous=NORMAL;');
  db.exec(SCHEMA);
  db.path = p;
  let depth = 0;
  db.tx = (fn) => {           // BEGIN IMMEDIATE: parallele Prozesse laufen nacheinander
    if (depth > 0) return fn();
    db.exec('BEGIN IMMEDIATE'); depth++;
    try { const r = fn(); db.exec('COMMIT'); return r; }
    catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; }
    finally { depth--; }
  };
  db.all = (sql, ...a) => db.prepare(sql).all(...a);
  db.get = (sql, ...a) => db.prepare(sql).get(...a);
  db.run = (sql, ...a) => db.prepare(sql).run(...a);
  return db;
}

function getSettings(db) {
  const out = { ...DEFAULTS };
  for (const r of db.all('SELECT key,value FROM settings')) { try { out[r.key] = JSON.parse(r.value); } catch { out[r.key] = r.value; } }
  return out;
}
function setSettings(db, patch) {
  const allowed = Object.keys(DEFAULTS);
  db.tx(() => {
    for (const [k, v] of Object.entries(patch)) {
      if (!allowed.includes(k)) continue;
      db.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v));
    }
  });
  return getSettings(db);
}
function logEvent(db, companyId, kind, text) {
  db.run('INSERT INTO events(company_id,ts,kind,text) VALUES(?,?,?,?)', companyId ?? null, nowIso(), kind, text);
}

// ---- Statuswechsel: ausschliesslich in Code, nie per Modell ----
const TRANSITIONS = {
  neu: ['zu_pruefen', 'kein_bedarf', 'entwurf_fertig', 'gesperrt'],
  zu_pruefen: ['neu', 'kein_bedarf', 'entwurf_fertig', 'gesperrt'],
  kein_bedarf: ['neu', 'zu_pruefen', 'entwurf_fertig', 'gesperrt'],
  entwurf_fertig: ['neu', 'zu_pruefen', 'kein_bedarf', 'kontaktiert', 'auftrag', 'gesperrt'],
  kontaktiert: ['auftrag', 'gesperrt', 'abgelehnt'],
  auftrag: ['fakturiert', 'abgelehnt'],
  fakturiert: [],
  gesperrt: [],
  abgelehnt: [],
};
function transition(db, companyId, to, reason) {
  return db.tx(() => {
    const c = db.get('SELECT status FROM companies WHERE id=?', companyId);
    if (!c) throw new Error('Firma nicht gefunden');
    if (c.status === to) return false;
    if (!TRANSITIONS[c.status].includes(to)) throw new Error(`Statuswechsel ${c.status} → ${to} ist nicht erlaubt`);
    db.run('UPDATE companies SET status=?, status_reason=?, updated_at=? WHERE id=?', to, reason ?? null, nowIso(), companyId);
    logEvent(db, companyId, 'status', `Status: ${c.status} → ${to}${reason ? ' (' + reason + ')' : ''}`);
    return true;
  });
}

module.exports = { openDb, getSettings, setSettings, logEvent, transition, DEFAULTS, TRANSITIONS };
