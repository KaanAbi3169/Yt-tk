'use strict';
// Mail-Agent: Schweizer Hochdeutsch (ss statt ß), genau ein überprüfter Punkt, endet mit einer einfachen Frage.
const { profileOf } = require('./profiles');
const llm = require('./llm');

function pickPoint(decision) {
  const f = (decision.findings || []).filter((x) => x.kind === 'beobachtet' && x.relevant && x.mail);
  return f.sort((a, b) => b.weight - a.weight)[0] || null;
}

function sentenceCase(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function signature(settings) {
  const who = settings.sender_name || '[Ihr Name]';
  const line2 = [settings.sender_company, settings.sender_phone, settings.sender_email].filter(Boolean).join(' · ');
  return `Freundliche Grüsse\n${who}${line2 ? '\n' + line2 : ''}\n\nWenn Sie keine weiteren Nachrichten von mir wünschen, genügt eine kurze Antwort («Nein danke»).`;
}

function templateMail(company, decision, settings) {
  const point = pickPoint(decision);
  if (!point) return null;
  const noSite = point.id === 'no_website';
  const mobile = /^mobile_|phone_tap/.test(point.id);
  const subject = noSite ? `Eine erste Website für ${company.name}` : mobile ? `Ihre Website auf dem Handy – Idee für ${company.name}` : `Kurze Idee zur Website von ${company.name}`;
  const finding = noSite
    ? `Ich habe nach ${company.name}${company.place ? ' in ' + company.place : ''} gesucht. ${sentenceCase(point.mail)}.`
    : `Ich habe mir die Website von ${company.name} angesehen. Dabei ist mir Folgendes aufgefallen: ${point.mail}.`;
  const offer = `Ich habe dazu einen unverbindlichen Entwurf vorbereitet. ${point.proposal}`;
  const body = `Guten Tag\n\n${finding}\n\n${offer}\n\nDarf ich Ihnen den Entwurf per E-Mail zeigen?\n\n${signature(settings)}`;
  return { subject, body, point, engine: 'Code (Vorlage)' };
}

async function buildMail(db, company, decision, settings) {
  const base = templateMail(company, decision, settings);
  if (!base) return null;
  const to = company.email || null;
  let engine = base.engine; let { subject, body } = base;
  const r = await llm.ask(db, {
    task: 'mail', tier: 'cheap', companyId: company.id, maxTokens: 700,
    system: 'Du schreibst kurze, persönliche Akquise-Mails auf Schweizer Hochdeutsch (kein ß, "Grüsse", "gestossen"). Nur die vorgegebenen Fakten verwenden, nichts erfinden, keine Versprechen, keine Preise. Genau ein überprüfter Punkt, kurzer Nutzen, letzte Zeile des Haupttexts ist eine einfache Frage. Antworte nur als JSON {"subject":"...","body":"..."}; body enthält Anrede und Haupttext, die Signatur wird separat angefügt.',
    user: `Firma: ${company.name}, ${company.place || ''}\nBranche: ${profileOf(company.industry).label}\nÜberprüfter Punkt: ${base.point.mail}\nNutzen: ${base.point.benefit}\nVorschlag: ${base.point.proposal}\nAnrede: "Guten Tag" (Name unbekannt)\nVorlage als Orientierung:\n${base.body.split('\n\n').slice(0, 5).join('\n\n')}`,
  });
  if (r) {
    const j = llm.extractJson(r.text);
    if (j && typeof j.subject === 'string' && typeof j.body === 'string') {
      subject = j.subject.trim(); body = j.body.trim() + '\n\n' + signature(settings); engine = `Claude (${r.model})`;
    }
  }
  return { to, subject, body, engine, point: base.point };
}

module.exports = { buildMail, templateMail, pickPoint };
