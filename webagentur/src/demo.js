'use strict';
// Zwei klar fiktive Firmen mit lokal ausgelieferten «bisherigen Websites» (kein Fremdserver wird belastet).
const { importRecord } = require('./dedupe');

const DEMO = [
  {
    key: 'roessli',
    rec: { name: 'Gasthaus «Zum Goldenen Rössli» (FIKTIV)', street: 'Beispielstrasse 1', zip: '6403', place: 'Küssnacht am Rigi', phone: '041 000 12 34', email: 'info@roessli-demo.invalid',
      website: 'http://roessli-demo.invalid/', industry: 'restaurant', opening_hours: 'Di-So 11:30-14:00,17:30-22:00; Mo off',
      extra: { demo_site: '/demo-sites/roessli/', description: 'Fiktiver Beispielbetrieb für die Demo – keine echte Firma.',
        menu: [{ title: 'Vorspeisen', items: [{ name: 'Tagessuppe', price: '9.50' }, { name: 'Gemischter Salat', price: '11.00' }] }, { title: 'Hauptgänge', items: [{ name: 'Zürcher Geschnetzeltes mit Rösti', price: '34.00' }, { name: 'Gemüsegratin', price: '24.50', note: 'vegetarisch' }] }] } },
  },
  {
    key: 'schreinerei',
    rec: { name: 'Schreinerei Muster & Söhne (FIKTIV)', street: 'Musterweg 7', zip: '6405', place: 'Immensee', phone: '041 000 56 78', email: 'werkstatt@schreinerei-demo.invalid',
      website: 'http://schreinerei-demo.invalid/', industry: 'handwerk', opening_hours: 'Mo-Fr 07:30-12:00,13:00-17:00',
      extra: { demo_site: '/demo-sites/schreinerei/', description: 'Fiktiver Beispielbetrieb für die Demo – keine echte Firma.' } },
  },
];

const OLD = {
  roessli: `<html><head><title>Gasthaus zum goldenen Roessli</title></head>
<body bgcolor="#f5e6c8"><center><font size="5" face="Times"><b>Gasthaus zum Goldenen Rössli</b></font></center>
<table width="760" align="center" border="1" cellpadding="6"><tr><td width="180" valign="top"><font size="2"><a href="#">Start</a><br><a href="/demo-sites/roessli/karte.pdf">Speisekarte (PDF)</a><br><a href="#">Galerie</a></font></td>
<td><font size="2">Herzlich willkommen im fiktiven Gasthaus «Zum Goldenen Rössli» in Küssnacht am Rigi. Wir freuen uns auf Ihren Besuch und verwöhnen Sie mit Gerichten aus der Region. Unser Haus steht seit vielen Jahren für gemütliche Stunden mit Familie und Freunden. Dies ist eine erfundene Beispielseite für die Demo der Webagentur-Software.<br><br>
Beispielstrasse 1, 6403 Küssnacht am Rigi<br>Telefon: 041 000 12 34<br><br></font></td></tr></table>
<center><font size="1">&copy; 2014 Gasthaus Rössli (fiktiv)</font></center></body></html>`,
  schreinerei: `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Schreinerei Muster &amp; Söhne</title>
<style>body{font-family:sans-serif;margin:0;color:#222}header,section,footer{padding:24px 6vw}header{background:#5b3a1a;color:#fff}@media (max-width:700px){body{font-size:18px}}</style></head>
<body><header><h1>Schreinerei Muster &amp; Söhne</h1><p>Fiktiver Beispielbetrieb in Immensee – Demo der Webagentur-Software.</p></header>
<section><h2>Unsere Leistungen</h2><ul><li>Küchen und Möbel nach Mass</li><li>Fenster und Türen</li><li>Reparaturen</li><li>Innenausbau</li></ul></section>
<section><h2>Kontakt</h2><p>Musterweg 7, 6405 Immensee<br>Telefon: <a href="tel:+41410005678">041 000 56 78</a><br>Mo-Fr 07:30-12:00 und 13:00-17:00 Uhr<br>Rufen Sie uns an oder schreiben Sie uns per <a href="mailto:werkstatt@schreinerei-demo.invalid">E-Mail</a>. Wir freuen uns auf Ihren Besuch in der Werkstatt, die seit Generationen im Familienbesitz ist und Holzarbeiten für Haus und Garten ausführt.</p></section>
<footer>&copy; 2024 Schreinerei Muster &amp; Söhne (fiktiv)</footer></body></html>`,
};

function seedDemo(db) {
  const out = [];
  for (const d of DEMO) {
    const r = importRecord(db, { ...d.rec, is_demo: true }, { source: 'demo', source_id: d.key, license: 'Erfunden für die Demo', attribution: 'Fiktive Demo-Firma', raw: { fiktiv: true } });
    out.push({ key: d.key, ...r });
  }
  return out;
}

module.exports = { DEMO, OLD, seedDemo };
