'use strict';
// Aufgaben-Warteschlange und Agenten. Jede Aufgabe ist einzeln wiederholbar, atomar (Schreiben erst am Ende)
// und über (Art, Firma, Eingabe-Hash) in der Datenbank eindeutig – unveränderte Firmen werden nicht erneut verarbeitet.
const U = require('./util');
const { getSettings, logEvent, transition } = require('./db');
const { auditCompany } = require('./audit');
const { decide } = require('./decision');
const design = require('./design');
const { checkSite, checkMail } = require('./qa');
const { buildMail } = require('./mail');
const llm = require('./llm');
const sources = require('./sources');

const AGENTS = {
  import_osm: { name: 'Recherche', engine: 'Code (OpenStreetMap)' },
  audit: { name: 'Website-Audit', engine: 'Code' },
  design: { name: 'Design', engine: 'Code; starkes Claude-Modell nur für Top-Kandidaten' },
  mail: { name: 'Mailentwurf', engine: 'günstiges Claude-Modell, sonst Vorlage' },
};
const CATEGORY_AGENTS = { matching: 'Firmenabgleich (Code)', accounting: 'Buchhaltung (Code)', qa: 'Qualitätsprüfung (Code)' };

const parse = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const getCompany = (db, id) => db.get('SELECT * FROM companies WHERE id=?', id);

const auditHash = (c) => U.sha([c.name, c.place, c.street, c.website, c.industry, c.website_status].join('|'));
const designHash = (c, audit) => U.sha([audit?.input_hash, c.name, c.phone, c.email, c.street, c.zip, c.place, c.opening_hours, c.extra, c.industry, c.website_status].join('|'));
const mailHash = (c, draftHash, s) => U.sha([draftHash, s.sender_name, s.sender_company, s.sender_phone, s.sender_email, c.email].join('|'));
const isLocked = (c) => c.contact_state !== 'offen' || ['kontaktiert', 'auftrag', 'fakturiert', 'gesperrt', 'abgelehnt'].includes(c.status);

function enqueue(db, kind, companyId, hash, { payload = null, priority = 0, force = false } = {}) {
  const h = force ? hash + ':' + Date.now() : hash;
  return db.tx(() => {
    const r = db.run('INSERT OR IGNORE INTO jobs(kind,agent,company_id,input_hash,payload,priority,created_at) VALUES(?,?,?,?,?,?,?)',
      kind, AGENTS[kind].name, companyId, h, payload ? JSON.stringify(payload) : null, priority, U.nowIso());
    const job = db.get('SELECT * FROM jobs WHERE kind=? AND company_id=? AND input_hash=?', kind, companyId, h);
    if (job.priority !== priority && job.status === 'queued') db.run('UPDATE jobs SET priority=? WHERE id=?', priority, job.id);
    return { job, created: r.changes > 0 };
  });
}

/** Legt für alle Firmen, die noch nicht mit dem aktuellen Stand geprüft wurden, Audit-Aufgaben an. */
function scanForWork(db, { force = false } = {}) {
  let n = 0;
  for (const c of db.all("SELECT * FROM companies WHERE dup_review=0 AND status IN ('neu','zu_pruefen','kein_bedarf','entwurf_fertig')")) {
    if (isLocked(c)) continue;
    const { created } = enqueue(db, 'audit', c.id, auditHash(c), { priority: c.priority ?? 50, force });
    if (created) n++;
  }
  return n;
}

// ---------------- Handler ----------------
const H = {};

