'use strict';
// Entscheidung: lohnt sich ein Entwurf? Nachvollziehbar, nur BEOBACHTETES zählt. Reiner Code.
const { profileOf, textFor, INDUSTRY_LABELS } = require('./profiles');

const SCALE = 60; // 60 Gewichtspunkte beobachteter, relevanter Mängel = Priorität 100

function labelFor(p) { return p >= 60 ? 'hoch' : p >= 35 ? 'mittel' : p >= 15 ? 'niedrig' : 'kein Bedarf'; }

function decide(company, audit, settings) {
  const prof = profileOf(company.industry);
  const min = settings.min_priority ?? 35;
  const d = { priority: 0, label: 'kein Bedarf', verdict: 'kein_bedarf', worthDraft: false, reasons: [], findings: [], notEvaluated: [], suggestion: [], industry: INDUSTRY_LABELS[company.industry] || company.industry };
  d.notEvaluated = prof.notRelevant.map((x) => `${x} – für ${prof.label} kein sinnvoller Kritikpunkt, bewusst nicht bewertet`);

  if (company.website_status === 'ohne_website') {
    const t = textFor('no_website');
    d.priority = 90; d.label = 'hoch'; d.verdict = 'entwurf'; d.worthDraft = true;
    d.reasons.push('Eigene Website nach zusätzlicher Prüfung nicht vorhanden (bestätigt).');
    d.findings.push({ id: 'no_website', label: t.label, kind: 'beobachtet', weight: 90, relevant: true, evidence: 'Zusätzliche Prüfung (Domain-Test und Sichtprüfung) bestätigt: keine eigene Website.', improve: t.improve, mail: t.mail, benefit: t.benefit, proposal: t.proposal });
    d.suggestion.push(t.improve);
    return d;
  }
  if (!audit || audit.outcome === 'keine_website') {
    d.verdict = 'zu_pruefen'; d.label = 'offen';
    d.reasons.push('Website unbekannt: Die Quelle enthält keine Website. Das heisst NICHT, dass es keine gibt – bitte per Google-Maps-Sichtprüfung klären.');
    return d;
  }
  if (audit.outcome === 'nicht_erreichbar') {
    d.verdict = 'zu_pruefen'; d.label = 'offen'; d.findings = audit.findings;
    d.reasons.push(`Website konnte nicht abgerufen werden (${audit.error}). Ein Ladefehler allein ist kein Verkaufsargument – manuell prüfen, ob die Seite wirklich nicht erreichbar ist.`);
    return d;
  }
  const obs = audit.findings.filter((f) => f.kind === 'beobachtet' && f.relevant);
  const sum = obs.reduce((a, f) => a + f.weight, 0);
  d.findings = audit.findings;
  d.priority = Math.min(100, Math.round(sum * 100 / SCALE));
  d.label = labelFor(d.priority);
  const sorted = [...obs].sort((a, b) => b.weight - a.weight);
  d.suggestion = sorted.map((f) => f.improve).filter(Boolean);
  const guesses = audit.findings.filter((f) => f.kind === 'vermutung');
  if (d.priority >= min) {
    d.verdict = 'entwurf'; d.worthDraft = true;
    d.reasons.push(`${obs.length} beobachtete, für ${prof.label} relevante Lücke(n) (Priorität ${d.priority}/100 ≥ Schwelle ${min}): ${sorted.slice(0, 3).map((f) => f.label).join('; ')}.`);
  } else {
    d.verdict = 'kein_bedarf';
    d.reasons.push(obs.length ? `Nur kleine Lücken (Priorität ${d.priority}/100 < Schwelle ${min}): ${sorted.map((f) => f.label).join('; ')}.` : 'Für diese Branche sind alle geprüften Punkte vorhanden.');
  }
  if (guesses.length) d.reasons.push(`${guesses.length} Vermutung(en) ohne Einfluss auf die Entscheidung (nicht belegt).`);
  return d;
}

module.exports = { decide, labelFor, SCALE };
