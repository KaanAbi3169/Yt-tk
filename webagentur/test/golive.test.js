'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { tmpDb } = require('./helpers'); const { createApp } = require('../src/server'); const { setSettings } = require('../src/db');
const { seedDemo } = require('../src/demo'); const { scanForWork, enqueue, designHash } = require('../src/pipeline');
const golive = require('../src/golive'); const { blockCompany } = require('../src/dedupe');

const PDF = Buffer.from('%PDF-1.4 Freigabe Beispiel').toString('base64');
const ORDER = { title: 'Webauftritt', service_date: '2026-12-01', vat_bp: 810, positions: [{ text: 'Webauftritt', qty: 1, unit_chf: '1500.00' }] };
async function boot() { const db = tmpDb(); const app = createApp(db, { port: 0 }); const port = await app.listen(0); app.pipeline.localBase = `http://127.0.0.1:${port}`; setSettings(db, { browser_audit: false, sender_name: 'A Muster', sender_street: 'Weg 1', sender_zip_city: '6403 K' }); seedDemo(db); scanForWork(db); await app.pipeline.runPending(); return { db, app, id: db.get("SELECT id FROM companies WHERE name LIKE 'Gasthaus%'").id }; }
const redesign = async (db, app, id) => { const au = db.get('SELECT input_hash FROM audits WHERE company_id=?', id); enqueue(db, 'design', id, designHash(db.get('SELECT * FROM companies WHERE id=?', id), au), { priority: 9 }); await app.pipeline.runPending(); };

