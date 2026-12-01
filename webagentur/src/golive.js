'use strict';
// Freigabe → Go-live: Aus der hochgeladenen Kundenfreigabe werden Auftrag, Rechnung, Produktionspaket, Hosting-Empfehlung
// und DNS-Mail vorbereitet. Die Veröffentlichung selbst bleibt eine bewusste Handlung (Bestätigung + Checkliste).
const fs = require('node:fs');
const path = require('node:path');
const U = require('./util');
const { getSettings, logEvent } = require('./db');
const inv = require('./invoice');
const design = require('./design');
const { parse } = require('./pipeline');

const ALLOWED = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.txt': 'text/plain', '.eml': 'message/rfc822' };
const bad = (m) => Object.assign(new Error(m), { code: 400 });
const MAX_BYTES = 10 * 1024 * 1024;
const CHECKS = [['fotorechte', 'Rechte an allen Fotos und Texten sind geklärt'], ['impressum', 'Impressum und Datenschutzerklärung sind vorhanden und verlinkt'], ['domain', 'Zugriff auf die Domain (DNS) ist beim Kunden/Webmaster geklärt'], ['kunde', 'Der Kunde hat die endgültige Fassung gesehen']];

// ---------- Hosting-Empfehlung (Regelwerk, Stand der Entwicklung – Preise/Konditionen vor Vertragsabschluss prüfen) ----------
const HOSTS = [
  { id: 'infomaniak', name: 'Infomaniak Web-Hosting', ch: true, static: true, forms: true, free: false, api: false, how: 'SFTP/FTP-Upload der Dateien in den Webordner, Domain im Kundencenter zuweisen', url: 'https://www.infomaniak.com/de/hosting' },
  { id: 'hostpoint', name: 'Hostpoint Webhosting', ch: true, static: true, forms: true, free: false, api: false, how: 'SFTP/FTP-Upload, Domain im Kundenpanel zuweisen', url: 'https://www.hostpoint.ch/hosting/webhosting.html' },
  { id: 'cyon', name: 'cyon Webhosting', ch: true, static: true, forms: true, free: false, api: false, how: 'SFTP/Dateimanager, Domain im Kundenkonto zuweisen', url: 'https://www.cyon.ch/hosting/webhosting' },
  { id: 'cloudflare-pages', name: 'Cloudflare Pages', ch: false, static: true, forms: false, free: true, api: false, how: 'Direct Upload des Ordners im Dashboard, eigene Domain per CNAME', url: 'https://pages.cloudflare.com' },
  { id: 'netlify', name: 'Netlify', ch: false, static: true, forms: true, free: true, api: true, how: 'ZIP-Upload (hier automatisierbar mit NETLIFY_TOKEN + NETLIFY_SITE_ID), eigene Domain per CNAME', url: 'https://www.netlify.com/pricing/' },
  { id: 'github-pages', name: 'GitHub Pages', ch: false, static: true, forms: false, free: true, api: false, how: 'Repository mit index.html, Pages aktivieren, eigene Domain per CNAME (Repository ist bei kostenlosem Konto öffentlich)', url: 'https://pages.github.com' },
];
function recommendHosting(req = {}) {
  const r = { swissData: req.swissData !== false, cheap: !!req.cheap, forms: req.forms !== false, autoDeploy: !!req.autoDeploy };
  return HOSTS.map((h) => {
    let score = 50; const why = [];
    if (r.swissData) { if (h.ch) { score += 30; why.push('Schweizer Anbieter/Datenstandort'); } else { score -= 15; why.push('Datenstandort nicht auf die Schweiz festgelegt'); } }
    if (r.cheap && h.free) { score += 15; why.push('kostenloser Tarif möglich'); }
    if (!r.cheap && !h.free) { score += 5; why.push('inklusive Support/E-Mail-Postfächer im bezahlten Tarif'); }
    if (r.forms && h.forms) { score += 8; why.push('Formular-Versand möglich'); } else if (r.forms) { score -= 6; why.push('Formular-Dienst müsste extern angebunden werden'); }
    if (r.autoDeploy && h.api) { score += 12; why.push('Veröffentlichung hier automatisierbar'); }
    if (h.static) why.push('reine statische Seite genügt');
    return { id: h.id, name: h.name, score, why, how: h.how, url: h.url, ch: h.ch, auto: h.api };
  }).sort((a, b) => b.score - a.score);
}

// ---------- Freigabe ----------
function approvalDir(db) { const d = path.join(path.dirname(db.path), 'approvals'); fs.mkdirSync(d, { recursive: true }); return d; }

