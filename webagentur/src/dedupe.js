'use strict';
// Firmenabgleich: reiner Code, kein Modell. Entscheidet zwischen
// "gleiche Firma", "Filiale", "Widerspruch (Prüfung nötig)" und "neu".
const U = require('./util');
const { logEvent, transition } = require('./db');

function prepare(rec) {
  const w = U.parseWebsite(rec.website);
  const c = {
    name: String(rec.name || '').trim(),
    place: (rec.place || '').trim() || null, zip: (rec.zip || '').trim() || null, street: (rec.street || '').trim() || null,
    lat: rec.lat ?? null, lon: rec.lon ?? null,
    phone: (rec.phone || '').trim() || null, email: (rec.email || '').trim() || null,
    website: w.url, domain: w.domain, social_url: w.social || rec.social_url || null,
    industry: rec.industry || 'dienstleistung', opening_hours: rec.opening_hours || null,
    extra: rec.extra || {}, is_demo: rec.is_demo ? 1 : 0,
  };
  c.core_name = U.coreName(c.name);
  c.place_norm = U.normPlace(c.place || '');
  c.street_norm = U.normStreet(c.street || '');
  c.phone_norm = U.normPhone(c.phone);
  c.email_norm = U.normEmail(c.email);
  c.fingerprint = [c.core_name, c.zip || c.place_norm, c.street_norm].join('|');
  return c;
}

function compare(a, b) {
  const nameSim = U.similarity(a.core_name, b.core_name);
  const samePlace = (a.zip && b.zip && a.zip === b.zip) || (a.place_norm && a.place_norm === b.place_norm);
  const streetKnown = !!(a.street_norm && b.street_norm);
  const streetSim = streetKnown ? U.similarity(a.street_norm, b.street_norm) : null;
  const ta = U.nameTypes(a.name), tb = U.nameTypes(b.name);
  const typeClash = ta.size > 0 && tb.size > 0 && ![...ta].some((x) => tb.has(x));
  return {
    nameSim, samePlace: !!samePlace, streetKnown, streetSim, typeClash,
    domain: !!(a.domain && a.domain === b.domain), email: !!(a.email_norm && a.email_norm === b.email_norm), phone: !!(a.phone_norm && a.phone_norm === b.phone_norm),
  };
}

// Urteil über genau ein Kandidatenpaar
function judge(cand, ex) {
  const s = compare(cand, ex);
  const strong = s.domain || s.email || s.phone;
  const why = [];
  if (s.domain) why.push('gleiche Domain'); if (s.email) why.push('gleiche E-Mail'); if (s.phone) why.push('gleiche Telefonnummer');
  if (s.nameSim >= 0.99) why.push('gleicher Name'); else if (s.nameSim >= 0.8) why.push(`ähnlicher Name (${Math.round(s.nameSim * 100)} %)`);
  if (s.samePlace) why.push('gleicher Ort');
  const differentStreet = s.streetKnown && s.streetSim < 0.75;
  let verdict = null;
  const digitsDiffer = cand.core_name !== ex.core_name && (cand.core_name.replace(/\D/g, '') !== ex.core_name.replace(/\D/g, ''));
  if (digitsDiffer && s.nameSim >= 0.8 && s.nameSim < 0.99 && !strong) return { verdict: 'conflict', why: [...why, 'Namen unterscheiden sich nur in einer Zahl'], score: s.nameSim };
  if (strong && s.nameSim < 0.5) verdict = 'conflict';             // gleiche Kennung, ganz anderer Name
  else if (s.typeClash && s.nameSim >= 0.8 && s.samePlace) verdict = 'conflict';  // «Restaurant Sonne» vs. «Hotel Sonne»
  else if (s.nameSim >= 0.9 && s.samePlace && !differentStreet) verdict = 'same';
  else if (s.nameSim >= 0.8 && s.samePlace && strong && !differentStreet) verdict = 'same';
  else if (s.nameSim >= 0.9 && s.samePlace && differentStreet) verdict = 'branch';
  else if (strong && s.nameSim >= 0.8 && !s.samePlace) verdict = 'branch';   // gleiche Domain/Nummer, anderer Ort = Filiale
  else if (s.nameSim >= 0.8 && s.samePlace) verdict = 'conflict';            // Schreibvariante unsicher
  else if (strong && s.nameSim >= 0.5) verdict = 'conflict';
  if (verdict === 'branch' && s.streetKnown && differentStreet) why.push('andere Strasse');
  return verdict ? { verdict, why, score: s.nameSim } : null;
}

