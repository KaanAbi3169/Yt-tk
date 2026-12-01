'use strict';
// Quellen: nur solche, deren Bedingungen dauerhafte Speicherung erlauben (OpenStreetMap/ODbL, eigene CSV).
// Google Maps wird NICHT automatisch ausgelesen, sondern nur als Link/Karte zur Sichtprüfung angeboten.
const U = require('./util');
const { importRecord } = require('./dedupe');
const { getSettings } = require('./db');

// ---------- CSV ----------
function parseCsv(text) {
  const t = String(text).replace(/^﻿/, '');
  const first = t.split(/\r?\n/)[0] || '';
  const delim = [';', '\t', ','].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some((x) => x.trim())) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map((h) => U.stripDiacritics(h).toLowerCase().replace(/[^a-z]/g, ''));
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
const ALIAS = { name: ['name', 'firma', 'firmenname', 'betrieb'], street: ['strasse', 'adresse', 'street'], zip: ['plz', 'postleitzahl', 'zip'], place: ['ort', 'stadt', 'place', 'city'], phone: ['telefon', 'tel', 'phone', 'telefonnummer'], email: ['email', 'mail', 'emailadresse'], website: ['website', 'web', 'url', 'homepage', 'webseite'], industry: ['branche', 'kategorie', 'industry'], hours: ['oeffnungszeiten', 'openinghours', 'zeiten'], services: ['leistungen', 'services'], description: ['beschreibung', 'description'] };
const pick = (r, k) => { for (const a of ALIAS[k]) if (r[a]) return r[a]; return ''; };

const INDUSTRY_WORDS = [
  [/restaurant|gasthaus|gasthof|café|cafe|bistro|pizzeria|gastro|beiz|bar\b/i, 'restaurant'], [/bäcker|baecker|metzger|konditor|lebensmittel|käserei/i, 'baeckerei'],
  [/coiffeur|friseur|kosmetik|beauty|salon|nagel/i, 'coiffeur'], [/arzt|ärzt|praxis|zahn|physio|apotheke|therap|gesundheit/i, 'gesundheit'],
  [/garage|auto|reifen|carrosserie/i, 'auto'], [/hotel|pension|unterkunft|b&b/i, 'hotel'],
  [/schrein|maler|gipser|elektr|sanit|heizung|dach|zimmer|bau|handwerk|gärtner|gaertner|metallbau|plattenleger|schlosser/i, 'handwerk'], [/laden|shop|blumen|boutique|detailhandel|kiosk|buch/i, 'laden'],
];
function guessIndustry(txt) { for (const [re, k] of INDUSTRY_WORDS) if (re.test(txt)) return k; return 'dienstleistung'; }

function importCsv(db, text, filename = 'upload.csv', { limit = Infinity, isDemo = false } = {}) {
  const rows = parseCsv(text);
  const summary = { gelesen: rows.length, neu: 0, zusammengefuehrt: 0, bereits_vorhanden: 0, filiale: 0, konflikt: 0, uebersprungen: 0, ids: [] };
  for (const r of rows) {
    const rec = {
      name: pick(r, 'name'), street: pick(r, 'street'), zip: pick(r, 'zip'), place: pick(r, 'place'), phone: pick(r, 'phone'), email: pick(r, 'email'), website: pick(r, 'website'),
      opening_hours: pick(r, 'hours'), is_demo: isDemo,
      industry: ((x) => (/^(restaurant|baeckerei|coiffeur|handwerk|gesundheit|laden|auto|hotel|dienstleistung)$/.test(x) ? x : guessIndustry(x + ' ' + pick(r, 'name'))))(pick(r, 'industry').toLowerCase()),
      extra: {},
    };
    const sv = pick(r, 'services'); if (sv) rec.extra.services = sv.split(/[|;]/).map((s) => s.trim()).filter(Boolean);
    const ds = pick(r, 'description'); if (ds) rec.extra.description = ds;
    if (summary.neu >= limit) { summary.uebersprungen++; continue; }
    const key = U.sha([rec.name, rec.zip, rec.street, rec.phone].map((x) => U.stripDiacritics(x).toLowerCase().trim()).join('|'));
    const res = importRecord(db, rec, { source: `csv:${filename}`, source_id: key, license: 'Eigene Daten des Betreibers', attribution: `CSV «${filename}»`, raw: r });
    summary[res.action] = (summary[res.action] || 0) + 1; if (res.companyId) summary.ids.push(res.companyId);
  }
  return summary;
}

