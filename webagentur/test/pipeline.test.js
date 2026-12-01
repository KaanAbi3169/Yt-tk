'use strict';
const test = require('node:test'); const assert = require('node:assert');
const http = require('node:http');
const { tmpDb } = require('./helpers'); const { createApp } = require('../src/server');
const { seedDemo } = require('../src/demo'); const { scanForWork, enqueue } = require('../src/pipeline');
const { setSettings } = require('../src/db'); const { blockCompany, canContact } = require('../src/dedupe'); const { transition } = require('../src/db');
const sources = require('../src/sources');

async function boot(db) { const app = createApp(db, { port: 0 }); const port = await app.listen(0); app.pipeline.localBase = `http://127.0.0.1:${port}`; setSettings(db, { browser_audit: false, sender_name: 'T' }); return app; }
const st = (db) => Object.fromEntries(db.all('SELECT name,status FROM companies').map((r) => [r.name.slice(0, 8), r.status]));

test('Demo-Durchlauf: beide Firmen → Entwurf fertig, Mail vorhanden; unveränderte Firmen werden nicht erneut verarbeitet', async () => {
  const db = tmpDb(); const app = await boot(db);
  seedDemo(db); scanForWork(db);
  const r = await app.pipeline.runPending(); assert.strictEqual(r.failed, 0);
  assert.deepStrictEqual(db.all('SELECT status FROM companies').map((x) => x.status), ['entwurf_fertig', 'entwurf_fertig']);
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM mails').n, 2); assert.strictEqual(db.get('SELECT COUNT(*) n FROM drafts').n, 2);
  const jobs = db.get('SELECT COUNT(*) n FROM jobs').n, usage = db.get('SELECT COUNT(*) n FROM llm_usage').n;
  assert.strictEqual(scanForWork(db), 0); seedDemo(db); assert.strictEqual(scanForWork(db), 0);
  const r2 = await app.pipeline.runPending(); assert.strictEqual(r2.done + r2.skipped, 0);
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM jobs').n, jobs); assert.strictEqual(db.get('SELECT COUNT(*) n FROM llm_usage').n, usage);
  // Prioritäten: Restaurant (viele Lücken) vor Schreinerei
  const [a, b] = db.all('SELECT priority FROM companies ORDER BY id').map((x) => x.priority); assert.ok(a > b);
  await app.close();
});
test('Gesperrte/kontaktierte Firma wird nicht weiter verarbeitet', async () => {
  const db = tmpDb(); const app = await boot(db); seedDemo(db); scanForWork(db); await app.pipeline.runPending();
  const id = db.get("SELECT id FROM companies WHERE name LIKE 'Schreinerei%'").id; blockCompany(db, id, 'test');
  enqueue(db, 'audit', id, 'force-1'); const r = await app.pipeline.runPending();
  assert.strictEqual(r.skipped, 1); assert.ok(!canContact(db, id).ok); assert.strictEqual(db.get('SELECT status FROM companies WHERE id=?', id).status, 'gesperrt');
  await app.close();
});
test('Abgebrochener Durchlauf: nichts halb gespeichert, Fortsetzen vollendet ohne Doppelte', async () => {
  const db = tmpDb(); const real = globalThis.fetch;
  globalThis.fetch = (url, o = {}) => new Promise((res, rej) => { const t = setTimeout(() => real(url, o).then(res, rej), 300); o.signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('aborted')); }); });
  try {
    const app = await boot(db); setSettings(db, { concurrency: 1 });
    for (let i = 0; i < 6; i++) db.run("INSERT INTO companies(name,place,industry,website,domain,website_status,extra,is_demo,status,created_at,updated_at,fingerprint) VALUES(?,?,?,?,?,?,?,1,'neu','x','x',?)",
      'Abbruch ' + i, 'Immensee', 'handwerk', `http://a${i}.invalid/`, `a${i}.invalid`, 'vorhanden', JSON.stringify({ demo_site: '/demo-sites/schreinerei/' }), 'fp' + i);
    scanForWork(db);
    const p = app.pipeline.runPending(); await new Promise((r) => setTimeout(r, 450)); app.pipeline.cancel(); const r = await p;
    assert.ok(r.cancelled); const ab = db.get("SELECT COUNT(*) n FROM jobs WHERE status='abgebrochen'").n; assert.ok(ab >= 3, 'abgebrochen: ' + ab);
    assert.strictEqual(db.get("SELECT COUNT(*) n FROM jobs WHERE status='running'").n, 0);
    assert.strictEqual(db.get('SELECT COUNT(*) n FROM drafts').n, 0);
    assert.strictEqual(app.pipeline.resume(), ab);
    globalThis.fetch = real; const r2 = await app.pipeline.runPending();
    assert.strictEqual(r2.failed, 0); assert.strictEqual(db.get("SELECT COUNT(*) n FROM companies WHERE status='entwurf_fertig'").n, 6);
    assert.strictEqual(db.get('SELECT COUNT(*) n FROM drafts').n, 6); assert.strictEqual(db.get('SELECT COUNT(*) n FROM mails').n, 6);
    await app.close();
  } finally { globalThis.fetch = real; }
});
test('Fehlgeschlagene Aufgabe zeigt Ursache und lässt sich erneut ausführen; hängende Aufgabe wird nach Neustart wieder aufgenommen', async () => {
  const db = tmpDb(); const app = await boot(db); seedDemo(db); scanForWork(db);
  db.run("UPDATE companies SET website='http://127.0.0.1:1/' , extra='{}' WHERE name LIKE 'Schreinerei%'");   // nicht erreichbar, kein Demo-Pfad
  db.run("UPDATE companies SET is_demo=0 WHERE name LIKE 'Schreinerei%'");
  const rr = await app.pipeline.runPending();
  const sc = db.get("SELECT status FROM companies WHERE name LIKE 'Schreinerei%'").status; assert.strictEqual(sc, 'zu_pruefen');  // Ladefehler ≠ Verkaufsargument
  db.run("UPDATE jobs SET status='failed', error='boom', cause='Testursache' WHERE kind='mail' AND company_id=1");
  const j = db.get("SELECT id FROM jobs WHERE status='failed'"); assert.ok(app.pipeline.retry(j.id));
  await app.pipeline.runPending(); assert.strictEqual(db.get('SELECT status FROM jobs WHERE id=?', j.id).status, 'done');
  db.run("UPDATE jobs SET status='running', started_at='2020-01-01T00:00:00Z' WHERE id=?", j.id); assert.strictEqual(app.pipeline.recoverStale(), 1);
  await app.close(); assert.ok(rr);
});
test('Branchenfilter-Daten: Tageslimit begrenzt neue Firmen aus der Quelle', () => {
  const db = tmpDb(); const W = ['Alpen', 'Berg', 'Cäsar', 'Dorf', 'Egli', 'Fuchs', 'Gotthard', 'Hirsch', 'Igel', 'Jura'];
  const el = W.map((w, i) => ({ type: 'node', id: i, lat: 47, lon: 8, tags: { name: 'Laden ' + w,  shop: 'bakery', 'addr:city': 'Küssnacht' } }));
  const num = tmpDb(); const d = sources.importOsmElements(num, [1, 2].map((i) => ({ type: 'node', id: 100 + i, tags: { name: 'Filiale ' + i + ' Muster', shop: 'bakery', 'addr:city': 'Küssnacht' } })));
  assert.strictEqual(d.neu + d.konflikt, 2); assert.strictEqual(num.get('SELECT COUNT(*) n FROM companies').n, 2);
  const s = sources.importOsmElements(db, el, { limit: 3 }); assert.strictEqual(s.neu, 3); assert.strictEqual(db.get('SELECT COUNT(*) n FROM companies').n, 3);
});