function findMatches(db, cand) {
  const rows = db.all('SELECT * FROM companies');
  const res = [];
  for (const ex of rows) {
    const j = judge(cand, ex);
    if (!j) continue;
    res.push({ company: ex, ...j });
  }
  const rank = { same: 0, conflict: 1, branch: 2 };
  res.sort((a, b) => rank[a.verdict] - rank[b.verdict] || b.score - a.score);
  return res;
}

const MERGE_FIELDS = ['place', 'zip', 'street', 'lat', 'lon', 'phone', 'email', 'website', 'opening_hours'];

function mergeInto(db, existing, cand, srcInfo) {
  const sets = []; const vals = []; const filled = [];
  for (const f of MERGE_FIELDS) {
    if ((existing[f] == null || existing[f] === '') && cand[f] != null && cand[f] !== '') { sets.push(`${f}=?`); vals.push(cand[f]); filled.push(f); }
  }
  if (filled.includes('website')) {
    sets.push('domain=?', 'social_url=COALESCE(social_url,?)', "website_status='vorhanden'"); vals.push(cand.domain, cand.social_url);
  }
  for (const f of ['phone', 'email', 'street']) if (filled.includes(f)) { sets.push(`${f}_norm=?`); vals.push(cand[`${f}_norm`]); }
  const extra = { ...JSON.parse(existing.extra || '{}'), ...cand.extra };
  sets.push('extra=?', 'updated_at=?'); vals.push(JSON.stringify(extra), U.nowIso());
  db.run(`UPDATE companies SET ${sets.join(', ')} WHERE id=?`, ...vals, existing.id);
  return filled;
}

function insertCompany(db, c, extra = {}) {
  const now = U.nowIso();
  const groupKey = extra.group_key ?? c.domain ?? null;
  const r = db.run(`INSERT INTO companies(name,core_name,place,place_norm,zip,street,street_norm,lat,lon,phone,phone_norm,email,email_norm,website,domain,social_url,website_status,industry,opening_hours,extra,is_demo,status,dup_review,dup_of,group_key,fingerprint,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'neu',?,?,?,?,?,?)`,
  c.name, c.core_name, c.place, c.place_norm, c.zip, c.street, c.street_norm, c.lat, c.lon, c.phone, c.phone_norm, c.email, c.email_norm,
  c.website, c.domain, c.social_url, c.website ? 'vorhanden' : 'unbekannt', c.industry, c.opening_hours, JSON.stringify(c.extra), c.is_demo,
  extra.dup_review ? 1 : 0, extra.dup_of ?? null, groupKey, extra.fingerprint === undefined ? c.fingerprint : extra.fingerprint, now, now);
  return Number(r.lastInsertRowid);
}

/**
 * Importiert genau einen Datensatz. Alles in EINER Transaktion (BEGIN IMMEDIATE),
 * zusätzlich sichern UNIQUE(source,source_id) und UNIQUE(fingerprint) in der Datenbank ab.
 */