// ---------- OpenStreetMap ----------
const OSM_FILTERS = {
  restaurant: ['["amenity"~"^(restaurant|cafe|fast_food|bar|pub|biergarten|ice_cream)$"]'],
  baeckerei: ['["shop"~"^(bakery|butcher|confectionery|pastry|deli|cheese)$"]'],
  coiffeur: ['["shop"~"^(hairdresser|beauty|cosmetics)$"]'],
  handwerk: ['["craft"]'],
  gesundheit: ['["amenity"~"^(doctors|dentist|clinic|pharmacy|veterinary)$"]', '["healthcare"]'],
  auto: ['["shop"~"^(car_repair|car|tyres|motorcycle)$"]'],
  hotel: ['["tourism"~"^(hotel|guest_house|hostel|motel|apartment)$"]'],
  laden: ['["shop"]'],
  dienstleistung: ['["office"]'],
};
function osmIndustry(t) {
  if (/^(restaurant|cafe|fast_food|bar|pub|biergarten|ice_cream)$/.test(t.amenity || '')) return 'restaurant';
  if (/^(bakery|butcher|confectionery|pastry|deli|cheese)$/.test(t.shop || '')) return 'baeckerei';
  if (/^(hairdresser|beauty|cosmetics)$/.test(t.shop || '')) return 'coiffeur';
  if (t.craft) return 'handwerk';
  if (/^(doctors|dentist|clinic|pharmacy|veterinary)$/.test(t.amenity || '') || t.healthcare) return 'gesundheit';
  if (/^(car_repair|car|tyres|motorcycle)$/.test(t.shop || '')) return 'auto';
  if (t.tourism) return 'hotel';
  if (t.shop) return 'laden';
  return 'dienstleistung';
}
function overpassQuery(s) {
  const r = Math.round(s.radius_km * 1000);
  const parts = [];
  for (const ind of s.industries) for (const f of OSM_FILTERS[ind] || []) parts.push(`nwr(around:${r},${s.lat},${s.lon})${f}["name"];`);
  return `[out:json][timeout:60];(${parts.join('')});out center tags 1500;`;
}
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function fetchOverpass(s, { fetchImpl = fetch, signal } = {}) {
  const errs = [];
  for (const url of OVERPASS) {
    try {
      const res = await fetchImpl(url, { method: 'POST', body: 'data=' + encodeURIComponent(overpassQuery(s)), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'WebagenturRecherche/1.0' }, signal: signal || AbortSignal.timeout(70000) });
      if (!res.ok) { errs.push(`${new URL(url).host}: HTTP ${res.status}`); continue; }
      const j = await res.json();
      return j.elements || [];
    } catch (e) { if (signal?.aborted) throw Object.assign(new Error('abgebrochen'), { aborted: true }); errs.push(`${new URL(url).host}: ${e.cause?.code || e.message}`); }
  }
  throw Object.assign(new Error('Overpass nicht erreichbar'), { userMessage: `OpenStreetMap-Abfrage fehlgeschlagen (${errs.join('; ')}). Netzwerkfreigabe für overpass-api.de prüfen oder später erneut versuchen.` });
}
function osmToRecord(el) {
  const t = el.tags || {};
  if (!t.name) return null;
  const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  return {
    name: t.name, street, zip: t['addr:postcode'] || '', place: t['addr:city'] || '', phone: t.phone || t['contact:phone'] || '', email: t.email || t['contact:email'] || '',
    website: t.website || t['contact:website'] || t.url || '', opening_hours: t.opening_hours || '', industry: osmIndustry(t),
    lat: el.lat ?? el.center?.lat ?? null, lon: el.lon ?? el.center?.lon ?? null,
    extra: { osm_tags: Object.fromEntries(Object.entries(t).filter(([k]) => /^(amenity|shop|craft|office|tourism|cuisine|healthcare|facebook|contact:facebook|contact:instagram)$/.test(k))), ...(t.cuisine ? { cuisine: t.cuisine } : {}) },
  };
}
function importOsmElements(db, elements, { limit = Infinity } = {}) {
  const summary = { gelesen: elements.length, neu: 0, zusammengefuehrt: 0, bereits_vorhanden: 0, filiale: 0, konflikt: 0, uebersprungen: 0, ids: [] };
  for (const el of elements) {
    const rec = osmToRecord(el); if (!rec) { summary.uebersprungen++; continue; }
    if (summary.neu >= limit) { summary.uebersprungen++; continue; }
    const res = importRecord(db, rec, { source: 'osm', source_id: `${el.type}/${el.id}`, license: 'ODbL 1.0', attribution: '© OpenStreetMap-Mitwirkende', raw: { type: el.type, id: el.id, tags: el.tags } });
    summary[res.action] = (summary[res.action] || 0) + 1; if (res.companyId) summary.ids.push(res.companyId);
  }
  return summary;
}
async function geocode(place, fetchImpl = fetch) {
  const res = await fetchImpl(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ch&q=${encodeURIComponent(place)}`, { headers: { 'user-agent': 'WebagenturRecherche/1.0' }, signal: AbortSignal.timeout(15000) });
  const j = await res.json();
  if (!j[0]) throw new Error('Ort nicht gefunden');
  return { lat: +j[0].lat, lon: +j[0].lon, display: j[0].display_name };
}

function mapsLinks(company, settings) {
  const q = encodeURIComponent([company.name, company.street, company.zip, company.place].filter(Boolean).join(' '));
  return {
    search: `https://www.google.com/maps/search/?api=1&query=${q}`,
    embed: `https://www.google.com/maps?q=${q}&output=embed`,
    area: (industryLabel) => `https://www.google.com/maps/search/${encodeURIComponent(industryLabel + ' ' + settings.place)}/@${settings.lat},${settings.lon},14z`,
  };
}

module.exports = { parseCsv, importCsv, guessIndustry, overpassQuery, fetchOverpass, osmToRecord, importOsmElements, geocode, mapsLinks, osmIndustry };
