'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { tmpDb } = require('./helpers'); const sources = require('../src/sources'); const actions = require('../src/actions'); const { getSettings } = require('../src/db');
const { decide } = require('../src/decision');

const EL = [
  { type: 'node', id: 11, lat: 47.08, lon: 8.44, tags: { name: 'Pizzeria Roma', amenity: 'restaurant', 'addr:street': 'Seestrasse', 'addr:housenumber': '3', 'addr:postcode': '6403', 'addr:city': 'Küssnacht am Rigi', phone: '+41 41 000 33 44', opening_hours: 'Mo-Fr 11:00-14:00' } },
  { type: 'way', id: 12, center: { lat: 47.1, lon: 8.4 }, tags: { name: 'Schreinerei Weber', craft: 'carpenter', website: 'https://schreinerei-weber.ch' } },
  { type: 'node', id: 13, tags: { amenity: 'bench' } },
];
test('OSM: Import mit Herkunft/Lizenz; fehlende Website = «unbekannt», nicht «ohne Website»; zweimal = keine Doubletten', () => {
  const db = tmpDb(); const s1 = sources.importOsmElements(db, EL); const s2 = sources.importOsmElements(db, EL);
  assert.strictEqual(s1.neu, 2); assert.strictEqual(s2.neu, 0); assert.strictEqual(db.get('SELECT COUNT(*) n FROM companies').n, 2);
  const src = db.get("SELECT * FROM company_sources WHERE source_id='node/11'"); assert.strictEqual(src.license, 'ODbL 1.0'); assert.match(src.attribution, /OpenStreetMap/);
  const p = db.get("SELECT * FROM companies WHERE name='Pizzeria Roma'"); assert.strictEqual(p.website_status, 'unbekannt'); assert.strictEqual(p.industry, 'restaurant');
  assert.strictEqual(db.get("SELECT industry,website_status FROM companies WHERE name LIKE 'Schreinerei%'").industry, 'handwerk');
});
test('Overpass-Abfrage nutzt Ort, Radius, Branchen; Ausfall liefert verständliche Meldung', async () => {
  const s = { lat: 47.0847, lon: 8.4408, radius_km: 5, industries: ['restaurant', 'handwerk'] };
  const q = sources.overpassQuery(s); assert.match(q, /around:5000,47.0847,8.4408/); assert.match(q, /craft/); assert.ok(!/hairdresser/.test(q));
  const calls = []; const ok = await sources.fetchOverpass(s, { fetchImpl: async (u) => { calls.push(u); if (calls.length < 3) return { ok: false, status: 429 }; return { ok: true, json: async () => ({ elements: EL }) }; } });
  assert.strictEqual(ok.length, 3); assert.strictEqual(calls.length, 3);
  await assert.rejects(sources.fetchOverpass(s, { fetchImpl: async () => { throw new Error('x'); } }), (e) => /OpenStreetMap-Abfrage fehlgeschlagen/.test(e.userMessage));
});
test('CSV: Trennzeichen, Anführungszeichen, Spaltennamen, Branche erraten, zweimal importieren = keine Doubletten', () => {
  const db = tmpDb(); const csv = 'Firma;Strasse;PLZ;Ort;Telefon;E-Mail;Website;Branche\n"Café ""Seeblick"" GmbH";Seeweg 1;6403;Küssnacht;041 000 77 88;a@b.invalid;;Restaurant\nMalerei Fuchs;Dorf 2;6405;Immensee;;;;';
  const a = sources.importCsv(db, csv, 'meine.csv'); const b = sources.importCsv(db, csv, 'meine.csv'); const c = sources.importCsv(db, csv, 'andere-datei.csv');
  assert.strictEqual(a.neu, 2); assert.strictEqual(b.neu + c.neu, 0); assert.strictEqual(db.get('SELECT COUNT(*) n FROM companies').n, 2);
  assert.strictEqual(db.get("SELECT industry FROM companies WHERE name LIKE 'Malerei%'").industry, 'handwerk');
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM company_sources').n, 4);   // Herkunft jeder Quelle bleibt erhalten
});
test('«Ohne Website» erst nach Domain-Test UND Sichtprüfung', async () => {
  const db = tmpDb(); sources.importCsv(db, 'name;ort\nBeispiel Gärtnerei Muster;Küssnacht', 'x.csv'); const id = db.get('SELECT id FROM companies').id;
  assert.throws(() => actions.confirmNoWebsite(db, id, { mapsChecked: true }), /Zuerst/);
  await actions.probeNoWebsite(db, id, { fetchPageImpl: async () => ({ ok: false, error: 'DNS', status: 0 }) });
  assert.throws(() => actions.confirmNoWebsite(db, id, { mapsChecked: false }), /Google Maps/);
  assert.strictEqual(db.get('SELECT website_status s FROM companies').s, 'unbekannt');
  actions.confirmNoWebsite(db, id, { mapsChecked: true }); assert.strictEqual(db.get('SELECT website_status s FROM companies').s, 'ohne_website');
  assert.ok(decide(db.get('SELECT * FROM companies'), null, getSettings(db)).worthDraft);
  // Test findet passende Seite → Bestätigung verweigert
  const db2 = tmpDb(); sources.importCsv(db2, 'name;ort\nBeispiel Gärtnerei Muster;Küssnacht', 'x.csv'); const id2 = db2.get('SELECT id FROM companies').id;
  const r = await actions.probeNoWebsite(db2, id2, { fetchPageImpl: async () => ({ ok: true, html: 'Willkommen Gaertnerei Beispiel Muster', status: 200 }) });
  assert.ok(r.found); assert.throws(() => actions.confirmNoWebsite(db2, id2, { mapsChecked: true }), /mögliche Website/);
});
