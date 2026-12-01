'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const U = require('./util');
const { getSettings, setSettings, logEvent, transition } = require('./db');
const { importRecord, resolveDuplicate, canContact, markContacted, blockCompany } = require('./dedupe');
const { Pipeline, enqueue, scanForWork, AGENTS, parse, getCompany } = require('./pipeline');
const sources = require('./sources');
const actions = require('./actions');
const golive = require('./golive');
const redaktion = require('./redaktion');
const inv = require('./invoice');
const design = require('./design');
const llm = require('./llm');
const { Maintainer } = require('./maintain');
const { seedDemo, OLD } = require('./demo');
const { INDUSTRY_LABELS } = require('./profiles');

const PUB = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const APP_CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self' https://www.google.com; base-uri 'none'; frame-ancestors 'self'";

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

function createApp(db, opts = {}) {
  const port = opts.port || 8787;
  const pipeline = new Pipeline(db, { localBase: `http://127.0.0.1:${port}`, fetchImpl: opts.fetchImpl });
  const maint = () => new Maintainer(db, opts.maintainerOpts);

  const send = (res, code, body, headers = {}) => {
    const isObj = body !== null && typeof body === 'object' && !Buffer.isBuffer(body);
    res.writeHead(code, { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', ...(isObj ? { 'content-type': 'application/json; charset=utf-8' } : {}), ...headers });
    res.end(isObj ? JSON.stringify(body) : body);
  };
  const readBody = (req, limit = 3_000_000) => new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new HttpError(413, 'Anfrage zu gross')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { const s = Buffer.concat(chunks).toString('utf8'); resolve(s ? JSON.parse(s) : {}); } catch { reject(new HttpError(400, 'Ungültiges JSON')); } });
  });

  function listCompanies(q) {
    const where = ['1=1']; const args = [];
    if (q.industry) { where.push('c.industry=?'); args.push(q.industry); }
    if (q.place) { where.push('c.place_norm LIKE ?'); args.push('%' + U.normPlace(q.place) + '%'); }
    if (q.priority) { where.push('c.priority_label=?'); args.push(q.priority); }
    if (q.status) { where.push('c.status=?'); args.push(q.status); }
    if (q.q) { where.push('(c.name LIKE ? OR c.domain LIKE ?)'); args.push('%' + q.q + '%', '%' + q.q + '%'); }
    return db.all(`SELECT c.id,c.name,c.place,c.zip,c.industry,c.status,c.priority,c.priority_label,c.website,c.website_status,c.contact_state,c.dup_review,c.is_demo,c.extra,
      (SELECT COUNT(*) FROM drafts d WHERE d.company_id=c.id) has_draft, (SELECT COUNT(*) FROM mails m WHERE m.company_id=c.id) has_mail, c.status_reason
      FROM companies c WHERE ${where.join(' AND ')} ORDER BY COALESCE(c.priority,-1) DESC, c.id DESC LIMIT 500`, ...args)
      .map((r) => ({ ...r, industry_label: INDUSTRY_LABELS[r.industry] || r.industry, demo_site: parse(r.extra, {}).demo_site || null, extra: undefined }));
  }

  function detail(id) {
    const c = getCompany(db, id);
    if (!c) throw new HttpError(404, 'Firma nicht gefunden');
    const s = getSettings(db);
    const audit = db.get('SELECT * FROM audits WHERE company_id=? ORDER BY id DESC LIMIT 1', id);
    const draft = db.get('SELECT id,content_hash,brief,missing,qa,engine,created_at FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', id);
    const mail = db.get('SELECT * FROM mails WHERE company_id=?', id);
    const orders = db.all('SELECT * FROM orders WHERE company_id=? ORDER BY id', id).map((o) => ({ ...o, positions: parse(o.positions, []), totals: inv.totals(parse(o.positions, []), o.vat_bp), invoice: db.get('SELECT id,number,total_rappen,issued_at FROM invoices WHERE order_id=?', o.id) || null }));
    const maps = sources.mapsLinks(c, s);
    const extra = parse(c.extra, {});
    return {
      company: { ...c, extra, industry_label: INDUSTRY_LABELS[c.industry] || c.industry, decision: parse(c.decision) },
      sources: db.all('SELECT source,source_id,license,attribution,fetched_at FROM company_sources WHERE company_id=?', id),
      audit: audit ? { ...audit, pages: parse(audit.pages, []), facts: parse(audit.facts), findings: parse(audit.findings, []), mobile: parse(audit.mobile) } : null,
      draft: draft ? { ...draft, brief: parse(draft.brief), missing: parse(draft.missing, []), qa: parse(draft.qa) } : null,
      mail: mail ? { ...mail, qa: parse(mail.qa) } : null,
      events: db.all('SELECT ts,kind,text FROM events WHERE company_id=? ORDER BY id DESC LIMIT 100', id),
      orders, guard: canContact(db, id), jobs: db.all('SELECT id,kind,agent,status,cause,error,attempts FROM jobs WHERE company_id=? ORDER BY id DESC LIMIT 20', id),
      maps: { search: maps.search, embed: maps.embed }, settings_vat: s.vat_bp, settings_days: s.payment_days,
    };
  }

  function summary() {
    const n = (st) => db.get('SELECT COUNT(*) n FROM companies WHERE status=?', st).n;
    return {
      neu: n('neu'), zu_pruefen: n('zu_pruefen'), entwurf_fertig: n('entwurf_fertig'), kontaktiert: n('kontaktiert'), auftrag: n('auftrag'), fakturiert: n('fakturiert'),
      gesperrt: n('gesperrt'), kein_bedarf: n('kein_bedarf'), abgelehnt: n('abgelehnt'),
      jobs_failed: db.get("SELECT COUNT(*) n FROM jobs WHERE status='failed'").n, jobs_queued: db.get("SELECT COUNT(*) n FROM jobs WHERE status IN ('queued','abgebrochen')").n,
      dups: db.get('SELECT COUNT(*) n FROM companies WHERE dup_review=1').n, running: pipeline.running, firmen_total: db.get('SELECT COUNT(*) n FROM companies').n,
    };
  }

  const jobsList = (status) => db.all(`SELECT j.*, c.name company_name FROM jobs j LEFT JOIN companies c ON c.id=j.company_id ${status ? 'WHERE j.status=?' : ''} ORDER BY j.id DESC LIMIT 200`, ...(status ? [status] : []))
    .map((j) => ({ ...j, engine: AGENTS[j.kind]?.engine, result: parse(j.result) }));

  // ----- Routen -----
  async function route(req, res, url) {
    const p = url.pathname; const m = req.method;
    let g;
    if (m === 'GET') {
      if (p === '/api/summary') return send(res, 200, summary());
      if (p === '/api/companies') return send(res, 200, listCompanies(Object.fromEntries(url.searchParams)));
      if ((g = p.match(/^\/api\/companies\/(\d+)$/))) return send(res, 200, detail(+g[1]));
      if (p === '/api/settings') return send(res, 200, { settings: getSettings(db), industries: INDUSTRY_LABELS, key_present: !!process.env.ANTHROPIC_API_KEY });
      if (p === '/api/jobs') return send(res, 200, jobsList(url.searchParams.get('status')));
      if (p === '/api/run/status') return send(res, 200, { running: pipeline.running, last: db.get('SELECT * FROM runs ORDER BY id DESC LIMIT 1') || null });
      if (p === '/api/dups') return send(res, 200, db.all('SELECT * FROM companies WHERE dup_review=1').map((c) => ({ neu: { id: c.id, name: c.name, place: c.place, street: c.street, phone: c.phone, email: c.email, website: c.website }, bestehend: (() => { const o = db.get('SELECT id,name,place,street,phone,email,website,status,contact_state FROM companies WHERE id=?', c.dup_of); return o || null; })(), grund: db.get("SELECT text FROM events WHERE company_id=? AND kind='dublette' ORDER BY id DESC LIMIT 1", c.id)?.text })));
      if (p === '/api/usage') return send(res, 200, llm.usageSummary(db));
      if (p === '/api/invoices') return send(res, 200, db.all('SELECT i.id,i.number,i.issued_at,i.due_at,i.total_rappen,c.name company FROM invoices i JOIN orders o ON o.id=i.order_id JOIN companies c ON c.id=o.company_id ORDER BY i.id DESC'));
      if (p === '/api/maintenance') return send(res, 200, { log: maint().list(), key_present: llm.hasKey() });
      if ((g = p.match(/^\/preview\/(\d+)$/))) {
        const d = db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', +g[1]);
        if (!d) return send(res, 404, 'Kein Entwurf vorhanden', { 'content-type': 'text/plain; charset=utf-8' });
        return send(res, 200, d.html, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'", 'x-frame-options': 'SAMEORIGIN' });
      }
      if ((g = p.match(/^\/export\/(\d+)\.(zip|html)$/))) {
        const c = getCompany(db, +g[1]); const d = db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', +g[1]);
        if (!c || !d) throw new HttpError(404, 'Kein Entwurf vorhanden');
        const base = U.slug(c.name);
        if (g[2] === 'html') return send(res, 200, d.html, { 'content-type': 'text/html; charset=utf-8', 'content-disposition': `attachment; filename="${base}.html"` });
        return send(res, 200, design.zip(design.exportFiles(c, d.html)), { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${base}-entwurf.zip"` });
      }
      if ((g = p.match(/^\/api\/companies\/(\d+)\/golive$/))) {
        const id = +g[1]; const c = getCompany(db, id); if (!c) throw new HttpError(404, 'Firma nicht gefunden');
        const st = golive.state(db, id); const draft = db.get('SELECT html FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', id);
        const blockers = draft ? golive.toProduction(draft.html).blockers : [];
        const req = st?.requirements || {}; const host = golive.recommendHosting(req);
        const domain = c.domain && !/\.invalid$/.test(c.domain) ? c.domain : parse(c.extra, {}).live_domain || null;
        return send(res, 200, { dns: golive.dnsMail(c, domain, host[0]), state: st, readiness: golive.readiness(db, id), blockers, hosting: host, checks_def: golive.CHECKS, approvals: db.all('SELECT id,filename,size,sha,uploaded_at,order_id FROM approvals WHERE company_id=? ORDER BY id DESC', id), domain, extra: parse(c.extra, {}), env_netlify: !!(process.env.NETLIFY_TOKEN && process.env.NETLIFY_SITE_ID), redaktion: (() => { const e = db.get('SELECT public_id,created_at,rotated_at FROM editors WHERE company_id=?', id); const base = String(getSettings(db).public_base_url || '').replace(/\/+$/, ''); return { exists: !!e, public_id: e?.public_id || null, feed_url: e && base ? `${base}/feed/${e.public_id}.json` : null, base_set: !!base, posts: db.get('SELECT COUNT(*) n FROM posts WHERE company_id=?', id).n, published: db.get('SELECT COUNT(*) n FROM posts WHERE company_id=? AND published=1', id).n }; })() });
      }
      if ((g = p.match(/^\/export\/(\d+)\/live\.zip$/))) {
        const c = getCompany(db, +g[1]); if (!c) throw new HttpError(404, 'Firma nicht gefunden');
        return send(res, 200, golive.productionZip(db, +g[1]), { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${U.slug(c.name)}-live.zip"` });
      }
      if ((g = p.match(/^\/approvals\/(\d+)$/))) {
        const a = db.get('SELECT * FROM approvals WHERE id=?', +g[1]); if (!a || !fs.existsSync(a.path)) throw new HttpError(404, 'Nicht gefunden');
        return send(res, 200, fs.readFileSync(a.path), { 'content-type': a.mime || 'application/octet-stream', 'content-disposition': `attachment; filename="${a.filename}"`, 'content-security-policy': "default-src 'none'" });
      }
      if ((g = p.match(/^\/invoice\/(\d+)$/))) {
        const i = db.get('SELECT * FROM invoices WHERE id=?', +g[1]); if (!i) throw new HttpError(404, 'Rechnung nicht gefunden');
        return send(res, 200, inv.invoiceHtml(i), { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'", 'x-frame-options': 'SAMEORIGIN' });
      }
      if ((g = p.match(/^\/demo-sites\/(roessli|schreinerei)\/(karte\.pdf)?$/))) {
        if (g[2]) return send(res, 200, '%PDF-1.1 fiktive Speisekarte (Demo)', { 'content-type': 'application/pdf' });
        return send(res, 200, OLD[g[1]], { 'content-type': 'text/html; charset=utf-8' });
      }
      return serveStatic(res, p);
    }
    if (m !== 'POST') throw new HttpError(405, 'Methode nicht erlaubt');
    if (!/application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Nur JSON erlaubt');
    const b = await readBody(req, /\/approval$/.test(p) ? 15_000_000 : 3_000_000);

    if (p === '/api/settings') {
      const prev = getSettings(db); const out = setSettings(db, b); let warning = null;
      if (b.place && b.place !== prev.place && b.lat == null) {
        try { const g2 = await sources.geocode(b.place, opts.fetchImpl); setSettings(db, { lat: g2.lat, lon: g2.lon }); } catch (e) { warning = `Ort «${b.place}» konnte nicht automatisch lokalisiert werden (${e.message}). Koordinaten bitte von Hand eintragen.`; }
      }
      return send(res, 200, { settings: getSettings(db), warning });
    }
    if (p === '/api/import/csv') {
      if (!b.text) throw new HttpError(400, 'CSV-Text fehlt');
      const s = getSettings(db);
      const created = db.get("SELECT COUNT(*) n FROM events WHERE kind='import' AND substr(ts,1,10)=?", U.today()).n;
      const sum = sources.importCsv(db, b.text, String(b.filename || 'upload.csv').slice(0, 80), { limit: b.ignore_limit ? Infinity : Math.max(0, s.daily_limit - created) });
      const queued = scanForWork(db);
      return send(res, 200, { ...sum, aufgaben_angelegt: queued });
    }
    if (p === '/api/import/osm') {
      const s = getSettings(db);
      const h = U.sha([U.today(), s.place, s.radius_km, s.industries.join(',')].join('|'));
      const { job, created } = enqueue(db, 'import_osm', 0, b.force ? h + ':' + Date.now() : h, { priority: 1000 });
      return send(res, 200, { job_id: job.id, neu_angelegt: created, status: job.status });
    }
    if (p === '/api/scan') return send(res, 200, { aufgaben_angelegt: scanForWork(db, { force: !!b.force }) });
    if (p === '/api/run') {
      if (pipeline.running) return send(res, 409, { error: 'Es läuft bereits ein Durchlauf' });
      pipeline.runPending({ concurrency: b.concurrency }).catch((e) => console.error('Durchlauf-Fehler', e));
      return send(res, 202, { gestartet: true });
    }
    if (p === '/api/run/cancel') return send(res, 200, { abgebrochen: pipeline.cancel() });
    if (p === '/api/run/resume') return send(res, 200, { fortgesetzt: pipeline.resume() });
    if ((g = p.match(/^\/api\/jobs\/(\d+)\/retry$/))) {
      try { pipeline.retry(+g[1]); } catch (e) { throw new HttpError(400, e.message); }
      if (b.run && !pipeline.running) pipeline.runPending().catch(() => {});
      return send(res, 200, { ok: true });
    }
    if ((g = p.match(/^\/api\/dups\/(\d+)\/resolve$/))) return send(res, 200, resolveDuplicate(db, +g[1], b.verdict === 'same' ? 'same' : 'different'));
    if (p === '/api/demo/seed') { const r = seedDemo(db); scanForWork(db); return send(res, 200, r); }

    if ((g = p.match(/^\/api\/companies\/(\d+)\/(\w[\w-]*)$/))) {
      const id = +g[1]; const act = g[2];
      if (!getCompany(db, id)) throw new HttpError(404, 'Firma nicht gefunden');
      switch (act) {
        case 'mail': return send(res, 200, actions.saveMail(db, id, b));
        case 'contacted': { markContacted(db, id, b.note); return send(res, 200, { ok: true }); }
        case 'block': { blockCompany(db, id, b.reason); return send(res, 200, { ok: true }); }
        case 'website': return send(res, 200, { ...actions.setWebsite(db, id, b.website), aufgaben: scanForWork(db) });
        case 'probe': return send(res, 200, await actions.probeNoWebsite(db, id, opts.probeOpts));
        case 'no-website': { actions.confirmNoWebsite(db, id, { mapsChecked: !!b.maps_checked }); scanForWork(db); return send(res, 200, { ok: true }); }
        case 'status': { transition(db, id, String(b.status), b.reason || 'manuell'); return send(res, 200, { ok: true }); }
        case 'rerun': {
          const c = getCompany(db, id);
          if (c.contact_state !== 'offen' || ['kontaktiert', 'auftrag', 'fakturiert', 'gesperrt', 'abgelehnt'].includes(c.status)) throw new HttpError(409, 'Firma ist gesperrt oder bereits kontaktiert – keine weitere Verarbeitung');
          const { auditHash } = require('./pipeline');
          enqueue(db, 'audit', id, auditHash(c), { force: true, priority: 2000 });
          if (b.run !== false && !pipeline.running) pipeline.runPending().catch(() => {});
          return send(res, 200, { ok: true });
        }
        case 'approval': {
          const a = golive.recordApproval(db, id, b);
          const out = golive.runGoLive(db, id, { order: b.order, requirements: b.requirements });
          return send(res, a.created ? 201 : 200, { approval_id: a.approval.id, created: a.created, steps: out.steps, blockers: out.blockers });
        }
        case 'redaktion': {
          const base = String(getSettings(db).public_base_url || '').replace(/\/+$/, '');
          if (!/^https:\/\/[^\s/]+$/i.test(base)) throw new HttpError(400, 'Bitte zuerst unter «Einstellungen» die öffentliche Adresse der Redaktion eintragen (https://…, ohne Pfad).');
          const e = redaktion.createEditor(db, id); const feed_url = `${base}/feed/${e.public_id}.json`;
          const c0 = getCompany(db, id); const ex = { ...parse(c0.extra, {}), feed_url }; db.run('UPDATE companies SET extra=? WHERE id=?', JSON.stringify(ex), id);
          const { auditHash, designHash } = require('./pipeline'); const au = db.get('SELECT input_hash FROM audits WHERE company_id=? ORDER BY id DESC LIMIT 1', id);
          if (au) { enqueue(db, 'design', id, designHash(getCompany(db, id), au), { priority: 3000 }); if (!pipeline.running) pipeline.runPending().catch(() => {}); }
          return send(res, 200, { link: `${base}/redaktion/${e.token}`, feed_url, rotated: e.rotated });
        }
        case 'golive-run': return send(res, 200, golive.runGoLive(db, id, { requirements: b.requirements }));
        case 'golive-checks': return send(res, 200, { checks: golive.setChecks(db, id, b.checks || {}) });
        case 'golive-publish': return send(res, 200, await golive.publish(db, id, { via: b.via || 'manual', confirm: b.confirm === true, fetchImpl: opts.fetchImpl }));
        case 'golive-content': {
          golive.setContent(db, id, b);
          const { auditHash } = require('./pipeline'); const { designHash } = require('./pipeline');
          const c2 = getCompany(db, id); const au = db.get('SELECT input_hash FROM audits WHERE company_id=? ORDER BY id DESC LIMIT 1', id);
          if (au) enqueue(db, 'design', id, designHash(c2, au), { priority: 3000 });
          if (!pipeline.running) await pipeline.runPending();
          return send(res, 200, { ok: true });
        }
        case 'orders': {
          const r = inv.createOrder(db, { ...b, company_id: id });
          return send(res, r.created ? 201 : 200, { order_id: r.order.id, created: r.created });
        }
        default: throw new HttpError(404, 'Unbekannte Aktion');
      }
    }
    if ((g = p.match(/^\/api\/orders\/(\d+)\/invoice$/))) { const r = inv.issueInvoice(db, +g[1]); return send(res, r.created ? 201 : 200, { invoice_id: r.invoice.id, number: r.invoice.number, created: r.created }); }
    if (p === '/api/maintenance/apply') {
      const r = maint().apply({ title: b.title, reason: b.reason, edits: b.edits, autoMerge: b.auto_merge ?? getSettings(db).auto_merge_maintenance });
      return send(res, 200, r);
    }
    if (p === '/api/maintenance/improve') return send(res, 200, await maint().improve(String(b.goal || ''), { autoMerge: b.auto_merge ?? getSettings(db).auto_merge_maintenance }));
    if ((g = p.match(/^\/api\/maintenance\/(\d+)\/merge$/))) return send(res, 200, maint().merge(+g[1]));
    throw new HttpError(404, 'Nicht gefunden');
  }

  function serveStatic(res, p) {
    const rel = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
    const f = path.normalize(path.join(PUB, rel));
    if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) throw new HttpError(404, 'Nicht gefunden');
    return send(res, 200, fs.readFileSync(f), { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'content-security-policy': APP_CSP });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const host = (req.headers.host || '').replace(/:\d+$/, '');
      if (!['localhost', '127.0.0.1', '[::1]'].includes(host) && !process.env.AGENCY_ALLOW_HOST) throw new HttpError(403, 'Host nicht erlaubt');
      const origin = req.headers.origin;
      if (origin && req.method !== 'GET' && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Fremde Herkunft nicht erlaubt');
      const u = new URL(req.url, 'http://x');
      if (await redaktion.handle(db, req, res, u)) return;
      await route(req, res, u);
    } catch (e) {
      const code = e.code && Number.isInteger(e.code) ? e.code : (/UNIQUE|CHECK|nicht erlaubt|ungültig|fehlt|gesperrt|Gesperrt|Bereits|bereits|nicht möglich|Zuerst|Bitte|unvollständig|Mindestens|Position|Dublett|Sperre|Kontakt erst|Statuswechsel|Nur |zu lang|Leistungsdatum|MWST|order_key|Test/.test(e.message) ? 400 : 500);
      if (code === 500) console.error(e);
      send(res, code, { error: e.message });
    }
  });
  return { server, pipeline, db, summary, listen: (p = port) => new Promise((r) => server.listen(p, '127.0.0.1', () => r(server.address().port))), close: () => new Promise((r) => server.close(r)) };
}

module.exports = { createApp };
