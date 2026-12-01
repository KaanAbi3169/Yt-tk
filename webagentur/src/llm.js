'use strict';
// Claude-Anbindung mit Verbrauchs-Protokoll, Tageslimit und sauberem Rückfall auf Code.
// Ohne ANTHROPIC_API_KEY wird nichts aufgerufen: Aufgaben laufen dann regelbasiert (Eintrag «(Code)», 0 Tokens).
const { getSettings } = require('./db');
const { nowIso, today } = require('./util');

let transportOverride = null;           // für Tests
const setTransport = (t) => { transportOverride = t; };

async function httpTransport({ model, system, user, maxTokens }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
    signal: AbortSignal.timeout(90000),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude-API ${res.status}: ${j?.error?.message || 'Fehler'}`);
  return { text: (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''), usage: j.usage || {} };
}

const hasKey = () => !!process.env.ANTHROPIC_API_KEY || !!transportOverride;

function usedToday(db) {
  const r = db.get('SELECT COALESCE(SUM(input_tokens+output_tokens),0) t FROM llm_usage WHERE day=? AND ok=1', today());
  return r.t;
}
function log(db, row) {
  db.run('INSERT INTO llm_usage(ts,day,task,company_id,model,tier,input_tokens,output_tokens,ok,note) VALUES(?,?,?,?,?,?,?,?,?,?)',
    nowIso(), today(), row.task, row.companyId ?? null, row.model, row.tier ?? null, row.in ?? 0, row.out ?? 0, row.ok ? 1 : 0, row.note ?? null);
}
function strongCallsToday(db) {
  return db.get("SELECT COUNT(*) n FROM llm_usage WHERE day=? AND tier='strong' AND ok=1", today()).n;
}

/** Gibt {text, model, usage} zurück oder null (kein Schlüssel / Limit / Fehler) – Aufrufer fällt dann auf Code zurück. */
async function ask(db, { task, tier = 'cheap', system, user, maxTokens = 800, companyId = null }) {
  const s = getSettings(db);
  const model = tier === 'strong' ? s.model_strong : s.model_cheap;
  if (!hasKey()) { log(db, { task, companyId, model: '(Code)', tier: 'code', ok: true, note: 'Kein API-Schlüssel – regelbasiert' }); return null; }
  if (usedToday(db) >= s.daily_token_budget) { log(db, { task, companyId, model: '(Code)', tier: 'code', ok: true, note: 'Tageslimit für Tokens erreicht – regelbasiert' }); return null; }
  if (tier === 'strong' && strongCallsToday(db) >= s.strong_top_n && task === 'design') { log(db, { task, companyId, model: '(Code)', tier: 'code', ok: true, note: 'Starkes Modell nur für die besten Kandidaten pro Tag' }); return null; }
  try {
    const r = await (transportOverride || httpTransport)({ model, system, user, maxTokens });
    log(db, { task, companyId, model, tier, in: r.usage?.input_tokens || 0, out: r.usage?.output_tokens || 0, ok: true });
    return { text: r.text, model, usage: r.usage };
  } catch (e) {
    log(db, { task, companyId, model, tier, ok: false, note: String(e.message).slice(0, 300) });
    return null;
  }
}

function extractJson(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

function usageSummary(db) {
  const s = getSettings(db);
  const rows = db.all(`SELECT day, model, tier, task, COUNT(*) calls, SUM(input_tokens) tin, SUM(output_tokens) tout, SUM(CASE WHEN ok=0 THEN 1 ELSE 0 END) errors
    FROM llm_usage GROUP BY day, model, tier, task ORDER BY day DESC, model LIMIT 200`);
  const pin = parseFloat(s.price_in_per_mtok), pout = parseFloat(s.price_out_per_mtok);
  const priced = Number.isFinite(pin) && Number.isFinite(pout);
  const totals = db.get('SELECT COALESCE(SUM(input_tokens),0) tin, COALESCE(SUM(output_tokens),0) tout, COUNT(*) calls FROM llm_usage WHERE model<>\'(Code)\'');
  return {
    rows, used_today: usedToday(db), budget: s.daily_token_budget, key_present: !!process.env.ANTHROPIC_API_KEY,
    models: { cheap: s.model_cheap, strong: s.model_strong }, totals,
    cost_estimate: priced ? +((totals.tin * pin + totals.tout * pout) / 1e6).toFixed(4) : null,
    note: priced ? 'Kosten = Tokens × von Ihnen eingetragene Preise (Einstellungen).' : 'Kosten werden nicht geschätzt: Tragen Sie die aktuellen Preise pro Million Tokens in den Einstellungen ein.',
  };
}

module.exports = { ask, extractJson, usageSummary, setTransport, hasKey, strongCallsToday };
