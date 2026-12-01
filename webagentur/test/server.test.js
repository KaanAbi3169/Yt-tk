'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { tmpDb } = require('./helpers'); const { createApp } = require('../src/server'); const { setSettings } = require('../src/db');

async function boot() { const db = tmpDb(); const app = createApp(db, { port: 0 }); const port = await app.listen(0); app.pipeline.localBase = `http://127.0.0.1:${port}`; setSettings(db, { browser_audit: false, sender_name: 'T', sender_street: 'S 1', sender_zip_city: '6403 K' }); return { db, app, base: `http://127.0.0.1:${port}` }; }
const post = (base, p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });

test('API: Demo, Vorschau, Export, Sperre, Rechnung idempotent über HTTP', async () => {
  const { db, app, base } = await boot();
  assert.strictEqual((await post(base, '/api/demo/seed', {})).status, 200);
  await app.pipeline.runPending();
  const list = await (await fetch(base + '/api/companies')).json(); assert.strictEqual(list.length, 2);
  const id = list[0].id;
  const pv = await fetch(`${base}/preview/${id}`); assert.match(pv.headers.get('content-security-policy'), /default-src 'none'/); assert.match(await pv.text(), /viewport/);
  const zip = Buffer.from(await (await fetch(`${base}/export/${id}.zip`)).arrayBuffer()); assert.strictEqual(zip.readUInt32LE(0), 0x04034b50);
  const mail = await post(base, `/api/companies/${id}/mail`, { subject: 'Neu', body: 'Guten Tag\n\nText?' }); assert.strictEqual(mail.status, 200);
  assert.strictEqual((await (await fetch(`${base}/api/companies/${id}`)).json()).mail.subject, 'Neu');
  const body = { order_key: 'k', title: 'W', service_date: '2026-12-01', vat_bp: 810, positions: [{ text: 'Seite', qty: 1, unit_chf: '1000' }] };
  const o1 = await (await post(base, `/api/companies/${id}/orders`, body)).json(); const o2 = await (await post(base, `/api/companies/${id}/orders`, body)).json();
  assert.strictEqual(o1.order_id, o2.order_id);
  const [i1, i2] = await Promise.all([post(base, `/api/orders/${o1.order_id}/invoice`, {}), post(base, `/api/orders/${o1.order_id}/invoice`, {})].map((p) => p.then((r) => r.json())));
  assert.strictEqual(i1.number, i2.number); assert.strictEqual(db.get('SELECT COUNT(*) n FROM invoices').n, 1);
  const html = await (await fetch(`${base}/invoice/${i1.invoice_id}`)).text(); assert.match(html, /1’080\.\d\d|1’081\.00/);
  const other = list[1].id; assert.strictEqual((await post(base, `/api/companies/${other}/block`, {})).status, 200);
  const r = await post(base, `/api/companies/${other}/contacted`, {}); assert.strictEqual(r.status, 400);
  assert.strictEqual((await post(base, `/api/companies/${other}/rerun`, {})).status, 409);
  assert.strictEqual((await post(base, `/api/companies/${other}/orders`, { ...body, order_key: 'zz' })).status, 400);
  await app.close();
});
test('Sicherheit: Pfadtraversal, fremde Herkunft, Nicht-JSON, fremder Host', async () => {
  const { app, base } = await boot();
  assert.strictEqual((await fetch(base + '/..%2f..%2fpackage.json')).status, 404);
  assert.strictEqual((await fetch(base + '/%2e%2e/package.json')).status, 404);
  assert.strictEqual((await fetch(base + '/api/settings', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })).status, 415);
  assert.strictEqual((await post(base, '/api/settings', {}, { origin: 'http://evil.example' })).status, 403);
  const http = require('node:http');
  const code = await new Promise((res) => http.get({ host: '127.0.0.1', port: new URL(base).port, path: '/api/summary', headers: { host: 'evil.example' } }, (r) => res(r.statusCode)));
  assert.strictEqual(code, 403); await app.close();
});
test('XSS: Firmenname mit HTML erscheint nur als Text in Vorschau-Daten', async () => {
  const { db, app, base } = await boot();
  await post(base, '/api/import/csv', { text: 'name;ort;website\n<img src=x onerror=alert(1)> Bau;Küssnacht;http://127.0.0.1:1/', filename: 'x.csv' });
  await app.pipeline.runPending();
  assert.ok(db.get('SELECT COUNT(*) n FROM companies').n === 1); const html = db.get('SELECT html FROM drafts')?.html || '';
  assert.ok(!html.includes('<img src=x')); await app.close();
});
