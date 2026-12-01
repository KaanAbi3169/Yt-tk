'use strict';
// Buchhaltung: ausschliesslich Code. Beträge in Rappen (Ganzzahlen), Rechnungen unveränderlich (Snapshot), idempotent.
const U = require('./util');
const { getSettings, logEvent, transition } = require('./db');

const zurichToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });

function normalizePositions(positions) {
  if (!Array.isArray(positions) || !positions.length) throw new Error('Mindestens eine Position nötig');
  return positions.map((p, i) => {
    const text = String(p.text || '').trim();
    const qty = Number(p.qty ?? 1);
    const unit = p.unit_rappen != null ? Number(p.unit_rappen) : Math.round(Number(String(p.unit_chf ?? '').replace(/[’' ]/g, '').replace(',', '.')) * 100);
    if (!text) throw new Error(`Position ${i + 1}: Text fehlt`);
    if (!(qty > 0) || qty > 100000) throw new Error(`Position ${i + 1}: Menge ungültig`);
    if (!Number.isInteger(unit) || unit < 0 || unit > 1e9) throw new Error(`Position ${i + 1}: Preis ungültig`);
    return { text, qty, unit_rappen: unit, total_rappen: Math.round(qty * unit) };
  });
}
function totals(positions, vatBp) {
  const net = positions.reduce((a, p) => a + p.total_rappen, 0);
  const vat = Math.round(net * vatBp / 10000);
  return { net, vat, total: net + vat };
}

function createOrder(db, o) {
  return db.tx(() => {
    const key = String(o.order_key || '').trim();
    if (!key) throw new Error('order_key fehlt');
    const ex = db.get('SELECT * FROM orders WHERE order_key=?', key);
    if (ex) return { order: ex, created: false };
    const c = db.get('SELECT * FROM companies WHERE id=?', o.company_id);
    if (!c) throw new Error('Firma nicht gefunden');
    if (c.contact_state === 'nicht_kontaktieren' || c.status === 'gesperrt') throw new Error('Firma ist gesperrt');
    if (!['entwurf_fertig', 'kontaktiert', 'auftrag'].includes(c.status)) throw new Error(`Auftrag nicht möglich im Status «${c.status}»`);
    const s = getSettings(db);
    const positions = normalizePositions(o.positions);
    const vat = o.vat_bp != null ? Number(o.vat_bp) : s.vat_bp;
    if (!Number.isInteger(vat) || vat < 0 || vat > 2500) throw new Error('MWST-Satz ungültig');
    const date = String(o.service_date || zurichToday()).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Leistungsdatum ungültig');
    const r = db.run('INSERT INTO orders(company_id,order_key,title,service_date,positions,vat_bp,payment_days,created_at) VALUES(?,?,?,?,?,?,?,?)',
      c.id, key, String(o.title || 'Webauftritt').slice(0, 200), date, JSON.stringify(positions), vat, Number(o.payment_days ?? s.payment_days), U.nowIso());
    if (c.status !== 'auftrag') transition(db, c.id, 'auftrag', 'Auftrag bestätigt');
    logEvent(db, c.id, 'auftrag', `Auftrag erfasst: ${o.title || 'Webauftritt'} (${U.chf(totals(positions, vat).total)} CHF inkl. MWST)`);
    return { order: db.get('SELECT * FROM orders WHERE id=?', Number(r.lastInsertRowid)), created: true };
  });
}

function issueInvoice(db, orderId) {
  return db.tx(() => {
    const ex = db.get('SELECT * FROM invoices WHERE order_id=?', orderId);
    if (ex) return { invoice: ex, created: false };
    const o = db.get('SELECT * FROM orders WHERE id=?', orderId);
    if (!o) throw new Error('Auftrag nicht gefunden');
    const s = getSettings(db);
    const missing = [['sender_name', 'Name'], ['sender_street', 'Strasse'], ['sender_zip_city', 'PLZ Ort']].filter(([k]) => !String(s[k] || '').trim()).map(([, l]) => l);
    if (missing.length) throw new Error(`Absenderangaben unvollständig (Einstellungen): ${missing.join(', ')}`);
    const c = db.get('SELECT * FROM companies WHERE id=?', o.company_id);
    const positions = JSON.parse(o.positions);
    const t = totals(positions, o.vat_bp);
    const issued = zurichToday(); const year = issued.slice(0, 4);
    db.run('INSERT INTO counters(name,value) VALUES(?,1) ON CONFLICT(name) DO UPDATE SET value=value+1', `rechnung-${year}`);
    const n = db.get('SELECT value FROM counters WHERE name=?', `rechnung-${year}`).value;
    const number = `RE-${year}-${String(n).padStart(4, '0')}`;
    const snapshot = {
      number, issued_at: issued, due_at: U.addDays(issued, o.payment_days), service_date: o.service_date, title: o.title, currency: 'CHF', vat_bp: o.vat_bp, positions,
      sender: { name: s.sender_name, company: s.sender_company, street: s.sender_street, zip_city: s.sender_zip_city, email: s.sender_email, phone: s.sender_phone, uid: s.sender_uid, vat_no: s.sender_vat_no, iban: s.sender_iban },
      recipient: { name: c.name, street: c.street, zip_city: [c.zip, c.place].filter(Boolean).join(' '), email: c.email },
      demo: !!c.is_demo, payment_days: o.payment_days, totals: t,
    };
    const r = db.run('INSERT INTO invoices(order_id,number,issued_at,due_at,net_rappen,vat_rappen,total_rappen,snapshot) VALUES(?,?,?,?,?,?,?,?)',
      orderId, number, issued, snapshot.due_at, t.net, t.vat, t.total, JSON.stringify(snapshot));
    if (c.status === 'auftrag') transition(db, c.id, 'fakturiert', `Rechnung ${number}`);
    logEvent(db, c.id, 'rechnung', `Rechnung ${number} erstellt: ${U.chf(t.total)} CHF`);
    return { invoice: db.get('SELECT * FROM invoices WHERE id=?', Number(r.lastInsertRowid)), created: true };
  });
}

function invoiceHtml(inv) {
  const s = JSON.parse(inv.snapshot); const e = U.esc;
  const vatTxt = s.vat_bp > 0 ? `MWST ${(s.vat_bp / 100).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} %` : 'MWST (nicht mehrwertsteuerpflichtig)';
  const sender = [s.sender.company, s.sender.name, s.sender.street, s.sender.zip_city].filter(Boolean);
  const rec = [s.recipient.name, s.recipient.street, s.recipient.zip_city].filter(Boolean);
  return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rechnung ${e(s.number)}</title>
<style>
@page{size:A4;margin:16mm 18mm}*{box-sizing:border-box}body{font:11pt/1.45 -apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#111;margin:0;background:#eef0f2}
.page{background:#fff;max-width:210mm;margin:12px auto;padding:16mm 18mm;position:relative;min-height:290mm}
.top{display:flex;justify-content:space-between;gap:20px}.snd{font-size:9.5pt;color:#333}.snd b{font-size:12pt;color:#000}
.rec{margin-top:22mm;margin-left:auto;width:78mm;min-height:24mm}h1{font-size:17pt;margin:14mm 0 4mm}
.meta{display:grid;grid-template-columns:auto 1fr;gap:2px 16px;font-size:10pt;margin-bottom:8mm}.meta dt{color:#555}.meta dd{margin:0}
table{width:100%;border-collapse:collapse;font-size:10.5pt}th{text-align:left;border-bottom:2px solid #111;padding:6px 4px}td{padding:7px 4px;border-bottom:1px solid #ddd;vertical-align:top}.r{text-align:right;white-space:nowrap}
.tot{margin:6mm 0 0 auto;width:78mm}.tot div{display:flex;justify-content:space-between;padding:3px 0}.tot .g{border-top:2px solid #111;font-weight:700;font-size:12pt;margin-top:4px;padding-top:6px}
.pay{margin-top:12mm;font-size:10pt;border:1px solid #ccc;padding:10px 12px;border-radius:4px}.small{font-size:8.5pt;color:#555;margin-top:8mm}
.demo{position:absolute;top:40%;left:8%;font:700 54pt sans-serif;color:rgba(200,0,0,.12);transform:rotate(-24deg);pointer-events:none;white-space:nowrap}
.bar{max-width:210mm;margin:10px auto;display:flex;gap:10px}.bar button{padding:8px 14px;font:inherit;cursor:pointer}
@media print{body{background:#fff}.page{margin:0;padding:0;min-height:auto;max-width:none}.bar{display:none}}
</style></head><body>
<div class="bar"><button onclick="window.print()">Drucken / als PDF speichern</button></div>
<div class="page">${s.demo ? '<div class="demo">DEMO · FIKTIV</div>' : ''}
<div class="top"><div class="snd"><b>${e(sender[0] || '')}</b><br>${sender.slice(1).map(e).join('<br>')}<br>${[s.sender.phone, s.sender.email].filter(Boolean).map(e).join(' · ')}${s.sender.uid ? `<br>UID: ${e(s.sender.uid)}` : ''}${s.sender.vat_no ? `<br>MWST-Nr.: ${e(s.sender.vat_no)}` : ''}</div></div>
<div class="rec">${rec.map(e).join('<br>')}</div>
<h1>Rechnung ${e(s.number)}</h1>
<dl class="meta"><dt>Rechnungsdatum</dt><dd>${U.dateCh(s.issued_at)}</dd><dt>Leistungsdatum</dt><dd>${U.dateCh(s.service_date)}</dd><dt>Zahlbar bis</dt><dd>${U.dateCh(s.due_at)} (${s.payment_days} Tage netto)</dd><dt>Betreff</dt><dd>${e(s.title)}</dd></dl>
<table><thead><tr><th>Position</th><th class="r">Menge</th><th class="r">Preis CHF</th><th class="r">Total CHF</th></tr></thead><tbody>
${s.positions.map((p) => `<tr><td>${e(p.text)}</td><td class="r">${p.qty}</td><td class="r">${U.chf(p.unit_rappen)}</td><td class="r">${U.chf(p.total_rappen)}</td></tr>`).join('')}
</tbody></table>
<div class="tot"><div><span>Zwischensumme</span><span>${U.chf(s.totals.net)}</span></div><div><span>${e(vatTxt)}</span><span>${U.chf(s.totals.vat)}</span></div><div class="g"><span>Total CHF</span><span>${U.chf(s.totals.total)}</span></div></div>
<div class="pay"><b>Zahlung</b><br>Bitte überweisen Sie ${U.chf(s.totals.total)} CHF bis ${U.dateCh(s.due_at)}${s.sender.iban ? ` auf IBAN <b>${e(s.sender.iban)}</b>` : ' (IBAN in den Einstellungen ergänzen)'}. Zahlungszweck: ${e(s.number)}.</div>
<p class="small">Hinweis: Diese Rechnung enthält keinen QR-Einzahlungsschein.</p>
</div></body></html>`;
}

module.exports = { createOrder, issueInvoice, invoiceHtml, totals, normalizePositions, zurichToday };
