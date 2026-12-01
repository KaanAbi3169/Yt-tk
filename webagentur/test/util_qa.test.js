'use strict';
const test = require('node:test'); const assert = require('node:assert');
const U = require('../src/util'); const { checkSite, checkMail } = require('../src/qa');
const design = require('../src/design'); const { templateMail } = require('../src/mail'); const { decide } = require('../src/decision');

test('Normalisierung: Schreibvarianten, Telefon, Ort, Domain', () => {
  assert.strictEqual(U.coreName('Restaurant Rössli AG'), U.coreName('Roessli'));
  assert.strictEqual(U.normPhone('+41 (0)41 850 12 34'), U.normPhone('041 850 12 34'));
  assert.strictEqual(U.normPlace('Küssnacht SZ'), U.normPlace('Küssnacht am Rigi'));
  assert.strictEqual(U.parseWebsite('www.Foo.ch/x').domain, 'foo.ch');
  assert.strictEqual(U.parseWebsite('https://facebook.com/x').domain, null);
});
test('Geld: Formatierung in Rappen', () => { assert.strictEqual(U.chf(123456), '1’234.56'); assert.strictEqual(U.chf(5), '0.05'); });
test('Regression: Preise (9.50) werden nicht als Uhrzeit gewertet', () => {
  const c = { name: 'X', place: 'Y', industry: 'restaurant', phone: '041 000 12 34', opening_hours: 'Mo-Fr 08:00-12:00', extra: { menu: [{ title: 'A', items: [{ name: 'Suppe', price: '9.50' }] }] } };
  const b = design.codeBrief(c); const out = design.render(c, { extra: c.extra }, b);
  const qa = checkSite(out.html, c, b); assert.deepStrictEqual(qa.errors, []);
});
test('QA: erfundene Uhrzeit, Preis und Bewertung werden abgelehnt', () => {
  const c = { name: 'X', place: 'Y', industry: 'restaurant', phone: '041 000 12 34', opening_hours: 'Mo 08:00-12:00', extra: {} };
  const b = design.codeBrief(c);
  const bad = design.render(c, {}, b).html.replace('</body>', '<p>Täglich bis 23:30, Menü 18.90, 5 Sterne Bewertung</p></body>');
  const qa = checkSite(bad, c, b); assert.ok(!qa.ok); assert.ok(qa.errors.some((e) => /23:30/.test(e)) && qa.errors.some((e) => /18\.90/.test(e)) && qa.errors.some((e) => /Bewertung/.test(e)));
});
test('Entwurf: Name wird maskiert (kein XSS), fehlende Angaben markiert, Branchen strukturell verschieden', () => {
  const evil = { name: '<script>alert(1)</script>', place: 'A', industry: 'handwerk', extra: {} };
  const r = design.render(evil, {}, design.codeBrief(evil));
  assert.ok(!r.html.includes('<script>alert(1)')); assert.ok(r.missing.includes('Leistung')); assert.ok(r.html.includes('class="fehlt"'));
  const sk = (c) => design.render(c, {}, design.codeBrief(c)).html.replace(/<style>[\s\S]*?<\/style>/, '').match(/<(section|header|aside)[^>]*id="[^"]*"/g).join('|');
  const a = sk({ name: 'A', place: 'P', industry: 'restaurant', extra: {} }), b = sk({ name: 'A', place: 'P', industry: 'handwerk', extra: {} });
  assert.notStrictEqual(a, b);
});
test('Mail: Schweizer Hochdeutsch, endet mit Frage, ein überprüfter Punkt', () => {
  const dec = { findings: [{ id: 'hours_missing', kind: 'beobachtet', relevant: true, weight: 15, mail: 'Öffnungszeiten habe ich auf Ihrer Website nicht gefunden', proposal: 'In meinem Entwurf stehen die Öffnungszeiten in einem Block.' }] };
  const m = templateMail({ name: 'Muster', place: 'Immensee' }, dec, { sender_name: 'A B' });
  const qa = checkMail({ ...m, to: 'a@b.ch' }, { name: 'Muster' }, m.point, { sender_name: 'A B' });
  assert.deepStrictEqual(qa.errors, []);
  assert.ok(!checkMail({ ...m, body: m.body.replace('Grüsse', 'Grüße') + ' Straße', to: 'a@b.ch' }, { name: 'Muster' }, m.point, {}).ok);
});
test('Entscheidung: Ladefehler ist kein Argument; Website unbekannt ≠ ohne Website', () => {
  const s = { min_priority: 35 };
  const unreachable = decide({ industry: 'restaurant', website_status: 'vorhanden' }, { outcome: 'nicht_erreichbar', error: 'x', findings: [{ kind: 'technisch', weight: 0 }] }, s);
  assert.strictEqual(unreachable.worthDraft, false); assert.strictEqual(unreachable.verdict, 'zu_pruefen');
  const unknown = decide({ industry: 'restaurant', website_status: 'unbekannt' }, { outcome: 'keine_website' }, s);
  assert.strictEqual(unknown.verdict, 'zu_pruefen'); assert.strictEqual(unknown.worthDraft, false);
  assert.strictEqual(decide({ industry: 'restaurant', website_status: 'ohne_website' }, null, s).worthDraft, true);
});
test('Entscheidung: Reservation ist bei Schreinerei kein Kritikpunkt, bei Restaurant schon', () => {
  const { buildFindings } = require('../src/audit');
  const facts = { pagesChecked: 1, textLen: 900, hasViewport: true, telLinks: 1, phoneInText: true, mailto: 0, forms: 1, hours: true, menu: true, services: true, refs: true, reserve: false, book: false, quote: true, contact: false, address: true, serviceItems: [], jsHeavy: false };
  const w = (ind) => buildFindings(facts, { industry: ind, finalUrl: 'https://x.ch' }).findings.filter((f) => f.relevant).map((f) => f.id);
  assert.ok(w('restaurant').includes('action_missing')); assert.ok(!w('handwerk').includes('action_missing'));
});
test('Regression: Design-Brief ist für beliebige Firmennamen gültig (vorzeichenloser Shift)', () => {
  for (let i = 0; i < 300; i++) { const b = design.codeBrief({ name: 'Firma ' + i, place: 'Ort' + (i * 7), industry: ['restaurant', 'handwerk', 'coiffeur', 'laden'][i % 4] }); assert.ok(design.ENUMS.font.includes(b.font) && design.ENUMS.hero.includes(b.hero) && design.ENUMS.radius.includes(b.radius) && design.ENUMS.palette.includes(b.palette)); }
});
