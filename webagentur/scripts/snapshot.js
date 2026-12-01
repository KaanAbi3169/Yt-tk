'use strict';
// Erzeugt eine statische, nur lesbare HTML-Ansicht der aktuellen Daten (z. B. fürs Handy): node scripts/snapshot.js [out.html]
const fs = require('node:fs'); const path = require('node:path');
const { openDb } = require('../src/db'); const { createApp } = require('../src/server'); const { invoiceHtml } = require('../src/invoice');
const db = openDb(process.env.AGENCY_DB); const app = createApp(db, { port: 0 }); const p = (s) => { try { return JSON.parse(s); } catch { return null; } };
const companies = db.all('SELECT id FROM companies WHERE is_demo=1 ORDER BY id').map(({ id }) => {
  const c = db.get('SELECT * FROM companies WHERE id=?', id); const au = db.get('SELECT * FROM audits WHERE company_id=? ORDER BY id DESC LIMIT 1', id);
  const dr = db.get('SELECT * FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', id); const m = db.get('SELECT * FROM mails WHERE company_id=?', id);
  const inv = db.get('SELECT i.* FROM invoices i JOIN orders o ON o.id=i.order_id WHERE o.company_id=?', id);
  return { id, name: c.name, place: c.place, zip: c.zip, street: c.street, phone: c.phone, email: c.email, website: c.website, opening_hours: c.opening_hours, status: c.status, priority: c.priority, priority_label: c.priority_label, contact_state: c.contact_state,
    industry_label: require('../src/profiles').INDUSTRY_LABELS[c.industry], decision: p(c.decision), sources: db.all('SELECT source,license FROM company_sources WHERE company_id=?', id),
    audit: au ? { created_at: au.created_at, pages: p(au.pages) || [], findings: p(au.findings) || [] } : null, draft: dr ? { html: dr.html, missing: p(dr.missing) || [] } : null,
    mail: m ? { subject: m.subject, body: m.body, to_addr: m.to_addr, engine: m.engine } : null, invoice: inv ? { number: inv.number, total_rappen: inv.total_rappen, html: invoiceHtml(inv) } : null,
    events: db.all('SELECT ts,text FROM events WHERE company_id=? ORDER BY id DESC LIMIT 30', id) };
});
const data = JSON.stringify({ generated: new Date().toISOString(), summary: app.summary(), companies }).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ');
const out = path.resolve(process.argv[2] || path.join(__dirname, '..', 'data', 'snapshot.html'));
fs.writeFileSync(out, fs.readFileSync(path.join(__dirname, 'snapshot.tpl.html'), 'utf8').replace('__DATA__', () => data)); console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