H.audit = async (job, ctx) => {
  const c = getCompany(ctx.db, job.company_id);
  if (!c) return { skipped: 'Firma nicht mehr vorhanden' };
  if (isLocked(c)) return { skipped: 'Firma ist gesperrt/kontaktiert – keine weitere Akquise' };
  const s = getSettings(ctx.db);
  const extra = parse(c.extra, {});
  const demoLocal = !!(c.is_demo && extra.demo_site);
  let audit = null;
  if (c.website_status === 'vorhanden' && c.website) {
    const target = demoLocal ? ctx.localBase + extra.demo_site : c.website;
    audit = await auditCompany({ ...c, website: target }, { signal: ctx.signal, allowLocal: demoLocal, browser: s.browser_audit ? ctx.browser : null });
  } else audit = { outcome: 'keine_website', findings: [], ok: [], pages: [], facts: null };
  if (ctx.signal?.aborted) throw Object.assign(new Error('abgebrochen'), { aborted: true });
  const decision = decide({ ...c, extra }, audit, s);
  return ctx.db.tx(() => {
    ctx.db.run(`INSERT OR REPLACE INTO audits(company_id,input_hash,url,http_status,load_ms,pages,facts,findings,mobile,error,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      c.id, job.input_hash, audit.finalUrl || c.website, audit.httpStatus ?? null, audit.loadMs ?? null, JSON.stringify(audit.pages), JSON.stringify({ ...audit.facts, outcome: audit.outcome, ok: audit.ok }), JSON.stringify(audit.findings), JSON.stringify(audit.mobile ?? null), audit.error ?? null, U.nowIso());
    ctx.db.run('UPDATE companies SET priority=?, priority_label=?, decision=?, updated_at=? WHERE id=?', decision.priority, decision.label, JSON.stringify(decision), U.nowIso(), c.id);
    const cur = getCompany(ctx.db, c.id).status;
    logEvent(ctx.db, c.id, 'audit', `Website-Audit: ${decision.verdict === 'entwurf' ? 'Entwurf lohnt sich' : decision.verdict === 'kein_bedarf' ? 'kein Entwurf nötig' : 'manuelle Prüfung nötig'} – ${decision.reasons[0]}`);
    if (decision.verdict === 'entwurf') {
      if (cur === 'zu_pruefen' || cur === 'kein_bedarf') transition(ctx.db, c.id, 'neu', 'Neu bewertet');
      enqueue(ctx.db, 'design', c.id, designHash({ ...c }, { input_hash: job.input_hash }), { priority: decision.priority });
    } else if (decision.verdict === 'kein_bedarf') { if (cur !== 'kein_bedarf') transition(ctx.db, c.id, 'kein_bedarf', decision.reasons[0]); }
    else if (cur !== 'zu_pruefen') transition(ctx.db, c.id, 'zu_pruefen', decision.reasons[0]);
    return { verdict: decision.verdict, priority: decision.priority };
  });
};

H.design = async (job, ctx) => {
  const db = ctx.db;
  const c = getCompany(db, job.company_id);
  const customer = c && c.status !== 'gesperrt' && c.contact_state !== 'nicht_kontaktieren' && !!db.get('SELECT 1 x FROM approvals WHERE company_id=?', c.id);   // Kunde mit Freigabe: Entwurf darf überarbeitet werden
  if (!c || (isLocked(c) && !customer)) return { skipped: 'Firma gesperrt/kontaktiert oder nicht mehr vorhanden' };
  const decision = parse(c.decision);
  if (!decision?.worthDraft) return { skipped: 'Entwurf lohnt sich laut Entscheidung nicht' };
  const audit = db.get('SELECT * FROM audits WHERE company_id=? ORDER BY id DESC LIMIT 1', c.id);
  const posts = require('./redaktion').publishedFor(db, c.id);
  const facts = { extra: parse(c.extra, {}), services: parse(audit?.facts, {})?.serviceItems || [], posts };
  const company = { ...c, extra: facts.extra, posts };
  let brief = design.codeBrief(company); let engine = 'Code';
  const r = await llm.ask(db, {
    task: 'design', tier: 'strong', companyId: c.id, maxTokens: 400,
    system: 'Du bist Art Director für Websites lokaler Schweizer Betriebe. Wähle ein Design-Konzept ausschliesslich aus den erlaubten Werten. Antworte nur als JSON.',
    user: `Betrieb: ${c.name}, ${c.place}. Branche: ${decision.industry}. Hauptaktion des Kunden: ${(require('./profiles').profileOf(c.industry)).cta}.\nWichtigste Befunde: ${(decision.findings || []).filter((f) => f.relevant).map((f) => f.label).join('; ')}\nErlaubte Werte: ${JSON.stringify(design.ENUMS)}\nAntwort: {"palette":"..","font":"..","hero":"..","radius":".."}`,
  });
  if (r) { const j = llm.extractJson(r.text); if (j) { brief = design.validateBrief(j, brief); engine = `Claude (${r.model})`; } }
  if (ctx.signal?.aborted) throw Object.assign(new Error('abgebrochen'), { aborted: true });
  const out = design.render(company, facts, brief);
  const qa = checkSite(out.html, company, brief);
  if (!qa.ok) throw Object.assign(new Error('Qualitätsprüfung Entwurf: ' + qa.errors.join('; ')), { cause_human: `Der Entwurf wurde von der Qualitätsprüfung abgelehnt: ${qa.errors.join('; ')}. Es wurde nichts gespeichert.` });
  const chash = U.sha(out.html);
  db.tx(() => {
    db.run('INSERT OR IGNORE INTO drafts(company_id,content_hash,brief,html,missing,qa,engine,created_at) VALUES(?,?,?,?,?,?,?,?)', c.id, chash, JSON.stringify(brief), out.html, JSON.stringify(out.missing), JSON.stringify(qa), engine, U.nowIso());
    logEvent(db, c.id, 'entwurf', `Entwurf erstellt (${engine}; Layout ${c.industry}/${brief.hero}; ${out.missing.length} fehlende Angaben markiert)`);
    enqueue(db, 'mail', c.id, mailHash(c, chash, getSettings(db)), { priority: decision.priority });
  });
  return { draft: chash, missing: out.missing.length, engine };
};

H.mail = async (job, ctx) => {
  const db = ctx.db;
  const c = getCompany(db, job.company_id);
  if (!c || isLocked(c)) return { skipped: 'Firma gesperrt/kontaktiert oder nicht mehr vorhanden' };
  const decision = parse(c.decision); const s = getSettings(db);
  const draft = db.get('SELECT * FROM drafts WHERE company_id=? ORDER BY id DESC LIMIT 1', c.id);
  if (!draft) throw Object.assign(new Error('Kein Entwurf vorhanden'), { cause_human: 'Für die Mail fehlt der Entwurf. Zuerst «Entwurf neu erstellen» ausführen.' });
  const company = { ...c, extra: parse(c.extra, {}) };
  const { templateMail, pickPoint } = require('./mail');
  let m = await buildMail(db, company, decision, s);
  if (!m) throw Object.assign(new Error('Kein überprüfter Punkt'), { cause_human: 'Es gibt keinen belegten (beobachteten) Befund, auf den sich eine Mail stützen könnte.' });
  let qa = checkMail(m, company, m.point, s);
  if (!qa.ok && m.engine.startsWith('Claude')) {       // Modelltext verworfen → Vorlage
    const t = templateMail(company, decision, s); m = { ...t, to: c.email || null }; qa = checkMail(m, company, m.point, s);
  }
  if (ctx.signal?.aborted) throw Object.assign(new Error('abgebrochen'), { aborted: true });
  const siteQa = parse(draft.qa, { ok: true });
  return db.tx(() => {
    const ex = db.get('SELECT * FROM mails WHERE company_id=?', c.id);
    if (ex?.edited) logEvent(db, c.id, 'mail', 'Neuer Mailentwurf wäre verfügbar – Ihre bearbeitete Fassung bleibt unverändert');
    else {
      db.run(`INSERT INTO mails(company_id,to_addr,subject,body,edited,engine,qa,source_hash,updated_at) VALUES(?,?,?,?,0,?,?,?,?)
        ON CONFLICT(company_id) DO UPDATE SET to_addr=excluded.to_addr,subject=excluded.subject,body=excluded.body,engine=excluded.engine,qa=excluded.qa,source_hash=excluded.source_hash,updated_at=excluded.updated_at WHERE mails.edited=0`,
      c.id, m.to, m.subject, m.body, m.engine, JSON.stringify(qa), draft.content_hash, U.nowIso());
      logEvent(db, c.id, 'mail', `Mailentwurf erstellt (${m.engine})`);
    }
    const cur = getCompany(db, c.id).status;
    if (qa.ok && siteQa.ok) { if (cur !== 'entwurf_fertig') transition(db, c.id, 'entwurf_fertig', 'Entwurf und Mail geprüft'); }
    else if (cur !== 'zu_pruefen') transition(db, c.id, 'zu_pruefen', 'Mail-Prüfung: ' + qa.errors.join('; '));
    return { qa_ok: qa.ok, engine: m.engine };
  });
};

H.import_osm = async (job, ctx) => {
  const db = ctx.db; const s = getSettings(db);
  const el = await sources.fetchOverpass(s, { signal: ctx.signal, fetchImpl: ctx.fetchImpl });
  const created = db.get("SELECT COUNT(*) n FROM events WHERE kind='import' AND substr(ts,1,10)=? AND company_id IN (SELECT id FROM companies WHERE is_demo=0)", U.today()).n;
  const left = Math.max(0, s.daily_limit - created);
  const sum = sources.importOsmElements(db, el, { limit: left });
  scanForWork(db);
  return { ...sum, tageslimit_rest: Math.max(0, left - sum.neu) };
};

// ---------------- Runner ----------------
function humanCause(e) {
  if (e.cause_human) return e.cause_human;
  if (e.userMessage) return e.userMessage;
  return `Unerwarteter Fehler: ${String(e.message).slice(0, 300)}. «Erneut ausführen» versuchen; bleibt der Fehler, im Tab «Wartung» einen Optimierungsauftrag erteilen.`;
}

class Pipeline {
  constructor(db, opts = {}) {
    this.db = db; this.localBase = opts.localBase || 'http://127.0.0.1:8787'; this.fetchImpl = opts.fetchImpl; this.current = null;
    this.browser = null;
    try { const b = require('./browser'); if (b.available()) this.browser = b.mobileProbe; } catch {}
  }
  recoverStale(maxAgeMs = 15 * 60 * 1000) {
    const cutoff = new Date(Date.now() - maxAgeMs).toISOString();
    const r = this.db.run("UPDATE jobs SET status='queued', started_at=NULL WHERE status='running' AND started_at < ?", cutoff);
    return r.changes;
  }
  get running() { return !!this.current; }
  cancel() {
    if (!this.current) return false;
    this.db.run('UPDATE runs SET cancel_requested=1 WHERE id=?', this.current.runId);
    this.current.controller.abort();
    return true;
  }
  resume() { return this.db.run("UPDATE jobs SET status='queued', error=NULL, cause=NULL WHERE status='abgebrochen'").changes; }
  retry(id) {
    const j = this.db.get('SELECT * FROM jobs WHERE id=?', id);
    if (!j) throw new Error('Aufgabe nicht gefunden');
    if (!['failed', 'abgebrochen'].includes(j.status)) throw new Error('Nur fehlgeschlagene oder abgebrochene Aufgaben können wiederholt werden');
    this.db.run("UPDATE jobs SET status='queued', error=NULL, cause=NULL, finished_at=NULL WHERE id=?", id);
    return true;
  }

  async runPending({ concurrency, maxJobs = Infinity } = {}) {
    if (this.current) throw new Error('Es läuft bereits ein Durchlauf');
    const db = this.db; const s = getSettings(db);
    const conc = Math.max(1, Math.min(8, concurrency ?? s.concurrency));
    this.recoverStale();
    const controller = new AbortController();
    const runId = Number(db.run("INSERT INTO runs(started_at,status) VALUES(?, 'laufend')", U.nowIso()).lastInsertRowid);
    this.current = { runId, controller };
    const stats = { done: 0, failed: 0, abgebrochen: 0, skipped: 0 };
    const active = new Set(); let started = 0; let cancelled = false;
    const ctx = { db, signal: controller.signal, localBase: this.localBase, browser: this.browser, fetchImpl: this.fetchImpl };
    const claim = () => {
      const row = db.get("SELECT id FROM jobs WHERE status='queued' ORDER BY priority DESC, id ASC LIMIT 1");
      if (!row) return null;
      const r = db.run("UPDATE jobs SET status='running', started_at=?, attempts=attempts+1, run_id=? WHERE id=? AND status='queued'", U.nowIso(), runId, row.id);
      return r.changes ? db.get('SELECT * FROM jobs WHERE id=?', row.id) : claim();
    };
    const exec = async (job) => {
      try {
        const res = await H[job.kind](job, ctx);
        db.run("UPDATE jobs SET status='done', result=?, finished_at=?, error=NULL, cause=NULL WHERE id=?", JSON.stringify(res ?? null), U.nowIso(), job.id);
        res?.skipped ? stats.skipped++ : stats.done++;
      } catch (e) {
        if (e.aborted || controller.signal.aborted) { db.run("UPDATE jobs SET status='abgebrochen', finished_at=?, cause='Durchlauf abgebrochen – kann fortgesetzt werden' WHERE id=?", U.nowIso(), job.id); stats.abgebrochen++; }
        else { db.run("UPDATE jobs SET status='failed', error=?, cause=?, finished_at=? WHERE id=?", String(e.message).slice(0, 500), humanCause(e), U.nowIso(), job.id); stats.failed++; }
      }
    };
    try {
      for (;;) {
        const flag = db.get('SELECT cancel_requested c FROM runs WHERE id=?', runId).c;
        if (flag || controller.signal.aborted) { cancelled = true; controller.abort(); break; }
        if (active.size >= conc || started >= maxJobs) { if (!active.size) break; await Promise.race(active); continue; }
        const job = claim();
        if (!job) { if (!active.size) break; await Promise.race(active); continue; }
        started++;
        const p = exec(job).finally(() => active.delete(p)); active.add(p);
      }
      await Promise.all(active);
    } finally {
      if (cancelled) db.run("UPDATE jobs SET status='abgebrochen', cause='Durchlauf abgebrochen – kann fortgesetzt werden' WHERE status='queued'");
      db.run('UPDATE runs SET status=?, finished_at=?, note=? WHERE id=?', cancelled ? 'abgebrochen' : 'fertig', U.nowIso(), JSON.stringify(stats), runId);
      this.current = null;
    }
    return { runId, cancelled, ...stats };
  }
}

module.exports = { Pipeline, enqueue, scanForWork, auditHash, designHash, AGENTS, CATEGORY_AGENTS, getCompany, parse, isLocked };
