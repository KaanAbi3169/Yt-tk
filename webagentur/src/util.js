'use strict';
const crypto = require('node:crypto');

const sha = (s, n = 16) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, n);
const nowIso = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function stripDiacritics(s) {
  return String(s ?? '')
    .replace(/ä/gi, (m) => (m === 'ä' ? 'ae' : 'Ae')).replace(/ö/gi, (m) => (m === 'ö' ? 'oe' : 'Oe'))
    .replace(/ü/gi, (m) => (m === 'ü' ? 'ue' : 'Ue')).replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

const LEGAL = new Set(['ag', 'gmbh', 'sa', 'sarl', 'sagl', 'kg', 'ltd', 'co', 'cie', 'einzelfirma', 'inh', 'inhaber', 'mit', 'the']);
const ARTICLES = new Set(['zum', 'zur', 'zu', 'der', 'die', 'das', 'dem', 'den', 'de', 'la', 'le', 'im', 'am', 'an', 'und', 'et', 'u']);
// Typ-Wörter (Branchenbezeichnung im Namen) und ihre Gruppe
const TYPE_WORDS = {
  restaurant: 'gastro', gasthaus: 'gastro', gasthof: 'gastro', beiz: 'gastro', cafe: 'gastro', bistro: 'gastro', pizzeria: 'gastro', ristorante: 'gastro', trattoria: 'gastro', bar: 'gastro', pub: 'gastro', wirtschaft: 'gastro',
  hotel: 'hotel', pension: 'hotel', baeckerei: 'baecker', konditorei: 'baecker', metzgerei: 'metzger', coiffeur: 'coiffeur', coiffure: 'coiffeur', salon: 'coiffeur', friseur: 'coiffeur',
  schreinerei: 'schreiner', malerei: 'maler', gipserei: 'gipser', garage: 'garage', autogarage: 'garage', praxis: 'praxis', apotheke: 'apotheke', drogerie: 'drogerie', blumen: 'blumen', gaertnerei: 'gaertner',
};

function nameTokens(name) {
  const base = stripDiacritics(name).toLowerCase().replace(/&/g, ' und ').replace(/[^a-z0-9\s]/g, ' ');
  return base.split(/\s+/).filter(Boolean).filter((t) => !LEGAL.has(t) && !ARTICLES.has(t));
}
const normName = (name) => nameTokens(name).join(' ');
function coreName(name) {
  const t = nameTokens(name);
  const core = t.filter((x) => !TYPE_WORDS[x]);
  return (core.length ? core : t).join(' ');
}
function nameTypes(name) {
  return new Set(nameTokens(name).filter((x) => TYPE_WORDS[x]).map((x) => TYPE_WORDS[x]));
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const full = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  // Token-Vergleich (Reihenfolge egal) fängt "Müller Hans" vs. "Hans Müller"
  const ta = a.split(' ').sort().join(' '), tb = b.split(' ').sort().join(' ');
  const tok = 1 - levenshtein(ta, tb) / Math.max(ta.length, tb.length);
  return Math.max(full, tok);
}

const CANTONS = new Set(['sz', 'zg', 'lu', 'zh', 'be', 'ur', 'nw', 'ow', 'sg', 'ag', 'tg', 'gr', 'ti', 'vs', 'vd', 'ge', 'ne', 'fr', 'ju', 'bl', 'bs', 'so', 'sh', 'ar', 'ai', 'gl']);
function normPlace(p) {
  let s = stripDiacritics(p).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9\s-]/g, ' ').replace(/\bam rigi\b/g, ' ');
  const t = s.split(/\s+/).filter(Boolean);
  while (t.length > 1 && CANTONS.has(t[t.length - 1])) t.pop();
  return t.join(' ');
}
function normStreet(s) {
  return stripDiacritics(s).toLowerCase().replace(/strasse/g, 'str').replace(/str\./g, 'str').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
function normPhone(p) {
  let d = String(p ?? '').replace(/[^\d+]/g, '');
  if (!d) return null;
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '41' + d.slice(1);
  d = d.replace(/^410/, '41'); // +41 (0)41 …
  return d.length >= 9 && d.length <= 13 ? d : null;
}
const normEmail = (e) => { const s = String(e ?? '').trim().toLowerCase(); return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(s) ? s : null; };

const PLATFORM_HOSTS = /(^|\.)(facebook\.com|fb\.com|instagram\.com|google\.[a-z.]+|goo\.gl|linkedin\.com|tripadvisor\.[a-z.]+|local\.ch|search\.ch|yelp\.[a-z.]+|twitter\.com|x\.com|tiktok\.com|youtube\.com|booking\.com|thefork\.[a-z.]+|gastro\.ch|moneyhouse\.ch|yellow\.place|wa\.me)$/;
function parseWebsite(url) {
  if (!url) return { url: null, domain: null, social: null };
  let u = String(url).trim();
  if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u;
  try {
    const p = new URL(u);
    if (!/^https?:$/.test(p.protocol)) return { url: null, domain: null, social: null };
    const host = p.hostname.toLowerCase().replace(/^www\./, '');
    if (PLATFORM_HOSTS.test(host)) return { url: p.href, domain: null, social: p.href };
    return { url: p.href, domain: host, social: null };
  } catch { return { url: null, domain: null, social: null }; }
}

// ---- Geld (alles in Rappen als Ganzzahl) ----
const chf = (rappen) => {
  const neg = rappen < 0; const a = Math.abs(Math.round(rappen));
  const fr = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
  return (neg ? '-' : '') + fr + '.' + String(a % 100).padStart(2, '0');
};
const dateCh = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split('-'); return `${d}.${m}.${y}`; };
const addDays = (iso, n) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const slug = (s) => stripDiacritics(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'firma';

module.exports = { sha, nowIso, today, esc, stripDiacritics, normName, coreName, nameTypes, similarity, levenshtein, normPlace, normStreet, normPhone, normEmail, parseWebsite, chf, dateCh, addDays, slug, TYPE_WORDS };
