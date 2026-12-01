'use strict';
const test = require('node:test'); const assert = require('node:assert');
const path = require('node:path'); const { spawn } = require('node:child_process');
const { tmpDb, rec, src } = require('./helpers'); const { importRecord } = require('../src/dedupe');
const { createOrder, issueInvoice, invoiceHtml, totals } = require('../src/invoice'); const { transition, setSettings } = require('../src/db');
const ready = (db, o = {}) => { setSettings(db, { sender_name: 'A Muster', sender_street: 'Weg 1', sender_zip_city: '6403 Küssnacht' }); const id = importRecord(db, rec(o), src()).companyId; transition(db, id, 'entwurf_fertig', 't'); return id; };
const ord = (id, k = 'k1', extra = {}) => ({ company_id: id, order_key: k, title: 'Web', service_date: '2026-12-01', positions: [{ text: 'Seite', qty: 1, unit_chf: '1500.00' }, { text: 'Foto', qty: 2.5, unit_chf: '33.33' }], ...extra });

test('Beträge: Rappen-genau, MWST aus Auftragsdaten, 0 % möglich', () => {
  const p = [{ total_rappen: 150000 }, { total_rappen: 8333 }];
  assert.deepStrictEqual(totals(p, 810), { net: 158333, vat: 12825, total: 171158 });
  assert.strictEqual(totals(p, 0).vat, 0);
});
test('Auftrag und Rechnung sind idempotent (doppelter Klick = dieselbe Rechnung)', () => {
  const db = tmpDb(); const id = ready(db);
  const a = createOrder(db, ord(id)); const b = createOrder(db, ord(id));
  assert.ok(a.created && !b.created); assert.strictEqual(a.order.id, b.order.id);
  const i1 = issueInvoice(db, a.order.id), i2 = issueInvoice(db, a.order.id);
  assert.ok(i1.created && !i2.created); assert.strictEqual(i1.invoice.number, i2.invoice.number);
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM invoices').n, 1); assert.strictEqual(db.get('SELECT COUNT(*) n FROM orders').n, 1);
  assert.strictEqual(db.get('SELECT status FROM companies WHERE id=?', id).status, 'fakturiert');
  assert.match(i1.invoice.number, /^RE-\d{4}-0001$/);
});
test('Rechnungsnummern fortlaufend, Rechnung bleibt nach Einstellungsänderung unverändert, Druckansicht vollständig', () => {
  const db = tmpDb(); const a = ready(db), b = ready(db, { name: 'Zweite Firma GmbH', phone: '', email: '', street: 'Q 1' });
  const i1 = issueInvoice(db, createOrder(db, ord(a, 'a')).order.id).invoice; const i2 = issueInvoice(db, createOrder(db, ord(b, 'b', { vat_bp: 0 })).order.id).invoice;
  assert.match(i2.number, /-0002$/);
  setSettings(db, { sender_name: 'Geändert', vat_bp: 999 });
  const html = invoiceHtml(db.get('SELECT * FROM invoices WHERE id=?', i1.id));
  for (const t of ['A Muster', 'Leistungsdatum', '01.12.2026', 'Zahlbar bis', '31.12.2026', 'MWST 8.1', 'CHF', i1.number]) assert.ok(html.includes(t), t);
  assert.ok(!html.includes('Geändert'));
});
test('Gesperrte Firma / falscher Status / fehlender Absender / ungültige Preise werden abgelehnt', () => {
  const db = tmpDb(); const id = importRecord(db, rec(), src()).companyId;
  assert.throws(() => createOrder(db, ord(id)), /nicht möglich/);
  transition(db, id, 'entwurf_fertig', 't');
  assert.throws(() => createOrder(db, ord(id, 'x', { positions: [{ text: 'x', qty: 1, unit_chf: '-5' }] })), /Preis/);
  const o = createOrder(db, ord(id)).order; assert.throws(() => issueInvoice(db, o.id), /Absenderangaben/);
  const db2 = tmpDb(); const g = ready(db2); require('../src/dedupe').blockCompany(db2, g, 'x'); assert.throws(() => createOrder(db2, ord(g)), /gesperrt/);
});
test('Parallel: zwei Prozesse lösen denselben Rechnungsvorgang aus → genau eine Rechnung', async () => {
  const db = tmpDb(); const id = ready(db); const o = createOrder(db, ord(id)).order; const f = db.path; db.close();
  const code = `const {openDb}=require('./src/db');const i=require('./src/invoice');const db=openDb(process.argv[1]);const r=i.issueInvoice(db,+process.argv[2]);console.log(r.invoice.number)`;
  const run = () => new Promise((res) => { const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', code, f, String(o.id)], { cwd: path.join(__dirname, '..') }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', () => res(out.trim())); });
  const [x, y] = await Promise.all([run(), run()]);
  assert.strictEqual(x, y); const d2 = require('../src/db').openDb(f);
  assert.strictEqual(d2.get('SELECT COUNT(*) n FROM invoices').n, 1);
});
