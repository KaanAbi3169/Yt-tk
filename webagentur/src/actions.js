'use strict';
// Geschäftsaktionen, die Dashboard und Kommandozeile gemeinsam nutzen.
const U = require('./util');
const { getSettings, logEvent } = require('./db');
const { fetchPage } = require('./audit');
const { checkMail } = require('./qa');
const { parse } = require('./pipeline');

function candidateDomains(c) {
  const core = U.slug(c.core_name || c.name); const place = U.slug(c.place || '');
  const base = new Set([core, core.replace(/-/g, ''), place ? `${core}-${place}` : null, place ? `${core.replace(/-/g, '')}${place.replace(/-/g, '')}` : null].filter(Boolean));
  return [...base].filter((b) => b.length >= 4).map((b) => `${b}.ch`);
}

/** Zusätzliche Prüfung vor «ohne Website»: Domain-Test. Allein genügt sie NICHT (siehe confirmNoWebsite). */
async function probeNoWebsite(db, id, { fetchPageImpl = fetchPage } = {}) {
  const c = db.get('SELECT * FROM companies WHERE id=?', id);
  if (!c) throw new Error('Firma nicht gefunden');
  if (c.website_status === 'vorhanden' && c.website) throw new Error('Die Firma hat bereits eine Website');
  const tokens = (c.core_name || '').split(' ').filter((t) => t.length >= 4);
  const results = []; let found = null;
  for (const d of candidateDomains(c)) {
    const r = await fetchPageImpl(`https://${d}/`, { timeoutMs: 6000 });
    const match = r.ok && tokens.some((t) => U.stripDiacritics(r.html).toLowerCase().includes(t));
    results.push({ domain: d, erreichbar: !!r.ok, passt: !!match, hinweis: r.ok ? (match ? 'Name auf der Seite gefunden' : 'Seite ohne Namensbezug') : (r.error || `HTTP ${r.status}`) });
    if (match && !found) found = d;
  }
  const extra = { ...parse(c.extra, {}), probe: { at: U.nowIso(), results, found } };
  db.run('UPDATE companies SET extra=?, updated_at=? WHERE id=?', JSON.stringify(extra), U.nowIso(), id);
  logEvent(db, id, 'pruefung', found ? `Website-Test: mögliche Website gefunden (${found}) – bitte prüfen` : `Website-Test: unter ${results.length} naheliegenden Domains keine passende Seite`);
  return { found, results };
}

function confirmNoWebsite(db, id, { mapsChecked } = {}) {
  return db.tx(() => {
    const c = db.get('SELECT * FROM companies WHERE id=?', id);
    if (!c) throw new Error('Firma nicht gefunden');
    const probe = parse(c.extra, {}).probe;
    if (!probe) throw new Error('Zuerst den automatischen Website-Test ausführen');
    if (probe.found) throw new Error(`Der Test hat eine mögliche Website gefunden (${probe.found}) – bitte zuerst klären`);
    if (!mapsChecked) throw new Error('Bitte die Sichtprüfung in Google Maps bestätigen');
    if (c.website) throw new Error('Es ist bereits eine Website eingetragen');
    db.run("UPDATE companies SET website_status='ohne_website', updated_at=? WHERE id=?", U.nowIso(), id);
    logEvent(db, id, 'pruefung', 'Als «ohne Website» bestätigt (Domain-Test + Sichtprüfung in Google Maps)');
    return true;
  });
}

function setWebsite(db, id, url) {
  const w = U.parseWebsite(url);
  if (!w.url) throw new Error('Ungültige Website-Adresse');
  return db.tx(() => {
    const c = db.get('SELECT * FROM companies WHERE id=?', id);
    if (!c) throw new Error('Firma nicht gefunden');
    const clash = w.domain ? db.get('SELECT id,name FROM companies WHERE domain=? AND id<>?', w.domain, id) : null;
    db.run("UPDATE companies SET website=?, domain=?, social_url=COALESCE(?,social_url), website_status='vorhanden', group_key=COALESCE(group_key,?), updated_at=? WHERE id=?", w.url, w.domain, w.social, w.domain, U.nowIso(), id);
    logEvent(db, id, 'pruefung', `Website manuell eingetragen: ${w.url}`);
    return { clash };
  });
}

function saveMail(db, id, { subject, body, to }) {
  subject = String(subject || '').trim(); body = String(body || '').trim();
  if (!subject || !body) throw new Error('Betreff und Text dürfen nicht leer sein');
  if (subject.length > 300 || body.length > 8000) throw new Error('Text zu lang');
  return db.tx(() => {
    const c = db.get('SELECT * FROM companies WHERE id=?', id);
    if (!c) throw new Error('Firma nicht gefunden');
    const old = db.get('SELECT * FROM mails WHERE company_id=?', id);
    const qa = checkMail({ subject, body, to: to ?? old?.to_addr ?? c.email }, c, null, getSettings(db));
    db.run(`INSERT INTO mails(company_id,to_addr,subject,body,edited,engine,qa,updated_at) VALUES(?,?,?,?,1,'von Hand bearbeitet',?,?)
      ON CONFLICT(company_id) DO UPDATE SET to_addr=excluded.to_addr,subject=excluded.subject,body=excluded.body,edited=1,engine='von Hand bearbeitet',qa=excluded.qa,updated_at=excluded.updated_at`,
    id, to ?? old?.to_addr ?? c.email ?? null, subject, body, JSON.stringify(qa), U.nowIso());
    logEvent(db, id, 'mail', 'Mail von Hand bearbeitet und gespeichert');
    return { qa };
  });
}

module.exports = { probeNoWebsite, confirmNoWebsite, setWebsite, saveMail, candidateDomains };