function importRecord(db, rec, src) {
  const cand = prepare(rec);
  if (!cand.name) return { action: 'uebersprungen', reasons: ['Name fehlt'] };
  return db.tx(() => {
    const now = U.nowIso();
    const byId = db.get('SELECT company_id FROM company_sources WHERE source=? AND source_id=?', src.source, src.source_id);
    if (byId) {
      const ex = db.get('SELECT * FROM companies WHERE id=?', byId.company_id);
      const filled = mergeInto(db, ex, cand, src);
      return { action: 'bereits_vorhanden', companyId: ex.id, reasons: ['gleiche Quellen-ID'], filled };
    }
    const addSource = (id) => db.run('INSERT INTO company_sources(company_id,source,source_id,license,attribution,fetched_at,raw) VALUES(?,?,?,?,?,?,?)',
      id, src.source, src.source_id, src.license ?? null, src.attribution ?? null, now, JSON.stringify(src.raw ?? null));
    const matches = findMatches(db, cand);
    const same = matches.find((m) => m.verdict === 'same');
    if (same) {
      const filled = mergeInto(db, same.company, cand, src); addSource(same.company.id);
      logEvent(db, same.company.id, 'dublette', `Datensatz aus «${src.source}» zusammengeführt (${same.why.join(', ')})${filled.length ? '; ergänzt: ' + filled.join(', ') : ''}`);
      return { action: 'zusammengefuehrt', companyId: same.company.id, reasons: same.why, filled };
    }
    const conflict = matches.find((m) => m.verdict === 'conflict');
    const branch = matches.find((m) => m.verdict === 'branch');
    let id, action, reasons;
    if (conflict) {
      id = insertCompany(db, cand, { dup_review: true, dup_of: conflict.company.id, fingerprint: null, group_key: conflict.company.group_key });
      logEvent(db, id, 'dublette', `Widersprüchlicher Treffer mit «${conflict.company.name}» (#${conflict.company.id}): ${conflict.why.join(', ')} – Prüfung nötig, Kontakt gesperrt bis zur Entscheidung`);
      action = 'konflikt'; reasons = conflict.why;
    } else if (branch) {
      const gk = branch.company.group_key || branch.company.domain || ('n:' + branch.company.core_name);
      db.run('UPDATE companies SET group_key=? WHERE id=? AND group_key IS NULL', gk, branch.company.id);
      id = insertCompany(db, cand, { group_key: gk, fingerprint: cand.fingerprint });
      logEvent(db, id, 'dublette', `Als Filiale/Standort von «${branch.company.name}» (#${branch.company.id}) erfasst (${branch.why.join(', ')})`);
      action = 'filiale'; reasons = branch.why;
    } else {
      id = insertCompany(db, cand);
      logEvent(db, id, 'import', `Neu gefunden (Quelle: ${src.source})`);
      action = 'neu'; reasons = [];
    }
    addSource(id);
    return { action, companyId: id, reasons };
  });
}

function resolveDuplicate(db, id, verdict) {
  return db.tx(() => {
    const c = db.get('SELECT * FROM companies WHERE id=?', id);
    if (!c || !c.dup_review) throw new Error('Kein offener Dublettenfall');
    const other = db.get('SELECT * FROM companies WHERE id=?', c.dup_of);
    if (verdict === 'same' && other) {
      db.run('UPDATE company_sources SET company_id=? WHERE company_id=?', other.id, c.id);
      db.run('UPDATE events SET company_id=? WHERE company_id=?', other.id, c.id);
      mergeInto(db, other, { ...c, extra: JSON.parse(c.extra || '{}') }, {});
      for (const t of ['audits', 'drafts', 'mails']) db.run(`DELETE FROM ${t} WHERE company_id=?`, c.id);
      db.run('DELETE FROM jobs WHERE company_id=?', c.id);
      db.run('DELETE FROM companies WHERE id=?', c.id);
      logEvent(db, other.id, 'dublette', `Prüfung: Datensatz #${c.id} («${c.name}») ist dieselbe Firma und wurde zusammengeführt`);
      return { merged_into: other.id };
    }
    const fp = [c.core_name, c.zip || c.place_norm, c.street_norm].join('|');
    const clash = db.get('SELECT id FROM companies WHERE fingerprint=?', fp);
    db.run('UPDATE companies SET dup_review=0, fingerprint=?, updated_at=? WHERE id=?', clash ? null : fp, U.nowIso(), c.id);
    db.run('INSERT OR REPLACE INTO dup_decisions(a,b,verdict,ts) VALUES(?,?,?,?)', Math.min(c.id, c.dup_of), Math.max(c.id, c.dup_of), 'different', U.nowIso());
    logEvent(db, c.id, 'dublette', `Prüfung: verschiedene Firma als #${c.dup_of} – Sperre aufgehoben`);
    return { merged_into: null };
  });
}

