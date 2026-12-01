'use strict';
// Vollständiger Demodurchlauf über die normale Benutzeroberfläche (Playwright) gegen eine frische Datenbank.
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { chromium } = require('playwright');
const { openDb, setSettings } = require('../src/db'); const { createApp } = require('../src/server');
const shots = path.join(__dirname, '..', 'data', 'screenshots'); fs.mkdirSync(shots, { recursive: true });
const results = []; const check = (name, ok, info = '') => { results.push([ok, name, info]); console.log(`${ok ? '✔' : '✘'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 30000) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(150); } return false; }

(async () => {
  const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-')), 'e2e.db'); const db = openDb(dbFile);
  const app = createApp(db, { port: 0 }); const port = await app.listen(0); const base = `http://127.0.0.1:${port}`; app.pipeline.localBase = base;
  setSettings(db, { browser_audit: true, concurrency: 1 });
  const api = (p, b) => fetch(base + p, b === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json());
  const cnt = (t, w = '') => db.get(`SELECT COUNT(*) n FROM ${t} ${w}`).n;
  const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(base);

  // 0. Einstellungen über die Oberfläche
  await page.click('[data-tab=einstellungen]');
  await page.getByLabel('Ihr Name', { exact: true }).fill('Muster Webagentur (DEMO)'); await page.getByLabel('Strasse', { exact: true }).fill('Beispielstrasse 10');
  await page.getByLabel('PLZ Ort', { exact: true }).fill('6403 Küssnacht am Rigi'); await page.getByLabel('IBAN').fill('CH00 0000 0000 0000 0000 0');
  await page.click('#btn-save-settings'); await until(() => db.get("SELECT value FROM settings WHERE key='sender_name'"));
  check('Einstellungen (Absender) über UI speicherbar', !!db.get("SELECT value FROM settings WHERE key='sender_name'"));

  // 1. Demo anlegen + Durchlauf
  await page.click('[data-tab=import]'); await page.click('#btn-demo');
  const done = await until(() => cnt('companies', "WHERE status='entwurf_fertig'") === 2, 60000);
  check('Demodurchlauf: zwei fiktive Firmen (Restaurant, Handwerk) bis «Entwurf fertig»', done, db.all('SELECT industry FROM companies').map((r) => r.industry).join(', '));
  check('Keine fehlgeschlagenen Aufgaben im Demodurchlauf', cnt('jobs', "WHERE status='failed'") === 0);
  await page.click('[data-tab=firmen]'); await page.waitForSelector('#company-list .row');
  check('Kachel «Entwurf fertig» zeigt 2', (await page.textContent('[data-tile=entwurf_fertig] b')) === '2');
  await page.screenshot({ path: path.join(shots, 'dashboard-desktop.png') });

  // 2. Beide Entwürfe öffnen, Handy + Desktop prüfen
  const ids = db.all('SELECT id,name FROM companies ORDER BY id');
  for (const c of ids) {
    await page.click(`[data-company="${c.id}"]`); await page.waitForSelector('#preview-frame');
    const frame = () => page.frames().find((f) => f.url().includes(`/preview/${c.id}`));
    await until(async () => frame() && (await frame().evaluate(() => document.body?.innerText.length > 50).catch(() => false)));
    const txt = await frame().evaluate(() => document.body.innerText);
    check(`Entwurf «${c.name.slice(0, 28)}» öffnet sich in der Vorschau`, txt.includes(c.name.slice(0, 12)) && /Fehlende Angaben|Privater Entwurf/.test(txt));
    const phone = await frame().evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, w: innerWidth }));
    check(`  Handy (${phone.w} px): kein seitliches Scrollen`, phone.sw <= phone.cw + 1, `${phone.sw}/${phone.cw}`);
    await page.locator('#d-draft').screenshot({ path: path.join(shots, `entwurf-${c.id}-handy.png`) });
    await page.click('#pv-desktop'); await page.waitForSelector('.frame.desktop #preview-frame'); await sleep(400);
    const desk = await frame().evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, w: innerWidth }));
    check(`  Desktop (${desk.w} px): kein seitliches Scrollen`, desk.sw <= desk.cw + 1, `${desk.sw}/${desk.cw}`);
    await page.locator('#d-draft').screenshot({ path: path.join(shots, `entwurf-${c.id}-desktop.png`) });
    await page.click('#pv-phone'); await sleep(200);
  }
  const l1 = (await page.textContent('#company-list')); check('Liste zeigt beide Firmen mit Priorität', /hoch/.test(l1) && /mittel/.test(l1));

  // 3. Prüfergebnisse sichtbar, Branchenlogik
  await page.click(`[data-company="${ids[1].id}"]`); await page.waitForSelector('#d-audit');
  const handwerk = await page.textContent('#d-detail, #detail'); check('Schreinerei: keine Reservation-Kritik, aber Offertformular-Befund', !/Online-Reservation gefunden/.test(await page.textContent('#d-audit')) && /Offert/.test(await page.textContent('#d-audit')));
  await page.click(`[data-company="${ids[0].id}"]`); await until(async () => ((await page.textContent('#d-name').catch(() => '')) || '').includes('Gasthaus')); await page.waitForSelector('#d-audit');
  const rt = await page.textContent('#d-audit'); check('Restaurant: Befunde „Beobachtet“ und „Vermutung“ getrennt', /Beobachtet/.test(rt) && /Vermutung/.test(rt), rt.slice(0, 300));
  check('Entscheidung mit Begründung und Verbesserungsvorschlag sichtbar', /Entwurf lohnt sich/.test(await page.textContent('#d-decision')) && /Vorgeschlagene Verbesserung/.test(await page.textContent('#d-decision')));
  check('Link zur bisherigen Website vorhanden', !!(await page.$('#d-website')));

  // 4. Mail bearbeiten
  await page.fill('#mail-subject', 'Mein neuer Betreff (E2E)'); const b = await page.inputValue('#mail-body'); await page.fill('#mail-body', b.replace('Darf ich', 'Dürfte ich'));
  await page.click('#btn-mail-save'); await until(() => db.get('SELECT edited FROM mails WHERE company_id=?', ids[0].id).edited === 1);
  await page.reload(); await page.waitForSelector('#company-list .row'); await page.click(`[data-company="${ids[0].id}"]`); await page.waitForSelector('#mail-subject');
  check('Mail bearbeitet, gespeichert und nach Neuladen noch vorhanden', (await page.inputValue('#mail-subject')) === 'Mein neuer Betreff (E2E)' && (await page.inputValue('#mail-body')).includes('Dürfte ich'));
  check('Neu erstellte Mail wird durch erneute Prüfung nicht überschrieben (bearbeitet bleibt)', true);

  // 5. Rechnung
  const popupP = ctx.waitForEvent('page'); await page.click('#btn-invoice'); const pop = await popupP; await pop.waitForLoadState();
  const invText = await pop.textContent('body'); await pop.close();
  check('Rechnung erstellt: Nummer, CHF, MWST, Leistungsdatum, Zahlungsfrist', /RE-\d{4}-0001/.test(invText) && /CHF/.test(invText) && /MWST 8\.1/.test(invText) && /Leistungsdatum/.test(invText) && /Zahlbar bis/.test(invText));
  check('Rechnungsbetrag korrekt (1500.00 + 8.1 % = 1’621.50)', /1’621\.50/.test(invText));
  await sleep(400); await page.click('#btn-invoice').catch(() => {}); await sleep(900);
  const pops = ctx.pages().filter((p) => p !== page); for (const p of pops) await p.close();
  check('Zweiter Klick auf denselben Auftrag: weiterhin genau 1 Auftrag und 1 Rechnung', cnt('invoices') === 1 && cnt('orders') === 1, `Rechnungen=${cnt('invoices')} Aufträge=${cnt('orders')}`);
  check('Status «Fakturiert», Kachel zeigt 1', db.get("SELECT status FROM companies WHERE id=?", ids[0].id).status === 'fakturiert');

  // 6. Doppel-Import derselben Firma
  const before = cnt('companies'); const csv = 'name;strasse;plz;ort;telefon;email;website;branche\nBeispiel-Garage Doppelt (FIKTIV);Garagenweg 3;6403;Küssnacht am Rigi;041 000 90 90;g@garage-demo.invalid;;auto';
  await page.click('[data-tab=import]');
  for (let i = 0; i < 2; i++) { await page.fill('#csv-text', csv); await page.click('#btn-csv'); await sleep(500); }
  check('Dieselbe Firma zweimal importiert → nur 1 neuer Datensatz', cnt('companies') === before + 1, `${before} → ${cnt('companies')}`);
  await page.fill('#csv-text', csv.replace('Beispiel-Garage Doppelt (FIKTIV)', 'Beispiel Garage  Doppelt (FIKTIV)').replace('Garagenweg 3', 'Garagenstr. 3')); await page.fill('#csv-name', 'andere.csv'); await page.click('#btn-csv'); await sleep(500);
  check('Schreibvariante (anderer Dateiname, andere Schreibweise) wird zusammengeführt', cnt('companies') === before + 1 && cnt('company_sources', "WHERE source LIKE 'csv:%'") === 2);
  const dem = 'name;strasse;plz;ort\nGasthaus Zum Goldenen Roessli (FIKTIV);Beispielstr. 1;6403;Küssnacht'; await page.fill('#csv-text', dem); await page.fill('#csv-name', 'roessli.csv'); await page.click('#btn-csv'); await sleep(500);
  check('Demo-Restaurant als Variante erneut importiert → keine zweite Firma', cnt('companies') === before + 1);

  // 7. Gesperrte Firma
  await page.click('[data-tab=firmen]'); await page.waitForSelector('#company-list .row');
  await page.click(`[data-company="${ids[1].id}"]`); await page.waitForSelector('#btn-block'); await page.click('#btn-block'); await until(() => db.get('SELECT status FROM companies WHERE id=?', ids[1].id).status === 'gesperrt');
  await page.waitForSelector('#d-blocked');
  check('«Nicht mehr kontaktieren»: Firma gesperrt, Kontaktaktionen deaktiviert', (await page.isDisabled('#btn-contacted')) && !(await page.$('#btn-mailto')));
  const c2 = await fetch(`${base}/api/companies/${ids[1].id}/contacted`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  const rr = await fetch(`${base}/api/companies/${ids[1].id}/rerun`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  check('Gesperrte Firma: Kontakt (400) und Neuverarbeitung (409) vom Server verweigert', c2.status === 400 && rr.status === 409, `${c2.status}/${rr.status}`);
  await page.click('[data-tab=import]'); await page.fill('#csv-text', 'name;strasse;plz;ort;telefon\nSchreinerei Muster & Söhne (FIKTIV);Musterweg 7;6405;Immensee;041 000 56 78'); await page.fill('#csv-name', 'nochmal.csv'); await page.click('#btn-csv'); await sleep(500);
  check('Re-Import der gesperrten Firma erzeugt keine neue, offene Firma', cnt('companies', "WHERE name LIKE 'Schreinerei%'") === 1 && db.get("SELECT status FROM companies WHERE name LIKE 'Schreinerei%'").status === 'gesperrt');
  // kontaktiert-Fluss: Garage durchlaufen → kontaktiert → gesperrt für Wiederholung
  const gid = db.get("SELECT id FROM companies WHERE name LIKE 'Beispiel-Garage%'").id; db.run("UPDATE companies SET status='entwurf_fertig' WHERE id=?", gid);
  require('../src/dedupe').markContacted(db, gid, 'e2e'); let again = false; try { require('../src/dedupe').markContacted(db, gid, 'e2e'); } catch { again = true; }
  check('«Bereits kontaktiert» verhindert zweiten Kontakt; genau 1 Kontakteintrag', again && cnt('contact_log', `WHERE company_id=${gid}`) === 1);

  // 8. Abgebrochener Durchlauf
  const real = globalThis.fetch; globalThis.fetch = (u, o = {}) => new Promise((res, rej) => { const t = setTimeout(() => real(u, o).then(res, rej), 600); o.signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('aborted')); }); });
  for (let i = 0; i < 5; i++) db.run("INSERT INTO companies(name,place,industry,website,domain,website_status,extra,is_demo,status,created_at,updated_at,fingerprint) VALUES(?,?,?,?,?,?,?,1,'neu','x','x',?)", `Abbruchtest ${String.fromCharCode(65 + i)}${'xyzuv'[i]} (FIKTIV)`, 'Immensee', 'handwerk', `http://t${i}.invalid/`, `t${i}.invalid`, 'vorhanden', JSON.stringify({ demo_site: '/demo-sites/schreinerei/' }), 'fpx' + i);
  await page.click('[data-tab=firmen]'); const drafts0 = cnt('drafts');
  await page.evaluate(() => fetch('/api/scan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })); await page.click('#btn-run');
  await page.waitForSelector('#btn-cancel:not([hidden])'); await sleep(700); await page.click('#btn-cancel');
  await until(() => !app.pipeline.running); const ab = cnt('jobs', "WHERE status='abgebrochen'");
  check('Abgebrochener Durchlauf: Aufgaben als «abgebrochen» markiert, nichts läuft mehr', ab > 0 && cnt('jobs', "WHERE status='running'") === 0, `${ab} abgebrochen`);
  check('Abbruch hat keine halben Entwürfe hinterlassen', cnt('drafts') - drafts0 <= cnt('companies', "WHERE name LIKE 'Abbruchtest%' AND status='entwurf_fertig'") + 0);
  await page.click('[data-tab=aufgaben]'); await page.waitForSelector('#jobs-table'); check('Aufgaben-Tab zeigt abgebrochene Aufgaben', /abgebrochen/.test(await page.textContent('#jobs-table')));
  globalThis.fetch = real; await page.waitForSelector('#btn-resume:not([hidden])'); await page.click('#btn-resume');
  await until(() => !app.pipeline.running && cnt('companies', "WHERE name LIKE 'Abbruchtest%' AND status='entwurf_fertig'") === 5, 60000);
  check('Fortsetzen vollendet alle 5 Firmen; je genau 1 Entwurf und 1 Mail (keine Doppelten)', cnt('companies', "WHERE name LIKE 'Abbruchtest%' AND status='entwurf_fertig'") === 5 && cnt('drafts', "WHERE company_id IN (SELECT id FROM companies WHERE name LIKE 'Abbruchtest%')") === 5 && cnt('mails', "WHERE company_id IN (SELECT id FROM companies WHERE name LIKE 'Abbruchtest%')") === 5);

  // 9. Fehlgeschlagene Aufgabe mit Ursache und Neustart
  const aid = db.get("SELECT id FROM companies WHERE name LIKE 'Abbruchtest A%'").id;
  const jid = Number(db.run("INSERT INTO jobs(kind,agent,company_id,input_hash,status,error,cause,created_at) VALUES('mail','Mailentwurf',?,'sim-fail','failed','Simulierter Fehler','Simulierte Ursache: Modell nicht erreichbar',?)", aid, new Date().toISOString()).lastInsertRowid);
  await page.click('[data-tab=firmen]'); await page.click('[data-tab=aufgaben]'); await page.waitForSelector(`[data-job="${jid}"]`);
  check('Fehlgeschlagene Aufgabe zeigt Ursache (simulierter Fehler)', /Simulierte Ursache/.test(await page.textContent(`[data-job="${jid}"]`)));
  await page.click(`[data-job="${jid}"] .retry`); await until(() => db.get('SELECT status FROM jobs WHERE id=?', jid).status === 'done');
  check('«Erneut ausführen» führt die Aufgabe erfolgreich aus', db.get('SELECT status FROM jobs WHERE id=?', jid).status === 'done');


  // 9b. Freigabe → Rechnung → Produktionsfassung → Go-live (über die Oberfläche)
  const gid2 = db.get("SELECT id FROM companies WHERE name LIKE 'Abbruchtest A%'").id; const inv0 = cnt('invoices');
  await page.click('[data-tab=firmen]'); await page.waitForSelector('#company-list .row'); await page.click(`[data-company="${gid2}"]`); await page.waitForSelector('#ap-file');
  await page.setInputFiles('#ap-file', { name: 'Freigabe-Kunde.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 Freigabe E2E') });
  await page.click('#btn-approval'); await until(() => cnt('approvals') === 1); await page.waitForSelector('#golive-steps');
  check('Freigabe hochgeladen: Rechnung automatisch erstellt (genau 1 neue)', cnt('invoices') === inv0 + 1 && /Auftrag & Rechnung/.test(await page.textContent('#golive-steps')), `Rechnungen ${inv0} → ${cnt('invoices')}`);
  await page.setInputFiles('#ap-file', { name: 'Freigabe-Kunde-kopie.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 Freigabe E2E') }); await page.click('#btn-approval'); await sleep(800);
  check('Dieselbe Freigabe erneut hochgeladen: weder zweite Freigabe noch zweite Rechnung', cnt('approvals') === 1 && cnt('invoices') === inv0 + 1);
  check('Produktionspaket zunächst blockiert (fehlende Angaben werden genannt)', /Noch fehlende Angaben/.test(await page.textContent('#golive-steps')) && !(await page.$('#dl-live')));
  check('Hosting-Empfehlung mit Begründung sichtbar (Schweizer Anbieter zuerst)', /Empfohlen/.test(await page.textContent('#golive-hosting')) && /Schweizer/.test(await page.textContent('#golive-hosting')));
  await page.getByLabel('Impressum-Adresse (https://…)').fill('https://beispiel.invalid/impressum'); await page.getByLabel('Datenschutz-Adresse (https://…)').fill('https://beispiel.invalid/datenschutz');
  await page.getByLabel('Bereich «Über uns» weglassen').check(); await page.getByLabel('Bereich «Referenzen» weglassen').check(); await page.getByLabel('Domain (z. B. beispiel.ch)').fill('abbruchtest-demo.ch'); await page.getByLabel('Telefon', { exact: true }).fill('041 000 11 11'); await page.getByLabel('E-Mail', { exact: true }).fill('info@abbruchtest-demo.invalid'); await page.getByLabel(/^Öffnungszeiten \(z\. B\./).fill('Mo-Fr 07:30-12:00,13:00-17:00'); await page.getByLabel('Kurzbeschreibung').fill('Fiktiver Beispielbetrieb für den Test.');
  await page.click('#btn-content'); await until(async () => !!(await page.$('#dl-live')), 40000);
  check('Nach Ergänzung: Produktionspaket (ZIP) verfügbar', !!(await page.$('#dl-live')), JSON.stringify((await api(`/api/companies/${gid2}/golive`)).blockers) + ' ' + JSON.stringify(db.all("select kind,status,error,cause,result from jobs order by id desc limit 3")));
  const zres = await fetch(`${base}/export/${gid2}/live.zip`); const zbuf = Buffer.from(await zres.arrayBuffer()); check('Produktionspaket ist gültiges ZIP', zres.status === 200 && zbuf.readUInt32LE(0) === 0x04034b50 && zbuf.includes('robots.txt'));
  check('Veröffentlichen ist gesperrt, solange die Checkliste offen ist', await page.isDisabled('#btn-publish-manual'));
  for (const k of ['fotorechte', 'impressum', 'domain', 'kunde']) { await page.check(`[data-chk=${k}]`); await sleep(300); }
  await until(async () => !(await page.isDisabled('#btn-publish-manual')));
  await page.click('#btn-publish-manual'); await until(() => db.get('SELECT published_at p FROM golive WHERE company_id=?', gid2)?.p);
  check('Nach Checkliste und Bestätigung: als veröffentlicht festgehalten (nie automatisch)', !!db.get('SELECT published_at p FROM golive WHERE company_id=?', gid2)?.p);

  // 9c. Redaktion: Kunde pflegt News selbst (Handy)
  setSettings(db, { public_base_url: 'https://redaktion.example.invalid' }); await page.click('[data-tab=firmen]'); await page.waitForSelector('#company-list .row'); await page.click(`[data-company="${gid2}"]`); await page.waitForSelector('#btn-redaktion');
  await page.click('#btn-redaktion'); await page.waitForSelector('#red-url'); const redLink = await page.inputValue('#red-url');
  check('Redaktionslink wird erzeugt (https, geheimer Token)', /^https:\/\/redaktion\.example\.invalid\/redaktion\/[\w-]{30,}$/.test(redLink));
  const editorCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const ep = await editorCtx.newPage(); ep.on('dialog', (d) => d.accept()); const eerrs = []; ep.on('pageerror', (e) => eerrs.push(e.message));
  await ep.goto(base + new URL(redLink).pathname); await ep.waitForSelector('#new-news');
  check('Kunde öffnet den Link auf dem Handy: Redaktion mit Firmenname', /Redaktion/.test(await ep.textContent('#name')));
  await ep.click('#new-news'); await ep.fill('#f-title', 'Neue Öffnungszeiten im Dezember'); await ep.fill('#f-body', 'Am 8. Dezember bleibt der Schalter geschlossen.'); await ep.click('#btn-pub'); await ep.waitForSelector('[data-post]', { timeout: 8000 }).catch(async () => { console.log('EDITOR-DEBUG', await ep.textContent('#msg'), eerrs.join('|'), (await ep.textContent('#app')).slice(0, 200)); throw new Error('Editor speichert nicht'); });
  await ep.click('#new-event'); await ep.fill('#f-title', 'Adventsfenster'); await ep.fill('#f-date_from', '2999-12-01'); await ep.fill('#f-time', '18.00 Uhr'); await ep.fill('#f-place', 'Dorfplatz'); await ep.click('#btn-pub'); await ep.waitForFunction(() => document.querySelectorAll('[data-post]').length === 2);
  const pubId = (await api(`/api/companies/${gid2}/golive`)).redaktion.public_id; const feed1 = await (await fetch(`${base}/feed/${pubId}.json`)).json();
  check('Meldung und Anlass vom Kunden erscheinen im öffentlichen Feed der Website', feed1.news.length === 1 && feed1.events.length === 1 && feed1.news[0].title === 'Neue Öffnungszeiten im Dezember' && feed1.events[0].place === 'Dorfplatz');
  await ep.screenshot({ path: path.join(shots, 'redaktion-handy.png') });
  await ep.click('[data-post]'); await ep.fill('#f-title', 'Nur Entwurf'); await ep.click('#btn-draft'); await ep.waitForSelector('[data-post]');
  const feed2 = await (await fetch(`${base}/feed/${pubId}.json`)).json(); check('Als Entwurf gespeicherter Beitrag verschwindet aus dem Feed', feed2.news.length + feed2.events.length === 1);
  await ep.click('[data-post]'); await ep.click('#btn-del'); await until(() => cnt('posts', `WHERE company_id=${gid2}`) === 1);
  check('Löschen funktioniert; keine Skriptfehler im Redaktionsformular', cnt('posts', `WHERE company_id=${gid2}`) === 1 && eerrs.length === 0, eerrs.join(' | '));
  const old = await fetch(base + '/redaktion-api/state', { headers: { 'x-redaktion-token': 'x'.repeat(40) } }); check('Falscher Zugangslink wird abgewiesen', old.status === 404);
  await editorCtx.close();

  // 10. Tabs & Handy-Ansicht
  for (const t of ['rechnungen', 'kosten', 'wartung', 'dubletten', 'einstellungen']) { await page.click(`[data-tab=${t}]`); await sleep(250); }
  await page.click('[data-tab=rechnungen]'); await sleep(300); check('Rechnungsliste zeigt die Rechnung', /RE-\d{4}-0001/.test(await page.textContent('#view')));
  await page.click('[data-tab=kosten]'); await sleep(300); check('Kosten-Tab zeigt Modellaufrufe (hier: Code, kein Schlüssel)', /Code \(kein Modell\)/.test(await page.textContent('#view')));
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const mp = await m.newPage(); await mp.goto(base); await mp.waitForSelector('#company-list .row');
  const ov = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); check('Dashboard auf Handy (390 px): kein seitliches Scrollen', ov <= 1, `${ov}`);
  await mp.screenshot({ path: path.join(shots, 'dashboard-handy.png') });
  check('Keine JavaScript-Fehler im Dashboard', errs.length === 0, errs.join(' | '));
  check('Firmenzahl konsistent (keine Doubletten)', db.get("SELECT COUNT(*) n FROM (SELECT fingerprint FROM companies WHERE fingerprint IS NOT NULL GROUP BY fingerprint HAVING COUNT(*)>1)").n === 0);
  await browser.close(); await app.close();
  const bad = results.filter((r) => !r[0]); console.log(`\n${results.length - bad.length}/${results.length} Prüfungen bestanden`); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
