'use strict';
// Qualitätsprüfung: reiner Code. Schützt vor erfundenen Inhalten und kaputten Entwürfen.
const { PALETTES } = require('./design');

function lum(hex) {
  const c = hex.replace('#', ''); const v = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function checkSite(html, company, brief) {
  const errors = []; const warnings = [];
  const P = PALETTES[brief.palette];
  if (!/<meta name="viewport"/.test(html)) errors.push('Viewport-Angabe fehlt (Handy-Darstellung)');
  const pairs = [['Text auf Hintergrund', P.ink, P.bg, 4.5], ['Text auf Karte', P.ink, P.surface, 4.5], ['Schaltfläche', P.accentInk, P.accent, 4.5], ['Akzent auf Hintergrund', P.accent, P.bg, 3]];
  for (const [n, a, b, min] of pairs) { const c = contrast(a, b); if (c < min) errors.push(`Kontrast zu schwach (${n}: ${c.toFixed(1)} < ${min})`); }
  if (/(?:\bsrc\s*=|<link[^>]+href\s*=)\s*["']https?:\/\//i.test(html)) errors.push('Externe Ressource eingebunden (Entwurf muss ohne Fremdserver funktionieren)');
  const ownPosts = JSON.stringify(company.posts || {});
  const body = html.replace(/<section id="aktuell"[\s\S]*?<\/section>/, '').replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/, '').replace(/<[^>]+>/g, ' ');
  if (/bewertung|rezension|kundenstimm|sterne|★|testimonial|auszeichnung|seit \d{4}|jahrelange erfahrung|günstig|bester|nr\. ?1|garantie/i.test(body)) errors.push('Unbelegte Werbe-/Bewertungsaussage im Text');
  // Zeiten und Preise dürfen nur aus belegten Daten stammen
  const hoursSrc = String(company.opening_hours || '');
  for (const t of body.match(/\b\d{1,2}:\d{2}\b/g) || []) if (!hoursSrc.includes(t)) errors.push(`Uhrzeit «${t}» ist nicht belegt`);
  const menu = JSON.stringify(company.extra?.menu || '');
  for (const p of body.match(/\b\d+[.,]\d{2}\b/g) || []) if (!menu.includes(p.replace(',', '.')) && !menu.includes(p)) errors.push(`Preis «${p}» ist nicht belegt`);
  const digits = (s) => String(s || '').replace(/\D/g, '');
  for (const ph of body.match(/(?:\+41|0)\s?\d{2}[\s\d]{7,12}/g) || []) if (digits(ph) !== digits(company.phone) && !digits(company.phone).endsWith(digits(ph).replace(/^0/, ''))) errors.push(`Telefonnummer «${ph.trim()}» ist nicht belegt`);
  if ((html.match(/class="fehlt"/g) || []).length && !/fehlend/.test(html)) errors.push('Fehlende Angaben nicht aufgelistet');
  if (!/noindex/.test(html)) warnings.push('noindex fehlt – Entwurf könnte indexiert werden');
  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings };
}

function checkMail(m, company, point, settings) {
  const errors = []; const warnings = [];
  const main = m.body.split('Freundliche Grüsse')[0].trim();
  if (/ß/.test(m.subject + m.body)) errors.push('«ß» ist kein Schweizer Hochdeutsch (ss verwenden)');
  if (!main.endsWith('?')) errors.push('Haupttext endet nicht mit einer einfachen Frage');
  const words = main.split(/\s+/).length;
  if (words < 30 || words > 170) errors.push(`Länge unpassend (${words} Wörter, erwartet 30–170)`);
  if (point && !m.body.toLowerCase().includes(point.mail.toLowerCase().slice(0, 28))) errors.push('Der überprüfte Punkt fehlt im Text');
  if (!m.body.includes(company.name)) warnings.push('Firmenname kommt im Text nicht vor');
  if (/%|chf|fr\.\s?\d|garantier|gratis|kostenlos|sonderangebot|!{2,}/i.test(m.body)) errors.push('Unbelegte Zusage/Preis oder Werbesprache im Text');
  if (/guten tag\s+(herr|frau)/i.test(m.body)) errors.push('Erfundener Ansprechpartner');
  if (!settings.sender_name) warnings.push('Absendername fehlt (Einstellungen) – im Text steht «[Ihr Name]»');
  if (!m.to) warnings.push('Keine E-Mail-Adresse bekannt: Kontakt nur per Telefon/Post oder Adresse zuerst recherchieren');
  return { ok: errors.length === 0, errors, warnings };
}

module.exports = { checkSite, checkMail, contrast };