// ---- Kontakt-Schranke: vor JEDER Kontaktaktion aufrufen ----
function canContact(db, id) {
  const c = db.get('SELECT * FROM companies WHERE id=?', id);
  if (!c) return { ok: false, reason: 'Firma nicht gefunden' };
  if (c.contact_state === 'nicht_kontaktieren' || c.status === 'gesperrt') return { ok: false, reason: 'Gesperrt: «nicht mehr kontaktieren»' };
  if (c.contact_state === 'kontaktiert' || ['kontaktiert', 'auftrag', 'fakturiert', 'abgelehnt'].includes(c.status)) return { ok: false, reason: 'Bereits kontaktiert' };
  if (c.dup_review) return { ok: false, reason: 'Widersprüchlicher Dublettentreffer: erst unter «Dubletten» klären' };
  const clauses = []; const vals = [];
  if (c.domain) { clauses.push('domain=?'); vals.push(c.domain); }
  if (c.email_norm) { clauses.push('email_norm=?'); vals.push(c.email_norm); }
  if (c.phone_norm) { clauses.push('phone_norm=?'); vals.push(c.phone_norm); }
  if (c.group_key) { clauses.push('group_key=?'); vals.push(c.group_key); }
  if (clauses.length) {
    const o = db.get(`SELECT id,name,contact_state FROM companies WHERE id<>? AND contact_state<>'offen' AND (${clauses.join(' OR ')}) LIMIT 1`, id, ...vals);
    if (o) return { ok: false, reason: `Gleicher Betrieb/Standort wie «${o.name}» (#${o.id}) – dort bereits ${o.contact_state === 'kontaktiert' ? 'kontaktiert' : 'gesperrt'}` };
  }
  return { ok: true };
}

function markContacted(db, id, note) {
  return db.tx(() => {
    const g = canContact(db, id);
    if (!g.ok) throw new Error(g.reason);
    const c = db.get('SELECT status FROM companies WHERE id=?', id);
    if (c.status !== 'entwurf_fertig') throw new Error('Kontakt erst möglich, wenn der Entwurf fertig und geprüft ist');
    db.run('INSERT INTO contact_log(company_id,kind,ts,note) VALUES(?,?,?,?)', id, 'erstkontakt', U.nowIso(), note ?? null); // UNIQUE: nie doppelt
    db.run("UPDATE companies SET contact_state='kontaktiert', updated_at=? WHERE id=?", U.nowIso(), id);
    transition(db, id, 'kontaktiert', 'Mail manuell versendet (vom Betreiber bestätigt)');
    return true;
  });
}

function blockCompany(db, id, reason) {
  return db.tx(() => {
    db.run("UPDATE companies SET contact_state='nicht_kontaktieren', updated_at=? WHERE id=?", U.nowIso(), id);
    const c = db.get('SELECT status FROM companies WHERE id=?', id);
    if (c.status !== 'gesperrt') {
      if (['auftrag', 'fakturiert'].includes(c.status)) throw new Error('Kunden mit Auftrag können nicht gesperrt werden');
      transition(db, id, 'gesperrt', reason || 'nicht mehr kontaktieren');
    }
    return true;
  });
}

module.exports = { prepare, judge, findMatches, importRecord, resolveDuplicate, canContact, markContacted, blockCompany };