test('Freigabe-Upload: einmalig gespeichert, Rechnung einmalig, Entwurf blockiert bis Angaben ergänzt sind', async () => {
  const { db, app, id } = await boot();
  const a = golive.recordApproval(db, id, { filename: 'Freigabe Kunde.pdf', data_base64: PDF }); const b = golive.recordApproval(db, id, { filename: 'nochmal.pdf', data_base64: PDF });
  assert.ok(a.created && !b.created); assert.strictEqual(db.get('SELECT COUNT(*) n FROM approvals').n, 1);
  const r1 = golive.runGoLive(db, id, { order: ORDER }); const r2 = golive.runGoLive(db, id, { order: ORDER });
  assert.ok(r1.steps.rechnung.ok); assert.strictEqual(db.get('SELECT COUNT(*) n FROM invoices').n, 1); assert.strictEqual(db.get('SELECT COUNT(*) n FROM orders').n, 1); assert.match(r2.steps.rechnung.detail, /bereits vorhanden/);
  assert.ok(!r1.steps.paket.ok); assert.ok(r1.blockers.includes('Impressum und Datenschutz'));
  assert.throws(() => golive.productionZip(db, id), /fehlen noch Angaben/);
  golive.setContent(db, id, { about: 'Familienbetrieb am See.', impressum_url: 'https://example.invalid/impressum', datenschutz_url: 'https://example.invalid/datenschutz' });
  await redesign(db, app, id);
  const r3 = golive.runGoLive(db, id); assert.ok(r3.steps.paket.ok); assert.deepStrictEqual(r3.blockers, []);
  const zip = golive.productionZip(db, id); assert.strictEqual(zip.readUInt32LE(0), 0x04034b50);
  const html = golive.toProduction(db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', id).html).html;
  assert.ok(!/<div class="entwurf-banner"|noindex|class="fehlt"|<aside class="fehlend"/.test(html)); assert.match(html, /index,follow/); assert.match(html, /Familienbetrieb am See/);
  assert.strictEqual(db.get("SELECT status FROM companies WHERE id=?", id).status, 'fakturiert');
  await app.close();
});
test('Veröffentlichung: nur mit Bestätigung + Checkliste, nur einmal; Netlify-Weg mit Token', async () => {
  const { db, app, id } = await boot();
  golive.recordApproval(db, id, { filename: 'f.pdf', data_base64: PDF }); golive.runGoLive(db, id, { order: ORDER });
  golive.setContent(db, id, { about: 'x', impressum_url: 'https://a.invalid/i', datenschutz_url: 'https://a.invalid/d' }); await redesign(db, app, id); golive.runGoLive(db, id);
  await assert.rejects(golive.publish(db, id, { confirm: true }), /Checkliste/);
  golive.setChecks(db, id, { fotorechte: true, impressum: true, domain: true, kunde: true });
  await assert.rejects(golive.publish(db, id, {}), /bestätigen/);
  delete process.env.NETLIFY_TOKEN; await assert.rejects(golive.publish(db, id, { confirm: true, via: 'netlify' }), /NETLIFY_TOKEN/);
  process.env.NETLIFY_TOKEN = 't0k'; process.env.NETLIFY_SITE_ID = 'site1'; const calls = [];
  try {
    const r = await golive.publish(db, id, { confirm: true, via: 'netlify', fetchImpl: async (u, o) => { calls.push([u, o]); return { ok: true, status: 200 }; } });
    assert.strictEqual(r.already, false); assert.match(calls[0][0], /sites\/site1\/deploys/); assert.strictEqual(calls[0][1].headers.authorization, 'Bearer t0k'); assert.strictEqual(calls[0][1].body.readUInt32LE(0), 0x04034b50);
    const again = await golive.publish(db, id, { confirm: true, via: 'netlify', fetchImpl: async () => { throw new Error('darf nicht erneut deployen'); } }); assert.ok(again.already);
  } finally { delete process.env.NETLIFY_TOKEN; delete process.env.NETLIFY_SITE_ID; }
  assert.strictEqual(calls.length, 1); await app.close();
});
test('Upload-Schutz: Dateityp, Grösse, gesperrte Firma; Hosting-Regelwerk', async () => {
  const { db, app, id } = await boot();
  assert.throws(() => golive.recordApproval(db, id, { filename: 'x.exe', data_base64: PDF }), /nicht erlaubt/);
  assert.throws(() => golive.recordApproval(db, id, { filename: 'x.pdf', data_base64: Buffer.alloc(11 * 1024 * 1024).toString('base64') }), /zu gross/);
  const other = db.get("SELECT id FROM companies WHERE id<>?", id).id; blockCompany(db, other, 't'); assert.throws(() => golive.recordApproval(db, other, { filename: 'a.pdf', data_base64: PDF }), /gesperrt/);
  assert.throws(() => golive.runGoLive(db, id), /freigabe hochladen/i);
  assert.ok(golive.recommendHosting({ swissData: true })[0].ch); const cheap = golive.recommendHosting({ swissData: false, cheap: true }); assert.ok(!cheap[0].ch); assert.ok(golive.recommendHosting({ swissData: false, cheap: true, autoDeploy: true })[0].auto);
  await app.close();
});
test('HTTP: Freigabe hochladen → Schritte, Paket-Download gesperrt bis vollständig', async () => {
  const { db, app, id } = await boot(); const base = `http://127.0.0.1:${app.server.address().port}`;
  const r = await fetch(`${base}/api/companies/${id}/approval`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ filename: 'frg.pdf', data_base64: PDF, order: ORDER }) });
  const j = await r.json(); assert.strictEqual(r.status, 201, JSON.stringify(j)); assert.ok(j.steps.rechnung.ok); assert.ok(j.blockers.length > 0);
  assert.strictEqual((await fetch(`${base}/export/${id}/live.zip`)).status, 400);
  const g = await (await fetch(`${base}/api/companies/${id}/golive`)).json(); assert.ok(g.hosting.length >= 5); assert.strictEqual(g.readiness.ready, false);
  const dl = await fetch(`${base}/approvals/${j.approval_id}`); assert.strictEqual(dl.status, 200); assert.strictEqual(dl.headers.get('x-content-type-options'), 'nosniff');
  await app.close(); assert.ok(db);
});