function recordApproval(db, companyId, { filename, data_base64, note }) {
  const c = db.get('SELECT * FROM companies WHERE id=?', companyId);
  if (!c) throw bad('Firma nicht gefunden');
  if (c.contact_state === 'nicht_kontaktieren' || c.status === 'gesperrt') throw bad('Firma ist gesperrt');
  const ext = path.extname(String(filename || '')).toLowerCase();
  if (!ALLOWED[ext]) throw bad('Dateityp nicht erlaubt (PDF, PNG, JPG, TXT oder EML)');
  const buf = Buffer.from(String(data_base64 || ''), 'base64');
  if (!buf.length) throw bad('Datei ist leer');
  if (buf.length > MAX_BYTES) throw bad('Datei zu gross (max. 10 MB)');
  const sha = U.sha(buf.toString('base64'), 64);
  const safe = U.slug(path.basename(filename, ext)) + ext;
  const file = path.join(approvalDir(db), `${sha.slice(0, 16)}${ext}`);
  const ex = db.get('SELECT * FROM approvals WHERE company_id=? AND sha=?', companyId, sha);
  if (ex) return { approval: ex, created: false };
  fs.writeFileSync(file, buf);
  const r = db.run('INSERT INTO approvals(company_id,filename,mime,size,sha,path,note,uploaded_at) VALUES(?,?,?,?,?,?,?,?)', companyId, safe, ALLOWED[ext], buf.length, sha, file, note ? String(note).slice(0, 500) : null, U.nowIso());
  logEvent(db, companyId, 'freigabe', `Kundenfreigabe hochgeladen: ${safe} (${Math.round(buf.length / 1024)} KB, Prüfsumme ${sha.slice(0, 10)})`);
  return { approval: db.get('SELECT * FROM approvals WHERE id=?', Number(r.lastInsertRowid)), created: true };
}

