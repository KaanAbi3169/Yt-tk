'use strict';
// Design-Agent (Code-Teil): macht aus belegten Firmenangaben + Design-Brief eine eigenständige, responsive Seite.
// Nichts wird erfunden: Fehlendes wird gelb markiert und unten aufgelistet. Alle Eingaben werden maskiert.
const { esc, sha, chf } = require('./util');
const { profileOf } = require('./profiles');

const PALETTES = {
  warm:   { bg: '#fbf6ef', surface: '#ffffff', ink: '#2b1d14', muted: '#6b5a4d', accent: '#9c2f2f', accentInk: '#ffffff', line: '#e6d9c8' },
  olive:  { bg: '#f6f5ee', surface: '#ffffff', ink: '#1f2a1b', muted: '#586153', accent: '#4f6b2f', accentInk: '#ffffff', line: '#dcdcc8' },
  night:  { bg: '#17130f', surface: '#221c16', ink: '#f3eadf', muted: '#c4b3a0', accent: '#e0a458', accentInk: '#1a1208', line: '#3a3026' },
  stahl:  { bg: '#f4f4f2', surface: '#ffffff', ink: '#1b1f23', muted: '#58606a', accent: '#c2410c', accentInk: '#ffffff', line: '#dcdcd6' },
  blau:   { bg: '#eef2f5', surface: '#ffffff', ink: '#10212e', muted: '#4f6272', accent: '#0f5e8c', accentInk: '#ffffff', line: '#d3dde5' },
  holz:   { bg: '#f7f3ea', surface: '#fffdf8', ink: '#2a2418', muted: '#6a5f49', accent: '#7a5200', accentInk: '#ffffff', line: '#e3d9c2' },
  rose:   { bg: '#fbf7f6', surface: '#ffffff', ink: '#2a2327', muted: '#6e6066', accent: '#a23a5f', accentInk: '#ffffff', line: '#eadfe2' },
  sand:   { bg: '#f3f1ec', surface: '#ffffff', ink: '#1d1d1d', muted: '#5a5a55', accent: '#1d1d1d', accentInk: '#ffffff', line: '#dcd9d0' },
  salbei: { bg: '#eef5f3', surface: '#ffffff', ink: '#17302b', muted: '#4a655f', accent: '#1f6b5c', accentInk: '#ffffff', line: '#d0e1dc' },
  klar:   { bg: '#f3f8fb', surface: '#ffffff', ink: '#12293a', muted: '#4c6173', accent: '#1f6f9e', accentInk: '#ffffff', line: '#d5e3ec' },
  moos:   { bg: '#f4f8f5', surface: '#ffffff', ink: '#17301f', muted: '#4d6555', accent: '#2f7a4a', accentInk: '#ffffff', line: '#d6e5da' },
  indigo: { bg: '#f6f6fb', surface: '#ffffff', ink: '#1c1f3a', muted: '#555a80', accent: '#4a4fb0', accentInk: '#ffffff', line: '#dedff0' },
};
const PALETTE_BY_INDUSTRY = {
  restaurant: ['warm', 'olive', 'night'], baeckerei: ['holz', 'warm', 'rose'], handwerk: ['stahl', 'blau', 'holz'], auto: ['stahl', 'blau', 'night'],
  coiffeur: ['rose', 'sand', 'salbei'], gesundheit: ['klar', 'moos', 'indigo'], hotel: ['olive', 'klar', 'sand'], laden: ['sand', 'indigo', 'moos'], dienstleistung: ['blau', 'indigo', 'salbei'],
};
const FONTS = {
  serif: { head: "Georgia, 'Times New Roman', serif", body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  humanist: { head: "'Gill Sans', 'Trebuchet MS', Calibri, sans-serif", body: "'Gill Sans', Calibri, 'Segoe UI', sans-serif" },
  geometric: { head: "'Avenir Next', Avenir, Montserrat, 'Segoe UI', sans-serif", body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  slab: { head: "Rockwell, 'Roboto Slab', Georgia, serif", body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
};
const ENUMS = { palette: Object.keys(PALETTES), font: Object.keys(FONTS), hero: ['split', 'center', 'bar'], radius: ['sharp', 'soft', 'round'] };

function seedInt(s) { return parseInt(sha(s, 8), 16); }
function codeBrief(company) {
  const seed = seedInt(company.name + '|' + (company.place || '') + '|' + company.industry);
  const pal = PALETTE_BY_INDUSTRY[company.industry] || PALETTE_BY_INDUSTRY.dienstleistung;
  const fontsByInd = { restaurant: ['serif', 'humanist'], baeckerei: ['serif', 'slab'], handwerk: ['slab', 'geometric'], auto: ['geometric', 'slab'], coiffeur: ['serif', 'geometric'], gesundheit: ['humanist', 'geometric'], hotel: ['serif', 'humanist'], laden: ['humanist', 'geometric'], dienstleistung: ['geometric', 'humanist'] };
  const f = fontsByInd[company.industry] || fontsByInd.dienstleistung;
  return { palette: pal[seed % pal.length], font: f[(seed >>> 3) % f.length], hero: ENUMS.hero[(seed >>> 5) % 3], radius: ENUMS.radius[(seed >>> 7) % 3], source: 'code' };
}
function validateBrief(b, fallback) {
  const out = { ...fallback };
  for (const k of Object.keys(ENUMS)) if (b && ENUMS[k].includes(b[k])) out[k] = b[k];
  out.source = b ? 'claude' : fallback.source;
  return out;
}

// ---------- Öffnungszeiten ----------
const DAYMAP = { Mo: 'Mo', Tu: 'Di', We: 'Mi', Th: 'Do', Fr: 'Fr', Sa: 'Sa', Su: 'So', Di: 'Di', Mi: 'Mi', Do: 'Do', So: 'So', PH: 'Feiertage' };
function parseHours(str) {
  if (!str) return null;
  const rules = String(str).split(/;|\n/).map((s) => s.trim()).filter(Boolean);
  const rows = [];
  for (const r of rules) {
    const m = r.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su|Di|Mi|Do|So|PH)(?:\s*[-–,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su|Di|Mi|Do|So|PH))*)\s*:?\s*(.*)$/);
    if (!m) return { raw: String(str), rows: null };
    const days = m[1].replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|Di|Mi|Do|So|PH)\b/g, (d) => DAYMAP[d]).replace(/\s*-\s*/g, '–');
    const times = /off|geschlossen|closed|ruhetag/i.test(m[2]) ? 'geschlossen' : m[2].replace(/-/g, '–').replace(/,\s*/g, ', ');
    rows.push({ days, times: times || 'geschlossen' });
  }
  return { raw: String(str), rows };
}

