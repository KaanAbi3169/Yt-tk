'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { spawnSync } = require('node:child_process'); const path = require('node:path'); const fs = require('node:fs'); const os = require('node:os');
const { importRecord, resolveDuplicate, canContact, markContacted, blockCompany } = require('../src/dedupe');
const { tmpDb, rec, src } = require('./helpers'); const { transition } = require('../src/db');
const n = (db) => db.get('SELECT COUNT(*) n FROM companies').n;

test('gleiche Quellen-ID und Schreibvarianten ergeben eine Firma', () => {
  const db = tmpDb();
  const a = importRecord(db, rec({ name: 'Restaurant Rössli AG' }), { source: 'osm', source_id: 'node/1' });
  assert.strictEqual(a.action, 'neu');
  assert.strictEqual(importRecord(db, rec({ name: 'Restaurant Rössli AG' }), { source: 'osm', source_id: 'node/1' }).action, 'bereits_vorhanden');
  assert.strictEqual(importRecord(db, rec({ name: 'Roessli', zip: '6403', street: 'Hauptstr. 5' }), src()).action, 'zusammengefuehrt');
  assert.strictEqual(n(db), 1);
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM company_sources').n, 2);   // Herkunft je Datensatz
});
test('Filialen: gleiche Domain anderer Ort, gleicher Name andere Strasse; gleicher Name anderer Ort = andere Firma', () => {
  const db = tmpDb();
  importRecord(db, rec({ website: 'https://muster-baeckerei.ch' }), src());
  assert.strictEqual(importRecord(db, rec({ place: 'Immensee', zip: '6405', phone: '', email: '', website: 'https://www.muster-baeckerei.ch/immensee' }), src()).action, 'filiale');
  assert.strictEqual(importRecord(db, rec({ street: 'Bahnhofplatz 2', phone: '', email: '' }), src()).action, 'filiale');
  assert.strictEqual(importRecord(db, rec({ place: 'Luzern', zip: '6003', phone: '', email: '', street: 'Seeweg 1' }), src()).action, 'neu');
  assert.strictEqual(n(db), 4);
});
test('Widerspruch: gleiche Telefonnummer, anderer Name → Prüfung, Kontakt gesperrt; Auflösung', () => {
  const db = tmpDb();
  const a = importRecord(db, rec({ name: 'Metzgerei Huber' }), src());
  const b = importRecord(db, rec({ name: 'Coiffeur Sonnenschein', street: 'Andere 1' }), src());
  assert.strictEqual(b.action, 'konflikt');
  assert.ok(!canContact(db, b.companyId).ok);
  resolveDuplicate(db, b.companyId, 'different'); assert.strictEqual(n(db), 2);
  const c = importRecord(db, rec({ name: 'Foto Meier', street: 'X 2', phone: '+41 41 000 11 22' }), src());
  assert.strictEqual(c.action, 'konflikt'); resolveDuplicate(db, c.companyId, 'same'); assert.strictEqual(n(db), 2);
  assert.ok(a.companyId);
});
test('Kontaktsperre: kontaktiert/gesperrt bleiben gesperrt, auch bei Re-Import, Filiale und gleicher Domain', () => {
  const db = tmpDb();
  const a = importRecord(db, rec({ website: 'https://m.ch' }), src()).companyId;
  const bad = (id) => assert.throws(() => markContacted(db, id), /Kontakt erst|Bereits|Gesperrt|Gleicher/);
  bad(a);                                                  // noch kein Entwurf
  transition(db, a, 'entwurf_fertig', 't'); markContacted(db, a, 'x');
  assert.throws(() => markContacted(db, a), /Bereits/);
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM contact_log').n, 1);
  assert.strictEqual(importRecord(db, rec({ website: 'https://m.ch' }), src()).companyId, a);   // Re-Import: gleiche Firma
  assert.ok(!canContact(db, a).ok);
  const f = importRecord(db, rec({ place: 'Immensee', zip: '6405', phone: '', email: '', website: 'https://m.ch/i' }), src()).companyId;
  assert.match(canContact(db, f).reason, /Gleicher Betrieb/);
  const g = importRecord(db, rec({ name: 'Schreinerei Z', phone: '', email: '', street: 'Q 1', place: 'Arth', zip: '6415' }), src()).companyId;
  transition(db, g, 'entwurf_fertig', 't'); blockCompany(db, g, 'nein danke');
  assert.ok(!canContact(db, g).ok); assert.throws(() => transition(db, g, 'entwurf_fertig', 'x'), /nicht erlaubt/);
});
test('Parallele Prozesse: gleicher Import in zwei Prozessen erzeugt keine Doubletten', () => {
  const db = tmpDb(); const f = db.path; db.close();
  const csv = path.join(os.tmpdir(), 'par.csv'); fs.writeFileSync(csv, 'name;plz;ort;telefon\n' + Array.from({ length: 40 }, (_, i) => `Firma ${i} AG;6403;Küssnacht;041 000 ${String(i).padStart(2, '0')} 99`).join('\n'));
  const code = `const {openDb}=require('./src/db');const s=require('./src/sources');const db=openDb(process.argv[1]);console.log(JSON.stringify(s.importCsv(db,require('fs').readFileSync(process.argv[2],'utf8'),'p.csv')))`;
  const run = () => new Promise((res) => { const p = require('node:child_process').spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', code, f, csv], { cwd: path.join(__dirname, '..') }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', () => res(o)); });
  return Promise.all([run(), run()]).then((out) => {
    const { openDb } = require('../src/db'); const d2 = openDb(f);
    assert.strictEqual(d2.get('SELECT COUNT(*) n FROM companies').n, 40, out.join('\n'));
  });
});
