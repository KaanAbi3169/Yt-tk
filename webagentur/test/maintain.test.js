'use strict';
const test = require('node:test'); const assert = require('node:assert');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const { execFileSync } = require('node:child_process');
const { tmpDb, rec, src } = require('./helpers'); const { Maintainer } = require('../src/maintain'); const { importRecord } = require('../src/dedupe');
const g = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' }).trim();

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wartung-')); const proj = path.join(root, 'webagentur');
  fs.cpSync(path.join(__dirname, '..'), proj, { recursive: true, filter: (s) => !/[\\/](data|node_modules)([\\/]|$)/.test(s) });
  fs.writeFileSync(path.join(root, '.gitignore'), 'webagentur/data/\n'); fs.mkdirSync(path.join(proj, 'data'), { recursive: true });
  g(root, 'init', '-q', '-b', 'main'); g(root, 'add', '-A'); g(root, 'commit', '-qm', 'basis');
  const db = tmpDb(); importRecord(db, rec(), src());
  const m = new Maintainer(db, { projectDir: proj, testArgs: ['--disable-warning=ExperimentalWarning', '--test', 'test/util_qa.test.js'], testTimeoutMs: 120000 });
  return { root, proj, db, m };
}
const skip = process.env.AGENCY_MAINTAIN_NESTED ? 'läuft nicht verschachtelt' : false;

test('Wartung: Änderung im eigenen Zweig, Tests grün, Daten gleich, automatisch übernommen, Rückweg protokolliert', { skip }, () => {
  const { root, proj, db, m } = setup(); const before = db.get('SELECT COUNT(*) n FROM companies').n;
  const r = m.apply({ title: 'CTA Hotel', reason: 'Test', autoMerge: true, edits: [{ file: 'src/profiles.js', search: "cta: 'Zimmer anfragen'", replace: "cta: 'Zimmer unverbindlich anfragen'" }] });
  assert.strictEqual(r.status, 'übernommen', r.test_output);
  assert.ok(fs.readFileSync(path.join(proj, 'src/profiles.js'), 'utf8').includes('unverbindlich anfragen'));
  assert.match(r.restore, /git revert -m 1 [0-9a-f]{40}/); assert.match(g(root, 'branch', '--list', 'wartung/*'), /wartung\//);
  assert.strictEqual(db.get('SELECT COUNT(*) n FROM companies').n, before); assert.strictEqual(m.list()[0].status, 'übernommen');
  assert.ok(JSON.parse(m.list()[0].data_check).gleich);
  g(root, 'revert', '-m', '1', '--no-edit', r.merge_commit);   // Rückweg funktioniert
  assert.ok(!fs.readFileSync(path.join(proj, 'src/profiles.js'), 'utf8').includes('unverbindlich anfragen'));
});
test('Wartung: fehlschlagende Änderung wird NICHT übernommen; ohne Auto-Merge bleibt sie «bereit»; unerlaubte Dateien abgelehnt', { skip }, () => {
  const { proj, db, m } = setup(); const head = g(m.repoRoot, 'rev-parse', 'HEAD');
  const bad = m.apply({ title: 'kaputt', reason: 'x', autoMerge: true, edits: [{ file: 'src/util.js', search: "String(a % 100).padStart(2, '0')", replace: "String(a % 100).padStart(1, '0')" }] });
  assert.match(bad.status, /Tests fehlgeschlagen|Datenprüfung/); assert.strictEqual(g(m.repoRoot, 'rev-parse', 'HEAD'), head);
  assert.ok(fs.readFileSync(path.join(proj, 'src/util.js'), 'utf8').includes("padStart(2, '0')"));
  const ok = m.apply({ title: 'sanft', reason: 'x', autoMerge: false, edits: [{ file: 'src/profiles.js', search: "cta: 'Kontakt aufnehmen'", replace: "cta: 'Jetzt Kontakt aufnehmen'" }] });
  assert.strictEqual(ok.status, 'bereit zur Übernahme'); assert.strictEqual(g(m.repoRoot, 'rev-parse', 'HEAD'), head);
  assert.throws(() => m.apply({ title: 'x', edits: [{ file: 'data/agentur.db', search: 'a', replace: 'b' }] }), /nicht erlaubt/);
  assert.throws(() => m.apply({ title: 'x', edits: [{ file: '../x', search: 'a', replace: 'b' }] }), /nicht erlaubt/);
  assert.strictEqual(m.merge(ok.id).status, 'übernommen'); assert.ok(db);
});
