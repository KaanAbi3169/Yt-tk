'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { tmpDb, rec, src } = require('./helpers'); const { importRecord } = require('../src/dedupe');
const R = require('../src/redaktion'); const design = require('../src/design'); const { checkSite } = require('../src/qa');
const { createApp } = require('../src/server'); const { setSettings } = require('../src/db');

const two = () => { const db = tmpDb(); const a = importRecord(db, rec({ name: 'Gemeinde A' }), src()).companyId; const b = importRecord(db, rec({ name: 'Gemeinde B', phone: '', email: '', street: 'Q 1' }), src()).companyId; return { db, a, b }; };
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });

test('Zugang: Token nur als Hash gespeichert, Erneuern macht den alten Link ungültig, Fremde/zufällige Tokens scheitern', () => {
  const { db, a } = two(); const e = R.createEditor(db, a);
  assert.ok(e.token.length >= 30); assert.ok(!JSON.stringify(db.all('SELECT * FROM editors')).includes(e.token));
  assert.strictEqual(R.editorFor(db, e.token).company_id, a); assert.strictEqual(R.editorFor(db, 'x'.repeat(40)), null); assert.strictEqual(R.editorFor(db, ''), null);
  const e2 = R.createEditor(db, a); assert.ok(e2.rotated); assert.strictEqual(e2.public_id, e.public_id); assert.strictEqual(R.editorFor(db, e.token), null); assert.ok(R.editorFor(db, e2.token));
});
test('Beiträge: Prüfung, Mandantentrennung, Feed zeigt nur Veröffentlichtes und kommende Anlässe', () => {
  const { db, a, b } = two(); const ea = R.createEditor(db, a), eb = R.createEditor(db, b);
  assert.throws(() => R.savePost(db, a, { title: '' }), /Titel/); assert.throws(() => R.savePost(db, a, { title: 'x', link: 'javascript:alert(1)' }), /https/); assert.throws(() => R.savePost(db, a, { title: 'x', date_from: '2026-13-40' }), /Datum/);
  assert.throws(() => R.savePost(db, a, { kind: 'event', title: 'x', date_from: '2026-05-02', date_to: '2026-05-01' }), /Enddatum/); assert.throws(() => R.savePost(db, a, { title: 'x', body: 'y'.repeat(2001) }), /zu lang/);
  const pub = R.savePost(db, a, { title: '<b>Neu</b> & wichtig', body: 'Text', published: true, date_from: today() }); R.savePost(db, a, { title: 'Entwurf', published: false });
  R.savePost(db, a, { kind: 'event', title: 'Alt', date_from: '2020-01-01', published: true }); R.savePost(db, a, { kind: 'event', title: 'Kommt', date_from: '2999-01-01', time: '19.00 Uhr', place: 'Saal', published: true });
  const f = R.feed(db, ea.public_id); assert.deepStrictEqual(f.news.map((n) => n.title), ['<b>Neu</b> & wichtig']); assert.deepStrictEqual(f.events.map((n) => n.title), ['Kommt']); assert.strictEqual(f.events[0].place, 'Saal');
  assert.throws(() => R.savePost(db, b, { id: pub.id, title: 'gekapert' }), /nicht gefunden/); assert.throws(() => R.deletePost(db, b, pub.id), /nicht gefunden/);
  assert.strictEqual(R.feed(db, eb.public_id).news.length, 0); assert.strictEqual(R.feed(db, 'a'.repeat(20)), null);
  R.savePost(db, a, { id: pub.id, title: 'Geändert', published: false }); assert.strictEqual(R.feed(db, ea.public_id).news.length, 0);
  assert.ok(R.deletePost(db, a, pub.id)); assert.ok(db.get("SELECT COUNT(*) n FROM events WHERE kind='redaktion'").n >= 5);
});
test('Website: Beiträge werden maskiert eingebaut, Feed-Skript nur mit https-Feed, Qualitätsprüfung besteht', () => {
  const c = { name: 'Gemeinde A', place: 'Vitznau', industry: 'dienstleistung', phone: '041 000 12 34', email: 'a@b.invalid', opening_hours: 'Mo-Fr 08:00-12:00', extra: { feed_url: 'https://red.example.invalid/feed/abcdef0123456789abcd.json' } };
  c.posts = { news: [{ title: '<img src=x onerror=alert(1)>', body: 'Sehr günstig, seit 1990 mit 5 Sterne', link: 'https://x.invalid/a', date_from: '2026-12-01' }], events: [{ title: 'Konzert', time: '19:30 Uhr', place: 'Saal', date_from: '2026-12-05', date_to: '2026-12-06' }] };
  const b = design.codeBrief(c); const out = design.render(c, { extra: c.extra, posts: c.posts }, b);
  assert.ok(!out.html.includes('<img src=x')); assert.match(out.html, /&lt;img src=x/); assert.match(out.html, /id="aktuell"[^>]*data-feed="https:\/\/red\.example\.invalid\/feed\//); assert.match(out.html, /01\.12\.2026/);
  assert.deepStrictEqual(checkSite(out.html, c, b).errors, []);
  const noFeed = design.render({ ...c, extra: {} }, { extra: {}, posts: { news: [], events: [] } }, b).html; assert.ok(!/id="aktuell"/.test(noFeed));
  const http = design.render({ ...c, extra: { feed_url: 'http://insecure.invalid/f.json' } }, { extra: { feed_url: 'http://insecure.invalid/f.json' }, posts: c.posts }, b).html; assert.ok(!/data-feed/.test(http));
});
test('HTTP: Editor-Seite, API-Schutz, Rate-Limit, CORS-Feed; Redaktions-Server zeigt kein Dashboard', async () => {
  const { db, a } = two(); const e = R.createEditor(db, a);
  const srv = R.createRedaktionServer(db); const port = await srv.listen(0, '127.0.0.1'); const base = `http://127.0.0.1:${port}`;
  try {
    const page = await fetch(`${base}/redaktion/${e.token}`); assert.strictEqual(page.status, 200); assert.match(page.headers.get('content-security-policy'), /default-src 'none'/);
    const H = { 'content-type': 'application/json', 'x-redaktion-token': e.token };
    const s1 = await (await fetch(`${base}/redaktion-api/state`, { headers: H })).json(); assert.match(s1.name, /Gemeinde A/);
    assert.strictEqual((await fetch(`${base}/redaktion-api/save`, { method: 'POST', headers: { ...H, 'content-type': 'text/plain' }, body: '{}' })).status, 415);
    assert.strictEqual((await fetch(`${base}/redaktion-api/save`, { method: 'POST', headers: { ...H, origin: 'http://evil.example' }, body: '{}' })).status, 403);
    const sv = await fetch(`${base}/redaktion-api/save`, { method: 'POST', headers: H, body: JSON.stringify({ title: 'Hallo', published: true, date_from: today() }) }); assert.strictEqual(sv.status, 200);
    const bad = await fetch(`${base}/redaktion-api/save`, { method: 'POST', headers: H, body: JSON.stringify({ title: '' }) }); assert.strictEqual(bad.status, 400); assert.match((await bad.json()).error, /Titel/);
    const fd = await fetch(`${base}/feed/${e.public_id}.json`); assert.strictEqual(fd.headers.get('access-control-allow-origin'), '*'); assert.strictEqual((await fd.json()).news[0].title, 'Hallo');
    assert.strictEqual((await fetch(`${base}/api/summary`)).status, 404); assert.strictEqual((await fetch(`${base}/`)).status, 404);
    let last = 0; for (let i = 0; i < 25; i++) last = (await fetch(`${base}/redaktion-api/state`, { headers: { 'x-redaktion-token': 'falsch'.repeat(6) + i } })).status;
    assert.strictEqual(last, 429);
  } finally { await srv.close(); }
});
test('Dashboard: Zugang erzeugen braucht öffentliche Adresse, setzt Feed und baut Entwurf neu', async () => {
  const db = tmpDb(); const app = createApp(db, { port: 0 }); const port = await app.listen(0); const base = `http://127.0.0.1:${port}`;
  setSettings(db, { browser_audit: false, sender_name: 'T' }); app.pipeline.localBase = base;
  await fetch(base + '/api/demo/seed', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); await app.pipeline.runPending();
  const id = db.get('SELECT id FROM companies LIMIT 1').id; const post = (b) => fetch(`${base}/api/companies/${id}/redaktion`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}) });
  assert.strictEqual((await post()).status, 400);
  setSettings(db, { public_base_url: 'https://redaktion.example.invalid/' }); const r = await post(); const j = await r.json(); assert.strictEqual(r.status, 200, JSON.stringify(j));
  assert.match(j.link, /^https:\/\/redaktion\.example\.invalid\/redaktion\/[\w-]{30,}$/); assert.match(j.feed_url, /^https:\/\/redaktion\.example\.invalid\/feed\/[a-f0-9]{20}\.json$/);
  for (let i = 0; i < 40 && app.pipeline.running; i++) await new Promise((r2) => setTimeout(r2, 100)); await app.pipeline.runPending();
  assert.match(db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', id).html, /data-feed="https:\/\/redaktion\.example\.invalid\/feed/);
  const g = await (await fetch(`${base}/api/companies/${id}/golive`)).json(); assert.ok(g.redaktion.exists); assert.ok(!JSON.stringify(g).includes(j.link.split('/').pop()));
  await app.close();
});
