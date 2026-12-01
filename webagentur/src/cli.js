#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { openDb, getSettings, setSettings } = require('./db');
const { createApp } = require('./server');
const { scanForWork, enqueue } = require('./pipeline');
const { seedDemo } = require('./demo');
const sources = require('./sources');
const U = require('./util');

const args = process.argv.slice(2);
const cmd = args[0] || 'serve';
const flag = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const PORT = Number(process.env.AGENCY_PORT || flag('port', 8787));

async function dailyRun(app) {
  const { db, pipeline } = app; const s = getSettings(db);
  const first = db.run('INSERT OR IGNORE INTO counters(name,value) VALUES(?,1)', `daily-${U.today()}`).changes > 0; // genau ein Durchlauf pro Tag, auch bei zwei Prozessen
  if (!first && !flag('force')) { console.log('Tagesdurchlauf heute schon erledigt.'); return null; }
  const dir = path.join(__dirname, '..', 'data', 'import');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => /\.csv$/i.test(x))) {
    const sum = sources.importCsv(db, fs.readFileSync(path.join(dir, f), 'utf8'), f, { limit: s.daily_limit });
    console.log(`CSV ${f}: ${sum.neu} neu, ${sum.zusammengefuehrt + sum.bereits_vorhanden} bekannt, ${sum.konflikt} Prüfung nötig`);
  }
  const h = U.sha([U.today(), s.place, s.radius_km, s.industries.join(',')].join('|'));
  enqueue(db, 'import_osm', 0, h, { priority: 1000 });
  scanForWork(db);
  const r = await pipeline.runPending();
  console.log('Durchlauf:', JSON.stringify(r));
  return r;
}

(async () => {
  if (cmd === 'selfcheck') {                    // vom Wartungsagenten genutzt: öffnet die DB mit dem NEUEN Code und zählt
    const f = flag('db'); const db = openDb(f);
    const q = (sql) => db.get(sql).n;
    console.log(JSON.stringify({ firmen: q('SELECT COUNT(*) n FROM companies'), gesperrt: q("SELECT COUNT(*) n FROM companies WHERE contact_state<>'offen'"), auftraege: q('SELECT COUNT(*) n FROM orders'), rechnungen: q('SELECT COUNT(*) n FROM invoices'), rechnungsnummern: db.all('SELECT number FROM invoices ORDER BY id').map((r) => r.number).join(',') }));
    return;
  }
  const db = openDb(flag('db'));
  const app = createApp(db, { port: PORT });
  if (cmd === 'serve') {
    const port = await app.listen(PORT);
    console.log(`Dashboard: http://localhost:${port}/`);
    const s = () => getSettings(db);
    setInterval(() => {                         // eingebauter Tagesplan (Zeit in Einstellungen, Zürcher Ortszeit)
      const now = new Date().toLocaleTimeString('sv-SE', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit' });
      if (now === s().daily_run_time && !app.pipeline.running) dailyRun(app).catch((e) => console.error('Tagesdurchlauf-Fehler:', e));
    }, 30_000).unref();
    app.pipeline.recoverStale(0);
    process.on('SIGINT', () => { app.pipeline.cancel(); setTimeout(() => process.exit(0), 300); });
  } else if (cmd === 'daily') { await dailyRun(app); }
  else if (cmd === 'redaktion') {   // öffentlich erreichbarer Mini-Server NUR für Redaktion + Feed
    const { createRedaktionServer } = require('./redaktion'); const r = createRedaktionServer(db); const rp = await r.listen(Number(process.env.AGENCY_REDAKTION_PORT || flag('port', 8788)));
    console.log(`Redaktion + Feed: http://0.0.0.0:${rp}/  (hinter HTTPS-Proxy betreiben; das Dashboard ist hier NICHT erreichbar)`);
  } else if (cmd === 'demo') {
    const port = await app.listen(PORT);
    const s0 = getSettings(db);
    if (!s0.sender_name) setSettings(db, { sender_name: 'Muster Webagentur (DEMO-Absender)', sender_company: 'Muster Webagentur', sender_street: 'Beispielstrasse 10', sender_zip_city: '6403 Küssnacht am Rigi', sender_email: 'hallo@webagentur-demo.invalid', sender_iban: 'CH00 0000 0000 0000 0000 0' });
    const seeded = seedDemo(db); scanForWork(db);
    const r = await app.pipeline.runPending();
    console.log('Demo-Durchlauf:', JSON.stringify(r), JSON.stringify(seeded.map((x) => x.action)));
    await app.close();
  } else if (cmd === 'import-csv') {
    const f = args[1]; if (!f) throw new Error('Aufruf: import-csv datei.csv');
    console.log(JSON.stringify(sources.importCsv(db, fs.readFileSync(f, 'utf8'), path.basename(f), { limit: Infinity })));
    scanForWork(db);
  } else if (cmd === 'maintain') {
    const { Maintainer } = require('./maintain');
    const m = new Maintainer(db);
    if (args[1] === 'apply') {
      const patch = JSON.parse(fs.readFileSync(args[2], 'utf8'));
      console.log(JSON.stringify(m.apply({ ...patch, autoMerge: !!patch.auto_merge || getSettings(db).auto_merge_maintenance }), null, 2));
    } else if (args[1] === 'improve') console.log(JSON.stringify(await m.improve(args.slice(2).join(' ')), null, 2));
    else console.log(JSON.stringify(m.list(), null, 2));
  } else { console.log('Befehle: serve | redaktion | daily | demo | import-csv <datei> | maintain [apply <patch.json> | improve <ziel>]'); }
})().catch((e) => { console.error(e.message); process.exit(1); });