// ---------- Rendering ----------
function render(company, facts, brief) {
  const prof = profileOf(company.industry);
  const P = PALETTES[brief.palette], F = FONTS[brief.font];
  const R = { sharp: '2px', soft: '10px', round: '22px' }[brief.radius];
  const missing = [];
  const ph = (label) => { missing.push(label); return `<mark class="fehlt">[${esc(label)} fehlt]</mark>`; };
  const name = esc(company.name);
  const place = esc(company.place || '');
  const tel = company.phone ? String(company.phone).replace(/[^\d+]/g, '') : '';
  const addr = [company.street, [company.zip, company.place].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const mapUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([company.name, addr].filter(Boolean).join(' '));
  const hours = parseHours(company.opening_hours);
  const extra = facts.extra || {};
  const ctaHref = '#anfrage';

  const hoursBlock = (cls = '') => {
    if (!hours) return `<div class="hours ${cls}"><h3>Öffnungszeiten</h3><p>${ph('Öffnungszeiten')}</p></div>`;
    if (!hours.rows) return `<div class="hours ${cls}"><h3>Öffnungszeiten</h3><p>${esc(hours.raw)}</p></div>`;
    return `<div class="hours ${cls}"><h3>Öffnungszeiten</h3><table>${hours.rows.map((r) => `<tr data-days="${esc(r.days)}"><th>${esc(r.days)}</th><td>${esc(r.times)}</td></tr>`).join('')}</table></div>`;
  };
  const contactLines = () => `<ul class="contact">
    <li><strong>Adresse</strong> ${addr ? `<a href="${esc(mapUrl)}" target="_blank" rel="noopener">${esc(addr)}</a>` : ph('Adresse')}</li>
    <li><strong>Telefon</strong> ${tel ? `<a href="tel:${esc(tel)}">${esc(company.phone)}</a>` : ph('Telefonnummer')}</li>
    <li><strong>E-Mail</strong> ${company.email ? `<a href="mailto:${esc(company.email)}">${esc(company.email)}</a>` : ph('E-Mail-Adresse')}</li></ul>`;
  const field = (l, n, t = 'text', req = true) => `<label>${l}<input name="${n}" type="${t}"${req ? ' required' : ''}></label>`;
  const form = (title, fields, btn, note) => `<section id="anfrage" class="sec form"><h2>${esc(title)}</h2>
    ${company.email ? `<form action="mailto:${esc(company.email)}" method="post" enctype="text/plain">${fields}<button class="btn" type="submit">${esc(btn)}</button></form>` : `<p>${ph('E-Mail-Adresse für das Formular')}</p>`}
    <p class="small">${esc(note || 'Die Anfrage öffnet Ihr E-Mail-Programm. Für die Veröffentlichung wird ein Formular-Dienst angebunden.')}</p></section>`;
  const svc = facts.services && facts.services.length ? facts.services : (Array.isArray(extra.services) ? extra.services : []);
  const description = extra.description ? `<p class="lead">${esc(extra.description)}</p>` : `<p class="lead">${ph('Kurzbeschreibung des Betriebs')}</p>`;

  const heroSub = `${esc(prof.label)} in ${place || ph('Ort')}`;
  const ctas = `<p class="ctas"><a class="btn" href="${ctaHref}">${esc(prof.cta)}</a>${tel ? ` <a class="btn ghost" href="tel:${esc(tel)}">Anrufen</a>` : ''}</p>`;
  const hero = {
    split: `<header class="hero hero-split"><div class="wrap"><div><p class="kicker">${heroSub}</p><h1>${name}</h1>${description}${ctas}</div><aside class="card">${hoursBlock('mini')}${tel ? `<p><a class="tel" href="tel:${esc(tel)}">${esc(company.phone)}</a></p>` : `<p>${ph('Telefonnummer')}</p>`}</aside></div></header>`,
    center: `<header class="hero hero-center"><div class="wrap"><p class="kicker">${heroSub}</p><h1>${name}</h1>${description}${ctas}</div></header>`,
    bar: `<header class="hero hero-bar"><div class="wrap"><h1>${name}</h1><p class="kicker">${heroSub}</p></div><div class="bar"><div class="wrap">${description}${ctas}</div></div></header>`,
  }[brief.hero];

  const S = {};
  S.menu = () => {
    const menu = Array.isArray(extra.menu) ? extra.menu : null;
    if (!menu) return `<section id="karte" class="sec menu"><h2>Speisekarte</h2><div class="cols"><div><h3>Vorspeisen</h3><p>${ph('Gerichte und Preise')}</p></div><div><h3>Hauptgänge</h3><p>${ph('Gerichte und Preise')}</p></div><div><h3>Desserts</h3><p>${ph('Gerichte und Preise')}</p></div></div></section>`;
    return `<section id="karte" class="sec menu"><h2>Speisekarte</h2><div class="cols">${menu.map((c) => `<div><h3>${esc(c.title)}</h3><ul class="dishes">${(c.items || []).map((i) => `<li><span class="dn">${esc(i.name)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><span class="dp">${i.price != null ? esc(i.price) : ph('Preis')}</span></li>`).join('')}</ul></div>`).join('')}</div></section>`;
  };
  S.hoursAndForm = () => `<section id="zeiten" class="sec split2">${hoursBlock()}<div id="anfrage-box">${form('Tisch reservieren', field('Name', 'name') + field('Telefon', 'telefon', 'tel') + `<div class="row">${field('Datum', 'datum', 'date')}${field('Zeit', 'zeit', 'time')}${field('Personen', 'personen', 'number')}</div>` + '<label>Bemerkung<textarea name="bemerkung" rows="2"></textarea></label>', 'Reservation anfragen', 'Eine Reservation ist erst mit Ihrer Bestätigung verbindlich.')}</div></section>`;
  S.services = (style) => {
    const items = svc.length ? svc : null;
    const list = items ? items.map((s, i) => `<article class="svc"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s)}</h3></article>`).join('') : [1, 2, 3].map(() => `<article class="svc"><h3>${ph('Leistung')}</h3><p>${ph('Beschreibung')}</p></article>`).join('');
    return `<section id="leistungen" class="sec svcs ${style || ''}"><h2>Leistungen</h2><div class="grid3">${list}</div></section>`;
  };
  S.priceList = () => {
    const items = svc.length ? svc : null;
    return `<section id="leistungen" class="sec prices"><h2>Leistungen &amp; Preise</h2><ul class="dishes">${(items || ['x', 'y', 'z']).map((s) => `<li><span class="dn">${items ? esc(s) : ph('Leistung')}</span><span class="dp">${ph('Preis')}</span></li>`).join('')}</ul></section>`;
  };
  S.references = () => `<section id="referenzen" class="sec refs"><h2>Referenzen</h2><div class="grid3">${[1, 2, 3].map(() => `<figure class="ref"><div class="img">${ph('Foto')}</div><figcaption>${ph('Projekt, Ort, Jahr')}</figcaption></figure>`).join('')}</div></section>`;
  S.quote = () => form('Offerte anfragen', field('Name', 'name') + field('Telefon', 'telefon', 'tel') + '<label>Ihr Anliegen<textarea name="anliegen" rows="4" required></textarea></label>', 'Offerte anfragen', 'Wir melden uns mit einer Offerte bei Ihnen.'.replace('Wir melden uns', 'Ihre Anfrage geht direkt an den Betrieb. Rückmeldung per Telefon oder E-Mail'));
  S.book = (title = 'Termin anfragen') => form(title, field('Name', 'name') + field('Telefon', 'telefon', 'tel') + field('Wunschtermin', 'wunsch', 'datetime-local', false) + '<label>Anliegen<textarea name="anliegen" rows="3"></textarea></label>', 'Termin anfragen', 'Der Termin ist erst mit Bestätigung des Betriebs fix.');
  S.hotelForm = () => form('Zimmer anfragen', `<div class="row">${field('Anreise', 'von', 'date')}${field('Abreise', 'bis', 'date')}${field('Personen', 'personen', 'number')}</div>` + field('Name', 'name') + field('Telefon', 'telefon', 'tel', false), 'Anfrage senden', 'Unverbindliche Anfrage; Verfügbarkeit und Preis bestätigt der Betrieb.');
  S.contactForm = () => form('Kontakt', field('Name', 'name') + field('Telefon oder E-Mail', 'kontakt') + '<label>Nachricht<textarea name="nachricht" rows="4" required></textarea></label>', 'Nachricht senden');
  S.hours = () => `<section id="zeiten" class="sec">${hoursBlock('big')}</section>`;
  S.hoursFirst = () => `<section id="zeiten" class="sec sprech">${hoursBlock('big')}<div class="notice"><h3>Notfall</h3><p>${ph('Notfallhinweis der Praxis')}</p></div></section>`;
  S.tiles = () => `<section id="sortiment" class="sec tiles"><h2>${company.industry === 'baeckerei' ? 'Sortiment' : 'Angebot'}</h2><div class="grid4">${(svc.length ? svc : ['a', 'b', 'c', 'd']).map((s) => `<div class="tile">${svc.length ? esc(s) : ph('Produktgruppe')}</div>`).join('')}</div></section>`;
  S.rooms = () => `<section id="zimmer" class="sec rooms"><h2>Zimmer &amp; Angebot</h2><div class="grid3">${[1, 2, 3].map(() => `<article class="room"><div class="img">${ph('Foto')}</div><h3>${ph('Zimmertyp')}</h3><p>${ph('Ausstattung und Preis')}</p></article>`).join('')}</div></section>`;
  const omit = Array.isArray(extra.omit) ? extra.omit : [];
  S.about = () => `<section id="ueber" class="sec"><h2>Über uns</h2><p>${extra.about ? esc(extra.about) : ph('Text über den Betrieb (Geschichte, Team)')}</p></section>`;
  S.contact = () => `<section id="kontakt" class="sec contactsec"><h2>Kontakt &amp; Anfahrt</h2>${contactLines()}${addr ? `<p><a class="btn ghost" href="${esc(mapUrl)}" target="_blank" rel="noopener">Route in Google Maps</a></p>` : ''}</section>`;

  const RECIPES = {
    restaurant: ['menu', 'hoursAndForm', 'about', 'contact'],
    baeckerei: ['tiles', 'hours', 'about', 'contact'],
    handwerk: ['services:cards', 'references', 'quote', 'hours', 'contact'],
    auto: ['services:rows', 'book', 'hours', 'contact'],
    coiffeur: ['priceList', 'book', 'about', 'hours', 'contact'],
    gesundheit: ['hoursFirst', 'services:rows', 'book:Termin vereinbaren', 'contact'],
    laden: ['tiles', 'hours', 'about', 'contact'],
    hotel: ['rooms', 'hotelForm', 'about', 'contact'],
    dienstleistung: ['services:cards', 'contactForm', 'hours', 'contact'],
  };
  const recipe = RECIPES[company.industry] || RECIPES.dienstleistung;
  const okFeed = /^https:\/\/[^\s"'<>]+\.json$/i.test(String(extra.feed_url || '')) ? extra.feed_url : null;
  const posts = facts.posts || { news: [], events: [] };
  const dch = (d) => (d ? String(d).split('-').reverse().join('.') : '');
  S.news = () => {
    const nl = (posts.news || []).map((n) => `<li><time>${esc(dch(n.date_from || n.date))}</time><div><h3>${n.link ? `<a href="${esc(n.link)}" rel="noopener">${esc(n.title)}</a>` : esc(n.title)}</h3>${n.body ? `<p>${esc(n.body)}</p>` : ''}</div></li>`).join('');
    const el = (posts.events || []).map((n) => `<li><time>${esc(dch(n.date_from || n.date))}${n.date_to ? ' – ' + esc(dch(n.date_to)) : ''}</time><div><h3>${n.link ? `<a href="${esc(n.link)}" rel="noopener">${esc(n.title)}</a>` : esc(n.title)}</h3><p>${esc([n.time, n.place].filter(Boolean).join(' · '))}</p></div></li>`).join('');
    return `<section id="aktuell" class="sec newsec"${okFeed ? ` data-feed="${esc(okFeed)}"` : ''}><h2>Aktuell</h2><div class="grid2n"><div><h3 class="nh">Neuigkeiten</h3><ul class="nl" id="nl-news">${nl || '<li class="leer">Aktuell keine Meldungen.</li>'}</ul></div><div><h3 class="nh">Anlässe</h3><ul class="nl" id="nl-events">${el || '<li class="leer">Aktuell keine Anlässe.</li>'}</ul></div></div></section>`;
  };
  const OMITTABLE = { about: 'about', references: 'references' };
  const recipeShown = recipe.filter((r) => !omit.some((o) => OMITTABLE[o] === r.split(':')[0]));
  const withNews = okFeed || (posts.news || []).length || (posts.events || []).length;
  if (withNews) { const ci = recipeShown.indexOf('contact'); recipeShown.splice(ci < 0 ? recipeShown.length : ci, 0, 'news'); }
  const body = recipeShown.map((r) => { const [k, arg] = r.split(':'); return S[k === 'services' ? 'services' : k](arg); }).join('\n');
  const navItems = { menu: ['Speisekarte', '#karte'], hoursAndForm: ['Reservation', '#anfrage'], services: ['Leistungen', '#leistungen'], priceList: ['Leistungen', '#leistungen'], references: ['Referenzen', '#referenzen'], quote: ['Offerte', '#anfrage'], book: ['Termin', '#anfrage'], hotelForm: ['Anfrage', '#anfrage'], contactForm: ['Kontakt', '#anfrage'], tiles: ['Angebot', '#sortiment'], rooms: ['Zimmer', '#zimmer'], hoursFirst: ['Sprechzeiten', '#zeiten'], news: ['Aktuell', '#aktuell'], hours: ['Öffnungszeiten', '#zeiten'], contact: ['Kontakt', '#kontakt'] };
  const nav = [...new Map(recipeShown.map((r) => navItems[r.split(':')[0]]).filter(Boolean).map((n) => [n[1], n])).values()];
  const okUrl = (u) => /^https?:\/\//i.test(String(u || ''));
  const imprint = okUrl(extra.impressum_url) && okUrl(extra.datenschutz_url)
    ? `<a href="${esc(extra.impressum_url)}">Impressum</a> · <a href="${esc(extra.datenschutz_url)}">Datenschutz</a>` : ph('Impressum und Datenschutz');
  const missingUnique = [...new Set(missing)];

  const css = `
:root{--bg:${P.bg};--surface:${P.surface};--ink:${P.ink};--muted:${P.muted};--accent:${P.accent};--accent-ink:${P.accentInk};--line:${P.line};--r:${R};--head:${F.head};--body:${F.body}}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 var(--body);padding-bottom:64px}
img,svg{max-width:100%}.wrap{max-width:1080px;margin:0 auto;padding:0 18px}
h1,h2,h3{font-family:var(--head);line-height:1.15;margin:0 0 .5em}h1{font-size:clamp(2rem,7vw,3.4rem)}h2{font-size:clamp(1.5rem,4.5vw,2.1rem)}h3{font-size:1.15rem}
a{color:var(--accent)}.small{font-size:.85rem;color:var(--muted)}
.entwurf-banner{background:#fff3b0;color:#4a3b00;font:600 13px/1.4 system-ui,sans-serif;padding:8px 14px;text-align:center}
mark.fehlt{background:#fff3b0;color:#4a3b00;padding:0 .3em;border-radius:3px;outline:1px dashed #b38f00}
.top{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);z-index:5}.top .wrap{display:flex;align-items:center;gap:14px;min-height:56px;overflow-x:auto}
.top b{font-family:var(--head);font-size:1.05rem;white-space:nowrap;margin-right:auto}.top a{text-decoration:none;color:var(--ink);font-size:.95rem;white-space:nowrap}
.btn{display:inline-block;background:var(--accent);color:var(--accent-ink);padding:.8em 1.3em;border-radius:var(--r);text-decoration:none;font-weight:600;border:2px solid var(--accent);cursor:pointer;font:600 1rem var(--body);min-height:46px}
.btn.ghost{background:transparent;color:var(--accent)}.ctas{display:flex;flex-wrap:wrap;gap:10px;margin:1.2em 0 0}
.hero{padding:40px 0 34px}.kicker{color:var(--muted);text-transform:uppercase;letter-spacing:.08em;font-size:.82rem;margin:0 0 .6em}.lead{font-size:1.15rem;max-width:36em}
.hero-split .wrap{display:grid;gap:26px}.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:20px}
.hero-center{text-align:center;padding:56px 0 44px}.hero-center .lead{margin:0 auto}.hero-center .ctas{justify-content:center}
.hero-bar{padding:34px 0 0}.hero-bar .bar{margin-top:26px;background:var(--accent);color:var(--accent-ink);padding:22px 0}.hero-bar .bar .btn{background:var(--accent-ink);color:var(--accent);border-color:var(--accent-ink)}.hero-bar .bar .btn.ghost{background:transparent;color:var(--accent-ink)}.hero-bar .bar mark.fehlt{color:#4a3b00}
.sec{max-width:1080px;margin:0 auto;padding:34px 18px;border-top:1px solid var(--line)}
.grid3{display:grid;gap:14px}.grid4{display:grid;gap:12px;grid-template-columns:1fr 1fr}
.svc,.room{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:18px}.svc .num{font:700 .9rem var(--head);color:var(--accent)}
.svcs.rows .grid3{gap:0}.svcs.rows .svc{border-radius:0;border-width:0 0 1px 0;background:transparent;padding:14px 4px}
.ref .img,.room .img{aspect-ratio:4/3;background:repeating-linear-gradient(45deg,var(--line),var(--line) 8px,transparent 8px,transparent 16px);border-radius:var(--r);display:grid;place-items:center}.ref figcaption{padding:8px 2px}.ref{margin:0}
.tile{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:26px 14px;text-align:center;font:600 1.05rem var(--head)}
.menu .cols{display:grid;gap:22px}.dishes{list-style:none;margin:0;padding:0}.dishes li{display:flex;justify-content:space-between;gap:14px;padding:9px 0;border-bottom:1px dotted var(--line)}.dn small{display:block;color:var(--muted)}.dp{white-space:nowrap;font-weight:600}
.hours table{border-collapse:collapse;width:100%}.hours th{text-align:left;font-weight:600;padding:7px 14px 7px 0;white-space:nowrap}.hours td{padding:7px 0}.hours tr+tr{border-top:1px solid var(--line)}.hours tr.heute{color:var(--accent);font-weight:700}
.hours.big table{font-size:1.15rem;max-width:520px}.sprech{display:grid;gap:20px}.notice{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--accent);border-radius:var(--r);padding:16px}
.split2{display:grid;gap:26px}.tel{font:700 1.4rem var(--head);text-decoration:none}
form{display:grid;gap:12px;max-width:560px}label{display:grid;gap:4px;font-weight:600;font-size:.92rem}input,textarea{font:inherit;padding:.7em .8em;border:1px solid var(--muted);border-radius:var(--r);background:var(--surface);color:var(--ink);width:100%;min-height:46px}.row{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(110px,1fr))}
.contact{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:8px}.contact strong{display:inline-block;min-width:5.5em}
.fehlend{background:#fffbe0;border:2px dashed #b38f00;color:#4a3b00;margin:30px auto;max-width:1040px;padding:18px 22px;border-radius:8px}.fehlend h2{font-size:1.15rem}
.grid2n{display:grid;gap:22px}.nl{list-style:none;margin:0;padding:0}.nl li{display:grid;grid-template-columns:5.5em 1fr;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}.nl time{font-size:.82rem;color:var(--muted)}.nl h3{margin:0 0 2px;font-size:1rem}.nl p{margin:0;color:var(--muted);font-size:.9rem}.nl .leer{display:block;color:var(--muted)}.nh{margin-bottom:6px}
@media(min-width:760px){.grid2n{grid-template-columns:1fr 1fr}}
footer{border-top:1px solid var(--line);padding:22px 18px 30px;text-align:center;color:var(--muted);font-size:.88rem}
.mbar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:8px 10px;background:var(--surface);border-top:1px solid var(--line);z-index:9}.mbar .btn{flex:1;text-align:center;padding:.65em .5em}
@media(min-width:760px){body{padding-bottom:0}.mbar{display:none}.hero-split .wrap{grid-template-columns:1.5fr 1fr;align-items:center}.grid3{grid-template-columns:repeat(3,1fr)}.grid4{grid-template-columns:repeat(4,1fr)}.menu .cols{grid-template-columns:repeat(3,1fr)}.split2{grid-template-columns:1fr 1fr}.sprech{grid-template-columns:1fr 1fr}.svcs.rows .grid3{grid-template-columns:1fr 1fr}.hero{padding:70px 0 56px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`;

  const html = `<!doctype html>
<html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${name}${place ? ' – ' + place : ''} (Entwurf)</title>
<meta name="description" content="${esc(prof.label)}${company.place ? ' in ' + esc(company.place) : ''}">
<style>${css}</style></head><body data-layout="${esc(company.industry)}-${esc(brief.hero)}">
<div class="entwurf-banner">Privater Entwurf – nicht veröffentlicht. Gelb markierte Stellen: Angaben fehlen noch und wurden nicht erfunden.</div>
<nav class="top"><div class="wrap"><b>${name}</b>${nav.map((n) => `<a href="${esc(n[1])}">${esc(n[0])}</a>`).join('')}</div></nav>
${hero}
${body}
${missingUnique.length ? `<aside class="fehlend"><h2>Fehlende Angaben (nur im Entwurf sichtbar)</h2><ul>${missingUnique.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></aside>` : ''}
<footer>© ${name} · Impressum und Datenschutz: ${imprint}</footer>
<div class="mbar">${tel ? `<a class="btn ghost" href="tel:${esc(tel)}">Anrufen</a>` : ''}<a class="btn" href="${ctaHref}">${esc(prof.cta)}</a></div>
${okFeed ? `<script>(function(){var s=document.getElementById('aktuell');if(!s||!window.fetch)return;function f(d){return d?d.split('-').reverse().join('.'):''}function r(id,items,ev){var ul=document.getElementById(id);if(!ul)return;ul.textContent='';if(!items.length){var l=document.createElement('li');l.className='leer';l.textContent=ev?'Aktuell keine Anlässe.':'Aktuell keine Meldungen.';ul.appendChild(l);return}items.forEach(function(n){var li=document.createElement('li'),t=document.createElement('time');t.textContent=f(n.date)+(n.date_to?' – '+f(n.date_to):'');var dv=document.createElement('div'),h=document.createElement('h3');if(n.link&&/^https:/.test(n.link)){var a=document.createElement('a');a.href=n.link;a.rel='noopener';a.textContent=n.title;h.appendChild(a)}else h.textContent=n.title;dv.appendChild(h);var tx=ev?[n.time,n.place].filter(Boolean).join(' · '):n.body;if(tx){var p=document.createElement('p');p.textContent=tx;dv.appendChild(p)}li.appendChild(t);li.appendChild(dv);ul.appendChild(li)})}fetch(s.getAttribute('data-feed')).then(function(x){return x.json()}).then(function(j){r('nl-news',j.news||[],false);r('nl-events',j.events||[],true)}).catch(function(){})})();</script>` : ''}
<script>(function(){var d=['So','Mo','Di','Mi','Do','Fr','Sa'],t=d[new Date().getDay()],o={Mo:0,Di:1,Mi:2,Do:3,Fr:4,Sa:5,So:6};document.querySelectorAll('.hours tr').forEach(function(r){var s=r.getAttribute('data-days')||'',p=s.split('–');if(p.length===2&&o[p[0]]!==undefined&&o[p[1]]!==undefined){var a=o[p[0]],b=o[p[1]],x=o[t];if(a<=b?(x>=a&&x<=b):(x>=a||x<=b))r.className='heute'}else if(s.split(',').indexOf(t)>-1)r.className='heute'})})();</script>
</body></html>`;
  return { html, missing: missingUnique, css, recipe };
}

// ---------- ZIP-Export (ohne Abhängigkeit, Methode «stored») ----------
const zlib = require('node:zlib');
function zip(files) {
  const parts = []; const central = []; let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const nm = Buffer.from(name); const crc = zlib.crc32(data) >>> 0;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
    parts.push(lh, nm, data);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(offset, 42);
    central.push(ch, nm);
    offset += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}
function exportFiles(company, html) {
  const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  const index = html.replace(/<style>[\s\S]*?<\/style>/, '<link rel="stylesheet" href="style.css">');
  const readme = `Entwurf für ${company.name}\n\nDateien: index.html + style.css (keine externen Abhängigkeiten, keine Schriften/Skripte von Dritten).\nGelb markierte Stellen = fehlende Angaben, bitte vor der Veröffentlichung ersetzen. Banner "Privater Entwurf" entfernen.\nFormulare öffnen das E-Mail-Programm (mailto). Für Produktivbetrieb Formular-Dienst anbinden.\nVeröffentlichung (Hosting, Domain) bewusst nicht automatisiert.\n`;
  return { 'index.html': index, 'style.css': css, 'LIESMICH.txt': readme };
}

module.exports = { render, codeBrief, validateBrief, parseHours, zip, exportFiles, PALETTES, ENUMS };
