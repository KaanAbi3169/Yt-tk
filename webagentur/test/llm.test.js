'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { tmpDb } = require('./helpers'); const llm = require('../src/llm'); const { setSettings } = require('../src/db');
const { buildMail } = require('../src/mail');

test('Ohne Schlüssel: kein Aufruf, Rückfall auf Code wird protokolliert', async () => {
  const db = tmpDb(); llm.setTransport(null); const old = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;
  assert.strictEqual(await llm.ask(db, { task: 'mail', system: '', user: '' }), null);
  assert.strictEqual(db.get("SELECT model FROM llm_usage").model, '(Code)'); if (old) process.env.ANTHROPIC_API_KEY = old;
});
test('Mit Modell: Verbrauch wird je Modell protokolliert; Tageslimit stoppt Aufrufe; ungültige Antwort → Vorlage', async () => {
  const db = tmpDb(); const calls = [];
  llm.setTransport(async (a) => { calls.push(a.model); return { text: 'kein json', usage: { input_tokens: 700, output_tokens: 300 } }; });
  try {
    const dec = { findings: [{ id: 'hours_missing', kind: 'beobachtet', relevant: true, weight: 15, mail: 'Öffnungszeiten habe ich auf Ihrer Website nicht gefunden', proposal: 'In meinem Entwurf stehen die Öffnungszeiten in einem Block.' }] };
    const m = await buildMail(db, { id: 1, name: 'Muster', place: 'X', industry: 'laden' }, dec, { sender_name: 'A' });
    assert.match(m.engine, /Vorlage/); assert.deepStrictEqual(calls, ['claude-haiku-5-5']);
    const u = llm.usageSummary(db); assert.strictEqual(u.totals.tin, 700); assert.strictEqual(u.used_today, 1000);
    setSettings(db, { daily_token_budget: 1000 }); assert.strictEqual(await llm.ask(db, { task: 'mail', system: '', user: '' }), null); assert.strictEqual(calls.length, 1);
    setSettings(db, { daily_token_budget: 1e6, strong_top_n: 1 });
    await llm.ask(db, { task: 'design', tier: 'strong', system: '', user: '' }); assert.strictEqual(await llm.ask(db, { task: 'design', tier: 'strong', system: '', user: '' }), null);
    assert.deepStrictEqual(calls.slice(1), ['claude-opus-5-5']);
  } finally { llm.setTransport(null); }
});
test('Gültige Modellantwort wird für Mail übernommen, wenn sie die Prüfung besteht', async () => {
  const db = tmpDb();
  llm.setTransport(async () => ({ text: JSON.stringify({ subject: 'Kurze Idee', body: 'Guten Tag\n\nIch habe mir die Website von Muster angesehen. Dabei ist mir Folgendes aufgefallen: Öffnungszeiten habe ich auf Ihrer Website nicht gefunden.\n\nIn meinem Entwurf stehen die Öffnungszeiten in einem Block, den ich Ihnen gern zeige. Passt das für Sie?' }), usage: { input_tokens: 10, output_tokens: 10 } }));
  try {
    const dec = { findings: [{ id: 'hours_missing', kind: 'beobachtet', relevant: true, weight: 15, mail: 'Öffnungszeiten habe ich auf Ihrer Website nicht gefunden', proposal: 'x' }] };
    const m = await buildMail(db, { id: 1, name: 'Muster', place: 'X', industry: 'laden' }, dec, { sender_name: 'A' });
    assert.match(m.engine, /Claude/); assert.ok(m.body.includes('Freundliche Grüsse'));
  } finally { llm.setTransport(null); }
});