// ---------- Produktionspaket ----------
function toProduction(html) {
  let h = html.replace(/<div class="entwurf-banner">[\s\S]*?<\/div>\s*/, '').replace(/<aside class="fehlend">[\s\S]*?<\/aside>\s*/, '')
    .replace('<meta name="robots" content="noindex,nofollow">', '<meta name="robots" content="index,follow">').replace(/ \(Entwurf\)<\/title>/, '</title>');
  const blockers = [...new Set([...h.matchAll(/<mark class="fehlt">\[([^\]]*?) fehlt\]<\/mark>/g)].map((m) => m[1]))];
  return { html: h, blockers };
}
function packageFiles(company, html, domain) {
  const f = design.exportFiles(company, html);
  delete f['LIESMICH.txt'];
  const origin = domain ? `https://${domain}` : null;
  f['robots.txt'] = `User-agent: *\nAllow: /\n${origin ? `Sitemap: ${origin}/sitemap.xml\n` : ''}`;
  if (origin) f['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc><lastmod>${U.today()}</lastmod></url></urlset>\n`;
  let feedOrigin = ''; try { const fu = parse(company.extra, {}).feed_url; if (fu) feedOrigin = ' ' + new URL(fu).origin; } catch { /* kein Feed */ }
  f['_headers'] = `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'${feedOrigin}; base-uri 'none'\n`;
  f['LIESMICH.txt'] = `Website für ${company.name}\n\nEnthält: index.html, style.css, robots.txt${origin ? ', sitemap.xml' : ''}, _headers (Sicherheits-Header für Netlify/Cloudflare Pages).\nHochladen: gesamten Inhalt dieses Ordners in den Webordner des Hostings legen.\nFormulare öffnen das E-Mail-Programm (mailto). Für eigenen Formular-Versand Formular-Dienst anbinden.\n`;
  return f;
}

function dnsMail(company, domain, host) {
  const d = domain || '[Domain des Kunden]';
  return { subject: `Neue Website für ${d}: DNS-Eintrag`, body: `Guten Tag\n\nDie neue Website für ${company.name} ist freigegeben und liegt bei ${host.name} bereit. Damit sie unter ${d} erreichbar wird, braucht es einen DNS-Eintrag:\n\n  Name: www.${d}   Typ: CNAME   Ziel: [Ziel laut ${host.name} nach dem Anlegen der Domain]\n  (für ${d} ohne «www» je nach Anbieter ein A-Eintrag oder eine Weiterleitung auf www)\n\nBitte setzen Sie den Eintrag beim Domain-Verwalter oder nennen Sie mir die Zugangsperson. Die bisherige Website bleibt bis zur Umstellung unverändert erreichbar.\n\nFreundliche Grüsse\n` };
}

function state(db, companyId) {
  const g = db.get('SELECT * FROM golive WHERE company_id=?', companyId);
  return g ? { ...g, requirements: parse(g.requirements, {}), checks: parse(g.checks, {}), steps: parse(g.steps, {}) } : null;
}

/** Führt alle vorbereitenden Schritte aus – jeder Schritt ist wiederholbar und erzeugt nichts doppelt. */
function runGoLive(db, companyId, { order, requirements } = {}) {
  const c = db.get('SELECT * FROM companies WHERE id=?', companyId);
  if (!c) throw bad('Firma nicht gefunden');
  const appr = db.get('SELECT * FROM approvals WHERE company_id=? ORDER BY id DESC LIMIT 1', companyId);
  if (!appr) throw bad('Zuerst die Kundenfreigabe hochladen');
  const steps = {}; const mark = (k, ok, detail) => { steps[k] = { ok, detail }; };
  const settings = getSettings(db);
  const req = { swissData: true, cheap: false, forms: true, autoDeploy: false, ...(state(db, companyId)?.requirements || {}), ...(requirements || {}) };

  mark('freigabe', true, `${appr.filename} vom ${appr.uploaded_at.slice(0, 10)}`);
  // Auftrag + Rechnung (idempotent über order_key und UNIQUE(order_id))
  try {
    if (order) {
      const r = inv.createOrder(db, { ...order, company_id: companyId, order_key: `freigabe-${companyId}-${appr.sha.slice(0, 16)}` });
      db.run('UPDATE approvals SET order_id=? WHERE id=?', r.order.id, appr.id);
      appr.order_id = r.order.id;
    }
    if (!appr.order_id) throw bad('Auftragsdaten (Positionen/Preise) fehlen');
    const i = inv.issueInvoice(db, appr.order_id);
    mark('rechnung', true, `${i.invoice.number} · CHF ${U.chf(i.invoice.total_rappen)}${i.created ? '' : ' (bereits vorhanden)'}`);
  } catch (e) { mark('rechnung', false, e.message); }

  // Produktionspaket
  const draft = db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', companyId);
  let blockers = [];
  if (!draft) mark('paket', false, 'Es gibt noch keinen Entwurf');
  else {
    const p = toProduction(draft.html); blockers = p.blockers;
    mark('paket', blockers.length === 0, blockers.length ? `Noch fehlende Angaben: ${blockers.join(', ')}. Ergänzen oder Bereich weglassen, dann erneut prüfen.` : 'Produktionsfassung ohne Entwurfsmarkierungen erstellt');
  }
  const host = recommendHosting(req);
  mark('hosting', true, `Empfehlung: ${host[0].name} (${host[0].why.slice(0, 2).join(', ')})`);
  const domain = c.domain && !/\.invalid$/.test(c.domain) ? c.domain : (parse(c.extra, {}).live_domain || null);
  mark('dns', !!domain, domain ? `DNS-Mail für ${domain} vorbereitet` : 'Domain unbekannt: unter «Domain» eintragen');

  db.tx(() => {
    db.run(`INSERT INTO golive(company_id,requirements,steps,updated_at) VALUES(?,?,?,?) ON CONFLICT(company_id) DO UPDATE SET requirements=excluded.requirements, steps=excluded.steps, updated_at=excluded.updated_at`, companyId, JSON.stringify(req), JSON.stringify(steps), U.nowIso());
    logEvent(db, companyId, 'golive', `Go-live vorbereitet: ${Object.entries(steps).map(([k, v]) => `${k} ${v.ok ? '✓' : '✗'}`).join(', ')}`);
  });
  return { steps, hosting: host, blockers, domain, dns: dnsMail(c, domain, host[0]), settings_ready: !!settings.sender_name };
}

function setChecks(db, companyId, checks) {
  const cur = state(db, companyId); if (!cur) throw bad('Go-live wurde noch nicht vorbereitet');
  const next = { ...cur.checks }; for (const [k] of CHECKS) if (k in checks) next[k] = !!checks[k];
  db.run('UPDATE golive SET checks=?, updated_at=? WHERE company_id=?', JSON.stringify(next), U.nowIso(), companyId);
  return next;
}

function readiness(db, companyId) {
  const g = state(db, companyId); if (!g) return { ready: false, reasons: ['Go-live noch nicht vorbereitet'] };
  const reasons = [];
  for (const [k, label] of [['freigabe', 'Freigabe'], ['rechnung', 'Rechnung'], ['paket', 'Produktionspaket']]) if (!g.steps[k]?.ok) reasons.push(`${label}: ${g.steps[k]?.detail || 'offen'}`);
  for (const [k, label] of CHECKS) if (!g.checks[k]) reasons.push(`Checkliste: ${label}`);
  return { ready: reasons.length === 0, reasons, published_at: g.published_at };
}

/** Veröffentlichen: nur mit ausdrücklicher Bestätigung und erfüllter Checkliste. 'manual' = Paket wurde von Hand hochgeladen. */
async function publish(db, companyId, { via = 'manual', confirm, fetchImpl = fetch } = {}) {
  if (confirm !== true) throw bad('Bitte die Veröffentlichung ausdrücklich bestätigen');
  const rd = readiness(db, companyId); if (!rd.ready) throw bad('Noch nicht freigabereif: ' + rd.reasons.join(' | '));
  const g = state(db, companyId);
  if (g.published_at) return { already: true, published_at: g.published_at, via: g.published_via };
  const c = db.get('SELECT * FROM companies WHERE id=?', companyId);
  const draft = db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', companyId);
  const prod = toProduction(draft.html);
  const domain = c.domain && !/\.invalid$/.test(c.domain) ? c.domain : (parse(c.extra, {}).live_domain || null);
  let detail = 'Paket von Hand hochgeladen (bestätigt)';
  if (via === 'netlify') {
    const token = process.env.NETLIFY_TOKEN, site = process.env.NETLIFY_SITE_ID;
    if (!token || !site) throw bad('NETLIFY_TOKEN und NETLIFY_SITE_ID sind nicht gesetzt');
    const zip = design.zip(packageFiles(c, prod.html, domain));
    const res = await fetchImpl(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(site)}/deploys`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/zip' }, body: zip });
    if (!res.ok) throw bad(`Netlify-Fehler ${res.status}`);
    detail = 'Automatisch bei Netlify veröffentlicht';
  } else if (via !== 'manual') throw bad('Unbekannter Veröffentlichungsweg');
  db.tx(() => { db.run('UPDATE golive SET published_at=?, published_via=?, updated_at=? WHERE company_id=? AND published_at IS NULL', U.nowIso(), via, U.nowIso(), companyId); logEvent(db, companyId, 'golive', `Veröffentlicht (${detail})`); });
  return { already: false, published_at: state(db, companyId).published_at, via };
}

function productionZip(db, companyId) {
  const c = db.get('SELECT * FROM companies WHERE id=?', companyId); const d = db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', companyId);
  if (!c || !d) throw bad('Kein Entwurf vorhanden');
  const p = toProduction(d.html);
  if (p.blockers.length) throw bad('Es fehlen noch Angaben: ' + p.blockers.join(', '));
  const domain = c.domain && !/\.invalid$/.test(c.domain) ? c.domain : (parse(c.extra, {}).live_domain || null);
  return design.zip(packageFiles(c, p.html, domain));
}

const EXTRA_KEYS = { description: 'string', about: 'string', impressum_url: 'url', datenschutz_url: 'url', live_domain: 'domain', services: 'list', omit: 'omit' };
function setContent(db, companyId, patch) {
  const c = db.get('SELECT * FROM companies WHERE id=?', companyId); if (!c) throw bad('Firma nicht gefunden');
  const extra = parse(c.extra, {});
  for (const [k, v] of Object.entries(patch)) {
    const t = EXTRA_KEYS[k]; if (!t) continue;
    if (t === 'string') extra[k] = String(v || '').slice(0, 2000);
    else if (t === 'url') { if (v && !/^https:\/\/[^\s]+$/i.test(v)) throw bad('Adresse muss mit https:// beginnen'); extra[k] = v || undefined; }
    else if (t === 'domain') { if (v && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)) throw bad('Domain ungültig'); extra[k] = v ? String(v).toLowerCase() : undefined; }
    else if (t === 'list') extra[k] = (Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => String(x).trim()).filter(Boolean).slice(0, 12);
    else if (t === 'omit') extra[k] = (Array.isArray(v) ? v : []).filter((x) => ['about', 'references'].includes(x));
  }
  const core = {};
  if ('phone' in patch) { const ph = String(patch.phone || '').trim(); if (ph && !U.normPhone(ph)) throw bad('Telefonnummer ungültig'); core.phone = ph || null; core.phone_norm = U.normPhone(ph); }
  if ('email' in patch) { const em = String(patch.email || '').trim(); if (em && !U.normEmail(em)) throw bad('E-Mail-Adresse ungültig'); core.email = em || null; core.email_norm = U.normEmail(em); }
  if ('opening_hours' in patch) core.opening_hours = String(patch.opening_hours || '').trim().slice(0, 300) || null;
  for (const [k, v] of Object.entries(core)) db.run(`UPDATE companies SET ${k}=? WHERE id=?`, v, companyId);
  db.run('UPDATE companies SET extra=?, updated_at=? WHERE id=?', JSON.stringify(extra), U.nowIso(), companyId);
  logEvent(db, companyId, 'inhalt', `Inhalte ergänzt: ${Object.keys(patch).filter((k) => EXTRA_KEYS[k] || ['phone', 'email', 'opening_hours'].includes(k)).join(', ')}`);
  return extra;
}

module.exports = { dnsMail, recordApproval, runGoLive, setChecks, readiness, publish, productionZip, recommendHosting, setContent, state, toProduction, CHECKS, HOSTS };
