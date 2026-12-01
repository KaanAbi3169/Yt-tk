'use strict';
// Website-Audit: ruft die öffentliche Seite so ab wie ein Besucher (Startseite + wenige relevante Unterseiten),
// trennt BEOBACHTETES von VERMUTUNGEN und TECHNISCHEM. Reiner Code, kein Modell.
const dns = require('node:dns').promises;
const net = require('node:net');
const { profileOf, textFor } = require('./profiles');

const UA = 'Mozilla/5.0 (compatible; WebagenturAudit/1.0; einmaliger Abruf der öffentlichen Startseite)';
const MAX_BYTES = 1_500_000;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const l = ip.toLowerCase();
  return l === '::1' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80') || l.startsWith('::ffff:127.') || l.startsWith('::ffff:10.') || l.startsWith('::ffff:192.168.');
}
async function assertPublic(hostname, allowLocal) {
  if (allowLocal) return;
  if (net.isIP(hostname)) { if (isPrivateIp(hostname)) throw Object.assign(new Error('Interne Adresse gesperrt'), { cause_code: 'blocked' }); return; }
  const addrs = await dns.lookup(hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw Object.assign(new Error('Interne Adresse gesperrt'), { cause_code: 'blocked' });
}

function humanError(e) {
  const m = String(e?.cause?.code || e?.code || e?.name || e?.message);
  if (/abort|timeout/i.test(m)) return 'Die Website hat nicht innerhalb von 12 Sekunden geantwortet.';
  if (/ENOTFOUND|EAI_AGAIN/.test(m)) return 'Die Domain wurde nicht gefunden (DNS-Fehler).';
  if (/ECONNREFUSED|ECONNRESET/.test(m)) return 'Der Server hat die Verbindung verweigert oder abgebrochen.';
  if (/CERT|TLS|SSL|UNABLE_TO_VERIFY/i.test(m)) return 'Das Sicherheitszertifikat der Website ist ungültig.';
  if (/blocked|gesperrt/i.test(m)) return 'Interne Adresse – aus Sicherheitsgründen nicht abgerufen.';
  return `Abruf fehlgeschlagen (${m}).`;
}

async function fetchPage(url, { allowLocal = false, timeoutMs = 12000, signal } = {}) {
  const t0 = Date.now();
  let cur = url;
  try {
    for (let hop = 0; hop < 5; hop++) {
      const u = new URL(cur);
      if (!/^https?:$/.test(u.protocol)) throw new Error('Nur http/https');
      await assertPublic(u.hostname, allowLocal);
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), timeoutMs);
      const onAbort = () => ctl.abort(); signal?.addEventListener('abort', onAbort);
      try {
        const res = await fetch(cur, { redirect: 'manual', signal: ctl.signal, headers: { 'user-agent': UA, 'accept': 'text/html,application/xhtml+xml', 'accept-language': 'de-CH,de;q=0.9' } });
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { cur = new URL(res.headers.get('location'), cur).href; continue; }
        const ct = res.headers.get('content-type') || '';
        let html = '';
        if (/html|xml|text/i.test(ct) || !ct) {
          const buf = Buffer.from(await res.arrayBuffer()).subarray(0, MAX_BYTES);
          html = buf.toString('utf8');
        }
        return { ok: res.status < 400, status: res.status, finalUrl: cur, html, ms: Date.now() - t0, contentType: ct };
      } finally { clearTimeout(to); signal?.removeEventListener('abort', onAbort); }
    }
    throw new Error('Zu viele Weiterleitungen');
  } catch (e) {
    if (signal?.aborted) throw Object.assign(new Error('abgebrochen'), { aborted: true });
    return { ok: false, status: 0, finalUrl: cur, html: '', ms: Date.now() - t0, error: humanError(e), errorRaw: String(e?.message || e) };
  }
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&auml;/g, 'ä').replace(/&ouml;/g, 'ö').replace(/&uuml;/g, 'ü').replace(/&Auml;/g, 'Ä').replace(/&Ouml;/g, 'Ö').replace(/&Uuml;/g, 'Ü').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&[a-z]+;/g, ' ');
function textOf(html) {
  return decode(html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

const RE = {
  phone: /(?:\+41|0041|\b0)[\s. ]?\(?\d{2}\)?[\s./ -]?\d{3}[\s./ -]?\d{2}[\s./ -]?\d{2}\b/,
  hours: /öffnungszeit|sprechzeit|geöffnet|montag\s*[-–:]|\b(mo|di|mi|do|fr|sa|so)\.?\s*[-–:]?\s*\d{1,2}[:.]\d{2}|\d{1,2}[:.]\d{2}\s*(-|–|bis)\s*\d{1,2}[:.]\d{2}/i,
  menu: /speisekarte|menükarte|mittagsmenü|tagesteller|getränkekarte|vorspeise|hauptgang|hauptspeise|dessert|angebot\s+der\s+woche|sortiment/i,
  services: /leistung|angebot|dienstleistung|sortiment|produkte|behandlung|wir bieten|wir machen|unsere arbeiten|preisliste/i,
  refs: /referenz|projekte|realisiert|galerie|portfolio|unsere arbeiten|bildergalerie/i,
  reserve: /reservier|reservation|tisch\s*(buchen|anfrage)/i,
  book: /termin|buchen|buchung|booking|anmeld|reservier|zimmer\s*anfrage|verfügbarkeit/i,
  quote: /offerte|kostenvoranschlag|anfrage|beratung|kontaktformular|kontaktieren sie uns|nachricht senden/i,
  contact: /kontaktformular|nachricht senden|anfrage|schreiben sie uns/i,
  address: /\b\d{4}\s+[A-ZÄÖÜ][\wäöüéèà-]+/,
};

function analyzePage(html, url) {
  const text = textOf(html);
  // Inhalts-Erkennung ohne Link-Texte: ein Menüpunkt «Speisekarte» ist noch keine Speisekarte
  const body = textOf(html.replace(/<a\s[\s\S]*?<\/a>/gi, ' ').replace(/<nav[\s\S]*?<\/nav>/gi, ' '));
  const links = [...html.matchAll(/<a\s[^>]*?href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: decode(m[2]).trim(), text: textOf(m[3]) }));
  const tel = links.filter((l) => /^tel:/i.test(l.href));
  const mailto = links.filter((l) => /^mailto:/i.test(l.href));
  const forms = (html.match(/<form[\s>]/gi) || []).length;
  const scripts = (html.match(/<script[\s>]/gi) || []).length;
  const years = [...text.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => +m[1]);
  const pdfLinks = links.filter((l) => /\.pdf(\?|$)/i.test(l.href));
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => textOf(m[1])).filter(Boolean);
  const hasMedia = /@media[^{]*\(\s*(max|min)-width/i.test(html);
  // Dienstleistungen aus Listen direkt unter einer passenden Überschrift
  const services = [];
  for (const m of html.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>([\s\S]{0,1500}?)(?=<h[1-4]|<\/section|<\/body|$)/gi)) {
    if (/leistung|angebot|dienstleistung|sortiment|wir bieten|speisekarte/i.test(textOf(m[1]))) {
      for (const li of m[2].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) { const t = textOf(li[1]); if (t && t.length <= 80) services.push(t); }
    }
  }
  return {
    url, title: decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim(), textLen: text.length, text: text.slice(0, 6000),
    hasViewport: /<meta[^>]+name\s*=\s*["']viewport["']/i.test(html), hasMedia,
    telLinks: tel.length, phoneInText: RE.phone.test(text), mailto: mailto.length, forms,
    hours: RE.hours.test(body), menu: RE.menu.test(body), services: RE.services.test(body) || services.length > 0, refs: RE.refs.test(body),
    reserve: RE.reserve.test(body), book: RE.book.test(body), quote: RE.quote.test(body), contact: RE.contact.test(body), address: RE.address.test(text),
    pdfMenu: pdfLinks.some((l) => /karte|menü|menu|speise/i.test(l.text + l.href)),
    year: years.length ? Math.max(...years) : null,
    oldMarkup: /<(font|center|marquee|frameset|blink)[\s>]/i.test(html) || (html.match(/<table/gi) || []).length >= 4 && !hasMedia,
    scripts, jsHeavy: scripts >= 8 && text.length < 400, headings: headings.slice(0, 12), serviceItems: [...new Set(services)].slice(0, 12),
    links,
  };
}

function pickSubpages(links, baseUrl) {
  const base = new URL(baseUrl); const out = []; const seen = new Set([base.href]);
  const keys = /kontakt|öffnungs|oeffnungs|speise|karte|menü|angebot|leistung|preis|termin|reserv|über uns|ueber|referenz|sortiment|team|anfahrt/i;
  for (const l of links) {
    if (!l.href || /^(mailto:|tel:|#|javascript:)/i.test(l.href) || /\.(pdf|jpg|png|zip)(\?|$)/i.test(l.href)) continue;
    let u; try { u = new URL(l.href, base); } catch { continue; }
    if (u.hostname.replace(/^www\./, '') !== base.hostname.replace(/^www\./, '')) continue;
    u.hash = ''; if (seen.has(u.href)) continue;
    if (keys.test(l.text) || keys.test(u.pathname)) { seen.add(u.href); out.push(u.href); }
    if (out.length >= 3) break;
  }
  return out;
}

const OR = (pages, k) => pages.some((p) => p[k]);

function combine(pages) {
  const f = {
    pagesChecked: pages.length, textLen: pages.reduce((a, p) => a + p.textLen, 0), title: pages[0]?.title || '',
    hasViewport: pages[0]?.hasViewport ?? false, hasMedia: OR(pages, 'hasMedia'), jsHeavy: pages[0]?.jsHeavy ?? false,
    telLinks: pages.reduce((a, p) => a + p.telLinks, 0), phoneInText: OR(pages, 'phoneInText'), mailto: pages.reduce((a, p) => a + p.mailto, 0), forms: pages.reduce((a, p) => a + p.forms, 0),
  };
  for (const k of ['hours', 'menu', 'services', 'refs', 'reserve', 'book', 'quote', 'contact', 'address', 'pdfMenu', 'oldMarkup']) f[k] = OR(pages, k);
  f.year = Math.max(0, ...pages.map((p) => p.year || 0)) || null;
  f.serviceItems = [...new Set(pages.flatMap((p) => p.serviceItems))].slice(0, 12);
  f.headings = pages[0]?.headings || [];
  f.excerpt = pages[0]?.text.slice(0, 400) || '';
  return f;
}

/** Befunde bilden. kind: beobachtet | vermutung | technisch. relevant: gewichtet im Branchenprofil. */
function buildFindings(facts, ctx) {
  const prof = profileOf(ctx.industry); const w = prof.weights;
  const out = []; const ok = [];
  const scope = `geprüft: Startseite${facts.pagesChecked > 1 ? ' + ' + (facts.pagesChecked - 1) + ' Unterseite(n)' : ''}`;
  // «fehlt»-Aussagen sind nur beobachtet, wenn die Seite genug Text hat und nicht aus JavaScript besteht
  const reliable = facts.textLen >= 350 && !facts.jsHeavy;
  const add = (id, present, evidence, { kind = 'beobachtet', negKind } = {}) => {
    const t = textFor(id, ctx.industry);
    const weight = w[id] ?? 0;
    if (present) { ok.push({ id, label: t?.label ? 'In Ordnung: ' + t.label.replace(/^Keine?n? /, '').replace(/^Nicht /, '') : id }); return; }
    out.push({ id, label: t?.label || id, kind: negKind || kind, weight, relevant: weight > 0, evidence, improve: t?.improve, mail: t?.mail, benefit: t?.benefit, proposal: t?.proposal });
  };
  const absent = reliable ? 'beobachtet' : 'vermutung';
  const abs = (s) => `${s} (${scope})${reliable ? '' : ' – Seite liefert kaum Text oder lädt Inhalte per Skript: zu bestätigen'}`;

  add('mobile_viewport', facts.hasViewport, 'Im Seitenkopf fehlt die Angabe «viewport»; Browser auf dem Handy zeigen die Seite deshalb verkleinert wie am Computer.');
  if (ctx.mobile) {
    if (ctx.mobile.overflowX) add('mobile_overflow', false, `Bei 390 px Breite ist die Seite ${ctx.mobile.scrollWidth} px breit (seitliches Scrollen nötig).`);
    else add('mobile_overflow', true, '');
  }
  const phoneKnown = facts.phoneInText || facts.telLinks > 0;
  if (facts.telLinks > 0) add('phone_tap', true, '');
  else if (facts.phoneInText) add('phone_tap', false, 'Telefonnummer steht im Text, aber nirgends als Anruf-Link (tel:).');
  else add('phone_missing', false, abs('Keine Telefonnummer im sichtbaren Text'), { kind: absent });
  if (phoneKnown && facts.telLinks === 0) { /* bereits erfasst */ }
  add('hours_missing', facts.hours, abs('Keine Öffnungs- oder Sprechzeiten im Text'), { kind: absent });
  if (prof.action === 'reserve') add('menu_missing', facts.menu || facts.pdfMenu, abs('Keine Speisekarte im Text'), { kind: absent });
  if (facts.pdfMenu && !facts.menu) out.push({ id: 'menu_pdf_only', label: textFor('menu_pdf_only').label, kind: 'beobachtet', weight: w.menu_pdf_only, relevant: w.menu_pdf_only > 0, evidence: 'Es gibt einen PDF-Link zur Karte, aber keine Karte als Seite.', improve: textFor('menu_pdf_only').improve, mail: textFor('menu_pdf_only').mail, benefit: textFor('menu_pdf_only').benefit, proposal: textFor('menu_pdf_only').proposal });
  if (prof.action) {
    const key = prof.action;
    const has = key === 'reserve' ? facts.reserve : key === 'book' ? facts.book : key === 'quote' ? (facts.quote && (facts.forms > 0 || facts.mailto > 0)) : (facts.contact && facts.forms > 0);
    add('action_missing', has, abs(`Keine ${prof.actionWord} gefunden`), { kind: absent });
  }
  add('services_missing', facts.services || facts.serviceItems.length > 0, abs('Keine Leistungsübersicht'), { kind: absent });
  if (ctx.industry === 'handwerk') add('references_missing', facts.refs, abs('Keine Referenzen oder Arbeitsbeispiele'), { kind: absent });
  add('address_missing', facts.address, abs('Keine Adresse mit PLZ im Text'), { kind: absent });
  if (ctx.finalUrl) add('https_missing', /^https:/i.test(ctx.finalUrl) || ctx.isDemo, `Die Seite wird über ${ctx.finalUrl.split(':')[0]} ausgeliefert.`);

  // Eindrücke ohne eigenes Gewicht = Vermutungen
  if (facts.oldMarkup) out.push({ id: 'old_markup', label: 'Technik wirkt veraltet', kind: 'vermutung', weight: 0, relevant: false, evidence: 'Veraltete HTML-Elemente (font/center/Tabellen-Layout) im Quelltext. Ob die Seite alt wirkt, ist eine Einschätzung.' });
  if (facts.year && facts.year <= new Date().getFullYear() - 3) out.push({ id: 'stale_year', label: `Footer nennt © ${facts.year}`, kind: 'vermutung', weight: 0, relevant: false, evidence: `Hinweis, dass die Seite länger nicht gepflegt wurde – nicht belegt.` });
  if (ctx.loadMs > 5000) out.push({ id: 'slow', label: 'Seite lädt langsam', kind: 'technisch', weight: 0, relevant: false, evidence: `Erste Antwort nach ${(ctx.loadMs / 1000).toFixed(1)} s (kann an meiner Verbindung liegen).` });
  return { findings: out, ok };
}

async function auditCompany(company, { signal, browser = null, allowLocal = false } = {}) {
  const industry = company.industry;
  const base = { industry, checkedAt: new Date().toISOString() };
  if (!company.website) return { ...base, outcome: 'keine_website', findings: [], ok: [], pages: [], facts: null };
  const home = await fetchPage(company.website, { allowLocal, signal });
  if (!home.ok) {
    return { ...base, outcome: 'nicht_erreichbar', error: home.error || `HTTP ${home.status}`, httpStatus: home.status, loadMs: home.ms, pages: [{ url: company.website, status: home.status }], facts: null,
      findings: [{ id: 'unreachable', label: 'Website derzeit nicht abrufbar', kind: 'technisch', weight: 0, relevant: false, evidence: (home.error || `HTTP ${home.status}`) + ' Ein Ladefehler allein ist kein Verkaufsargument – bitte manuell prüfen.' }], ok: [] };
  }
  const pages = [analyzePage(home.html, home.finalUrl)];
  const subs = pickSubpages(pages[0].links, home.finalUrl);
  const pageLog = [{ url: home.finalUrl, status: home.status }];
  for (const s of subs) {
    const r = await fetchPage(s, { allowLocal, signal });
    pageLog.push({ url: s, status: r.status });
    if (r.ok && r.html) pages.push(analyzePage(r.html, r.finalUrl));
  }
  for (const p of pages) delete p.links;
  const facts = combine(pages);
  let mobile = null;
  if (browser) { try { mobile = await browser(home.finalUrl, { allowLocal }); } catch { mobile = null; } }
  const { findings, ok } = buildFindings(facts, { industry, finalUrl: home.finalUrl, loadMs: home.ms, mobile, isDemo: !!company.is_demo && allowLocal });
  return { ...base, outcome: 'geprueft', httpStatus: home.status, loadMs: home.ms, finalUrl: home.finalUrl, pages: pageLog, facts, findings, ok, mobile };
}

module.exports = { fetchPage, analyzePage, combine, buildFindings, auditCompany, pickSubpages, textOf, humanError };
