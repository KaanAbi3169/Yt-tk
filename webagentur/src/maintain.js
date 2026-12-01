'use strict';
// Wartungsagent: setzt konkrete Optimierungen in einem SEPARATEN Git-Zweig (eigener Worktree) um,
// testet dort, prüft dass bestehende Daten unverändert bleiben und übernimmt optional automatisch.
// Der laufende Stand wird erst bei Erfolg und nur per Merge verändert; Rückweg wird protokolliert.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const U = require('./util');
const llm = require('./llm');
const { openDb } = require('./db');

const FORBIDDEN = [/^data(\/|$)/, /^node_modules(\/|$)/, /^\.git(\/|$)/, /^src\/maintain\.js$/];

function git(cwd, args, opts = {}) {
  return execFileSync('git', ['-c', 'user.name=Wartungsagent', '-c', 'user.email=wartung@localhost', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
}

class Maintainer {
  constructor(db, opts = {}) {
    this.db = db;
    this.projectDir = opts.projectDir || path.resolve(__dirname, '..');
    this.repoRoot = git(this.projectDir, ['rev-parse', '--show-toplevel']);
    this.rel = path.relative(this.repoRoot, this.projectDir) || '.';
    this.testArgs = opts.testArgs || ['--disable-warning=ExperimentalWarning', '--test', '--test-concurrency=1', 'test/util_qa.test.js', 'test/dedupe.test.js', 'test/invoice.test.js', 'test/pipeline.test.js', 'test/sources.test.js', 'test/server.test.js', 'test/llm.test.js', 'test/golive.test.js', 'test/redaktion.test.js'];
    this.testTimeoutMs = opts.testTimeoutMs || 10 * 60 * 1000;
  }

  list() { return this.db.all('SELECT * FROM maintenance_log ORDER BY id DESC LIMIT 100'); }

  validateEdits(edits) {
    if (!Array.isArray(edits) || !edits.length) throw new Error('Keine Änderungen angegeben');
    return edits.map((e) => {
      const file = path.posix.normalize(String(e.file || '').replace(/\\/g, '/'));
      if (!file || file.startsWith('..') || path.isAbsolute(file) || FORBIDDEN.some((re) => re.test(file))) throw new Error(`Datei nicht erlaubt: ${e.file}`);
      if (typeof e.search !== 'string' || typeof e.replace !== 'string') throw new Error(`Änderung unvollständig: ${e.file}`);
      if (e.search === e.replace) throw new Error(`Änderung ohne Wirkung: ${e.file}`);
      return { file, search: e.search, replace: e.replace };
    });
  }

  liveCounts(dbfile) {
    const d = dbfile ? openDb(dbfile) : this.db;
    const q = (sql) => d.get(sql).n;
    const out = {
      firmen: q('SELECT COUNT(*) n FROM companies'), gesperrt: q("SELECT COUNT(*) n FROM companies WHERE contact_state<>'offen'"),
      auftraege: q('SELECT COUNT(*) n FROM orders'), rechnungen: q('SELECT COUNT(*) n FROM invoices'),
      rechnungsnummern: d.all('SELECT number FROM invoices ORDER BY id').map((r) => r.number).join(','),
    };
    if (dbfile) d.close();
    return out;
  }

  /** edits: [{file, search, replace}] – genau ein Treffer pro search. */
  apply({ title, reason, edits, autoMerge = false }) {
    const clean = this.validateEdits(edits);
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const branch = `wartung/${stamp}-${U.slug(title || 'optimierung').slice(0, 30)}`;
    const wt = path.join(this.projectDir, 'data', 'worktrees', branch.replace(/\//g, '_'));
    const rec = { ts: U.nowIso(), title: title || 'Optimierung', reason: reason || '', branch, base_commit: git(this.repoRoot, ['rev-parse', 'HEAD']), files: clean.map((e) => e.file), status: 'läuft', test_output: '', merge_commit: null, restore: null, data_check: null };
    const id = Number(this.db.run('INSERT INTO maintenance_log(ts,title,reason,branch,base_commit,status,files) VALUES(?,?,?,?,?,?,?)', rec.ts, rec.title, rec.reason, branch, rec.base_commit, 'läuft', JSON.stringify(rec.files)).lastInsertRowid);
    const finish = (status, extra = {}) => {
      this.db.run('UPDATE maintenance_log SET status=?, test_output=?, merge_commit=?, restore=?, data_check=? WHERE id=?', status, (extra.test_output ?? rec.test_output).slice(-6000), extra.merge_commit ?? rec.merge_commit, extra.restore ?? rec.restore, extra.data_check ? JSON.stringify(extra.data_check) : rec.data_check, id);
      return { id, status, branch, ...extra };
    };
    try {
      fs.mkdirSync(path.dirname(wt), { recursive: true });
      git(this.repoRoot, ['worktree', 'add', '-b', branch, wt, 'HEAD']);
    } catch (e) { return finish('fehlgeschlagen', { test_output: 'Worktree konnte nicht angelegt werden: ' + e.message }); }
    const wtProject = path.join(wt, this.rel);
    const cleanup = () => { try { git(this.repoRoot, ['worktree', 'remove', '--force', wt]); } catch { /* bleibt liegen, harmlos */ } };
    try {
      for (const e of clean) {
        const f = path.join(wtProject, e.file);
        if (!fs.existsSync(f)) throw new Error(`Datei existiert nicht: ${e.file}`);
        const src = fs.readFileSync(f, 'utf8');
        const n = src.split(e.search).length - 1;
        if (n !== 1) throw new Error(`«${e.search.slice(0, 50)}» kommt ${n}× in ${e.file} vor (genau 1× nötig)`);
        fs.writeFileSync(f, src.replace(e.search, () => e.replace));
      }
      const t = spawnSync(process.execPath, this.testArgs, { cwd: wtProject, encoding: 'utf8', timeout: this.testTimeoutMs, env: (() => { const e = { ...process.env, AGENCY_DB: '', AGENCY_MAINTAIN_NESTED: '1' }; delete e.NODE_TEST_CONTEXT; return e; })() });
      rec.test_output = `${t.stdout || ''}\n${t.stderr || ''}`.trim();
      if (t.status !== 0) { cleanup(); return finish('Tests fehlgeschlagen – nicht übernommen', { test_output: rec.test_output }); }

      // Datenprüfung: Kopie der echten Datenbank mit dem NEUEN Code öffnen; Firmen, Sperren, Rechnungen müssen gleich bleiben
      const before = this.liveCounts();
      const copy = path.join(os.tmpdir(), `agentur-check-${process.pid}-${Date.now()}.db`);
      this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      fs.copyFileSync(this.db.path, copy);
      const c = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'src/cli.js', 'selfcheck', '--db', copy], { cwd: wtProject, encoding: 'utf8', timeout: 60000 });
      for (const ext of ['', '-wal', '-shm']) fs.rmSync(copy + ext, { force: true });
      let after = null; try { after = JSON.parse(c.stdout.trim().split('\n').pop()); } catch { /* unten */ }
      const same = after && JSON.stringify(after) === JSON.stringify(before);
      const dataCheck = { before, after, gleich: !!same };
      if (!same) { cleanup(); return finish('Datenprüfung fehlgeschlagen – nicht übernommen', { test_output: rec.test_output + '\n' + (c.stderr || ''), data_check: dataCheck }); }

      git(wt, ['add', '-A', this.rel]);
      git(wt, ['commit', '-m', `Wartung: ${rec.title}\n\n${rec.reason}\n\nDateien: ${rec.files.join(', ')}`]);
      cleanup();
      const base = { test_output: rec.test_output, data_check: dataCheck };
      if (!autoMerge) return finish('bereit zur Übernahme', { ...base, restore: `Noch nicht übernommen. Verwerfen: git branch -D ${branch}` });
      return this.merge(id, base);
    } catch (e) {
      cleanup();
      return finish('fehlgeschlagen', { test_output: String(e.message) });
    }
  }

  /** Übernimmt einen fertig getesteten Zweig. Verweigert, wenn lokale, nicht gesicherte Änderungen betroffen sind. */
  merge(id, base = {}) {
    const row = this.db.get('SELECT * FROM maintenance_log WHERE id=?', id);
    if (!row) throw new Error('Wartungseintrag nicht gefunden');
    if (!/^bereit/.test(row.status) && !base.test_output && row.status !== 'bereit zur Übernahme') throw new Error('Nur getestete Zweige können übernommen werden');
    const files = JSON.parse(row.files || '[]').map((f) => path.posix.join(this.rel === '.' ? '' : this.rel, f));
    const dirty = git(this.repoRoot, ['status', '--porcelain', '--', ...files]);
    const upd = (status, extra = {}) => {
      this.db.run('UPDATE maintenance_log SET status=?, merge_commit=?, restore=?, test_output=COALESCE(?,test_output), data_check=COALESCE(?,data_check) WHERE id=?', status, extra.merge_commit ?? null, extra.restore ?? row.restore, base.test_output ? String(base.test_output).slice(-6000) : null, base.data_check ? JSON.stringify(base.data_check) : null, id);
      return { id, status, branch: row.branch, ...base, ...extra };
    };
    if (dirty) return upd('bereit zur Übernahme', { restore: `Nicht übernommen: lokale Änderungen in ${files.join(', ')}. Erst committen, dann: git merge --no-ff ${row.branch}` });
    try {
      git(this.repoRoot, ['merge', '--no-ff', '-m', `Wartung übernommen: ${row.title}`, row.branch]);
    } catch (e) { try { git(this.repoRoot, ['merge', '--abort']); } catch {} return upd('bereit zur Übernahme', { restore: 'Merge-Konflikt – nicht übernommen. Zweig bleibt: ' + row.branch }); }
    const merge_commit = git(this.repoRoot, ['rev-parse', 'HEAD']);
    return upd('übernommen', { merge_commit, restore: `Rückgängig machen (Daten bleiben unberührt): git revert -m 1 ${merge_commit}   –   oder kompletter Rücksprung: git reset --hard ${row.base_commit}` });
  }

  /** Vollautomatisch: Claude schlägt konkrete Änderungen vor (starkes Modell), wir testen, bei Fehlschlag 1 Nachbesserung. */
  async improve(goal, { autoMerge = false } = {}) {
    if (!llm.hasKey()) throw new Error('Für den automatischen Wartungsagenten wird ANTHROPIC_API_KEY benötigt. Konkrete Änderungen können Sie auch ohne Schlüssel als Patch-Datei einspielen (npm run maintain -- apply datei.json).');
    const files = ['src/profiles.js', 'src/audit.js', 'src/decision.js', 'src/mail.js', 'src/design.js', 'src/qa.js', 'src/pipeline.js'].map((f) => `### ${f}\n${fs.readFileSync(path.join(this.projectDir, f), 'utf8').slice(0, 14000)}`).join('\n\n');
    let feedback = ''; let last = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const r = await llm.ask(this.db, { task: 'wartung', tier: 'strong', maxTokens: 4000,
        system: 'Du bist Wartungsentwickler. Antworte NUR als JSON {"title":"..","reason":"..","edits":[{"file":"src/..","search":"exakter, einmaliger Originaltext","replace":"neuer Text"}]}. Kleine, gezielte Änderungen; bestehende Tests müssen weiter bestehen; keine Änderungen an Datenbank-Tabellen, die Daten löschen.',
        user: `Ziel: ${goal}\n${feedback}\nQuellcode:\n${files}` });
      const j = r && llm.extractJson(r.text);
      if (!j?.edits) return last || { status: 'fehlgeschlagen', test_output: 'Das Modell lieferte keinen verwertbaren Vorschlag.' };
      last = this.apply({ title: j.title || goal.slice(0, 60), reason: j.reason || goal, edits: j.edits, autoMerge });
      if (/übernommen|bereit/.test(last.status)) return last;
      feedback = `Der letzte Versuch scheiterte:\n${String(last.test_output).slice(-2500)}\nKorrigiere.`;
    }
    return last;
  }
}

module.exports = { Maintainer };
