'use strict';
// Dashboard ohne Framework. Alle Texte aus der Datenbank werden per textContent eingefügt (kein innerHTML mit Daten).
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v; else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected') e[k] = !!v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const STATUS = { neu: 'Neu gefunden', zu_pruefen: 'Zu prüfen', kein_bedarf: 'Kein Bedarf', entwurf_fertig: 'Entwurf fertig', kontaktiert: 'Bereits kontaktiert', auftrag: 'Auftrag erhalten', fakturiert: 'Fakturiert', gesperrt: 'Gesperrt', abgelehnt: 'Abgelehnt' };
const chf = (r) => (r < 0 ? '-' : '') + String(Math.floor(Math.abs(r) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '’') + '.' + String(Math.abs(r) % 100).padStart(2, '0');
const dt = (s) => (s ? new Date(s).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) : '');

const S = { tab: 'firmen', filters: { industry: '', place: '', priority: '', status: '', q: '' }, sel: null, detail: null, settings: null, industries: {}, summary: null, previewMode: 'phone', orderKey: null };

async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Fehler ${res.status}`);
  return j;
}
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, err ? 7000 : 3500); }
const act = (fn, ok) => async (...a) => { try { const r = await fn(...a); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); await refresh(); return r; } catch (e) { toast(e.message, true); } };

// ---------- Kopf, Kacheln ----------
function renderTiles() {
  const s = S.summary; if (!s) return;
  const defs = [['neu', 'Neu gefunden'], ['zu_pruefen', 'Zu prüfen'], ['entwurf_fertig', 'Entwurf fertig'], ['kontaktiert', 'Bereits kontaktiert'], ['auftrag', 'Auftrag erhalten'], ['fakturiert', 'Fakturiert']];
  const box = $('#tiles'); box.replaceChildren(...defs.map(([k, l]) => h('button', { class: 'tile' + (S.filters.status === k ? ' on' : ''), 'data-tile': k, onclick: () => { S.filters.status = S.filters.status === k ? '' : k; S.tab = 'firmen'; S.sel = null; render(); } }, h('b', {}, s[k]), h('span', {}, l))));
  const run = $('#runstate'); run.textContent = s.running ? 'Durchlauf läuft …' : (s.jobs_queued ? `${s.jobs_queued} Aufgaben warten` : 'Bereit');
  $('#btn-run').disabled = s.running; $('#btn-run').textContent = s.running ? 'Läuft …' : 'Durchlauf starten';
  $('#btn-cancel').hidden = !s.running; $('#btn-resume').hidden = s.running || !s.jobs_queued;
  const al = $('#alert');
  if (s.jobs_failed || s.dups) { al.hidden = false; al.replaceChildren(
    s.jobs_failed ? h('span', {}, `${s.jobs_failed} fehlgeschlagene Aufgabe(n). `, h('button', { onclick: () => { S.tab = 'aufgaben'; render(); } }, 'Ursache ansehen')) : '',
    s.dups ? h('span', {}, ` ${s.dups} Dublettenfall/-fälle zur Prüfung. `, h('button', { onclick: () => { S.tab = 'dubletten'; render(); } }, 'Prüfen')) : ''); } else al.hidden = true;
}
const TABS = [['firmen', 'Firmen'], ['aufgaben', 'Aufgaben'], ['dubletten', 'Dubletten'], ['rechnungen', 'Rechnungen'], ['kosten', 'Modelle & Kosten'], ['wartung', 'Wartung'], ['import', 'Import & Suche'], ['einstellungen', 'Einstellungen']];
function renderTabs() { $('#tabs').replaceChildren(...TABS.map(([k, l]) => h('button', { role: 'tab', 'aria-selected': S.tab === k, 'data-tab': k, onclick: () => { S.tab = k; render(); } }, l))); }

// ---------- Firmenliste ----------
async function viewFirmen() {
  const f = S.filters; const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const list = await api('/api/companies' + (qs ? '?' + qs : ''));
  const upd = (k) => (e) => { f[k] = e.target.value; S.sel = null; render(); };
  const opt = (v, l, cur) => h('option', { value: v, selected: v === cur }, l);
  const filters = h('div', { class: 'filters' },
    h('label', {}, 'Branche', h('select', { id: 'f-industry', onchange: upd('industry') }, opt('', 'Alle', f.industry), ...Object.entries(S.industries).map(([k, l]) => opt(k, l, f.industry)))),
    h('label', {}, 'Ort', h('input', { id: 'f-place', value: f.place, placeholder: 'z. B. Immensee', onchange: upd('place') })),
    h('label', {}, 'Priorität', h('select', { id: 'f-priority', onchange: upd('priority') }, opt('', 'Alle', f.priority), ...['hoch', 'mittel', 'niedrig', 'kein Bedarf', 'offen'].map((x) => opt(x, x, f.priority)))),
    h('label', {}, 'Status', h('select', { id: 'f-status', onchange: upd('status') }, opt('', 'Alle', f.status), ...Object.entries(STATUS).map(([k, l]) => opt(k, l, f.status)))),
    h('label', {}, 'Suche', h('input', { id: 'f-q', value: f.q, placeholder: 'Name oder Domain', onchange: upd('q') })),
    h('button', { onclick: () => { S.filters = { industry: '', place: '', priority: '', status: '', q: '' }; S.sel = null; render(); } }, 'Filter zurücksetzen'));
  const listEl = h('div', { class: 'list', id: 'company-list' }, list.length ? list.map((c) => h('button', { class: 'row' + (S.sel === c.id ? ' sel' : ''), 'data-company': c.id, onclick: () => { S.sel = c.id; S.orderKey = null; render(); } },
    h('div', { class: 't' }, h('span', {}, c.name), c.priority_label ? h('span', { class: 'badge ' + c.priority_label.split(' ')[0] }, c.priority_label) : ''),
    h('div', { class: 'm' }, `${c.industry_label} · ${c.place || '–'} · `, h('b', {}, STATUS[c.status]), c.dup_review ? ' · Dublette prüfen' : '', c.contact_state !== 'offen' ? ' · gesperrt' : ''))) : h('p', { class: 'muted', style: 'padding:14px' }, 'Keine Firmen gefunden. Unter «Import & Suche» eine CSV hochladen, die OpenStreetMap-Suche starten oder die Demo-Firmen anlegen.'));
  const det = h('div', { class: 'detail', id: 'detail' });
  const wrap = h('div', { class: 'split' + (S.sel ? ' has-sel' : '') }, listEl, det);
  if (S.sel) { S.detail = await api('/api/companies/' + S.sel).catch(() => null); S.golive = S.detail ? await api('/api/companies/' + S.sel + '/golive').catch(() => null) : null; if (S.detail) det.append(h('button', { class: 'back', onclick: () => { S.sel = null; render(); } }, '← Zurück zur Liste'), renderDetail(S.detail)); }
  else det.append(h('p', { class: 'muted' }, 'Firma links auswählen.'));
  return [filters, wrap];
}

// ---------- Firmendetail ----------
function renderDetail(d) {
  const c = d.company; const dec = c.decision; const au = d.audit;
  const out = [];
  const blocked = !d.guard.ok;
  out.push(h('section', { class: 'card' },
    h('h2', { id: 'd-name' }, c.name, ' ', c.is_demo ? h('span', { class: 'badge demo' }, 'FIKTIV · Demo') : '', ' ', h('span', { class: 'badge', id: 'd-status' }, STATUS[c.status]), ' ', c.priority_label ? h('span', { class: 'badge ' + c.priority_label.split(' ')[0] }, 'Priorität ' + c.priority_label + (c.priority != null ? ` (${c.priority})` : '')) : ''),
    h('dl', { class: 'kv' },
      h('dt', {}, 'Branche'), h('dd', {}, c.industry_label), h('dt', {}, 'Adresse'), h('dd', {}, [c.street, [c.zip, c.place].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '–'),
      h('dt', {}, 'Telefon'), h('dd', {}, c.phone || '–'), h('dt', {}, 'E-Mail'), h('dd', {}, c.email || '–'),
      h('dt', {}, 'Öffnungszeiten'), h('dd', {}, c.opening_hours || '–'),
      h('dt', {}, 'Bisherige Website'), h('dd', {}, c.website_status === 'vorhanden' && c.website ? [h('a', { href: c.extra.demo_site || c.website, target: '_blank', rel: 'noopener', id: 'd-website' }, c.extra.demo_site ? 'Fiktive bisherige Website öffnen (Demo)' : c.website), c.extra.demo_site ? h('span', { class: 'muted' }, ' – ' + c.website) : ''] : c.website_status === 'ohne_website' ? h('b', {}, 'Keine Website (geprüft und bestätigt)') : h('span', {}, h('b', {}, 'Website unbekannt'), ' – die Quelle enthält keine. Das ist noch nicht «ohne Website».')),
      h('dt', {}, 'Herkunft'), h('dd', {}, d.sources.map((s) => h('div', {}, `${s.source} · ${s.license || 'Lizenz unbekannt'} · ${s.attribution || ''} · ${dt(s.fetched_at)}`))),
      h('dt', {}, 'Kontaktstatus'), h('dd', {}, c.contact_state === 'offen' ? 'noch nicht kontaktiert' : c.contact_state === 'kontaktiert' ? 'bereits kontaktiert' : 'nicht mehr kontaktieren (gesperrt)'),
      c.status_reason ? [h('dt', {}, 'Letzter Grund'), h('dd', {}, c.status_reason)] : ''),
    h('div', { class: 'bar' }, h('a', { href: d.maps.search, target: '_blank', rel: 'noopener' }, 'In Google Maps prüfen ↗'), blocked ? h('span', { class: 'badge rot', id: 'd-blocked' }, d.guard.reason) : '')));

  if (c.website_status !== 'vorhanden') out.push(websiteBlock(d));

  if (dec) out.push(h('section', { class: 'card', id: 'd-decision' }, h('h3', {}, 'Entscheidung'),
    h('div', { class: 'prio', title: 'Priorität' }, h('i', { style: `width:${dec.priority}%` })),
    h('p', {}, h('b', {}, dec.worthDraft ? 'Entwurf lohnt sich. ' : dec.verdict === 'zu_pruefen' ? 'Manuelle Prüfung nötig. ' : 'Kein Entwurf nötig. '), dec.reasons.join(' ')),
    dec.suggestion?.length ? h('div', {}, h('h4', {}, 'Vorgeschlagene Verbesserung'), h('ul', {}, dec.suggestion.slice(0, 5).map((s) => h('li', {}, s)))) : '',
    dec.notEvaluated?.length ? h('details', {}, h('summary', {}, 'Bewusst nicht bewertet (Branche)'), h('ul', {}, dec.notEvaluated.map((s) => h('li', {}, s)))) : ''));

  if (au) {
    const F = au.findings || []; const rel = F.filter((f) => f.kind === 'beobachtet' && f.relevant); const guess = F.filter((f) => f.kind === 'vermutung'); const tech = F.filter((f) => f.kind === 'technisch'); const irr = F.filter((f) => f.kind === 'beobachtet' && !f.relevant);
    const fi = (f, cls, tag) => h('div', { class: 'finding ' + cls }, h('span', { class: 'tag' }, tag), h('b', {}, f.label), h('small', {}, f.evidence));
    out.push(h('section', { class: 'card', id: 'd-audit' }, h('h3', {}, 'Prüfergebnisse'),
      h('p', { class: 'small muted' }, `Geprüft am ${dt(au.created_at)} · ${au.pages.length} Seite(n) abgerufen${au.load_ms ? ` · erste Antwort ${au.load_ms} ms` : ''}${au.mobile ? ` · Handy-Test (390 px): ${au.mobile.overflowX ? 'seitliches Scrollen' : 'ohne seitliches Scrollen'}` : ''}`),
      rel.length ? [h('h4', {}, 'Beobachtet (zählt für die Entscheidung)'), rel.map((f) => fi(f, 'beobachtet', 'Beobachtet'))] : h('p', {}, 'Keine relevanten Lücken beobachtet.'),
      guess.length ? [h('h4', {}, 'Vermutungen (zählen nicht)'), guess.map((f) => fi(f, 'vermutung', 'Vermutung'))] : '',
      tech.length ? [h('h4', {}, 'Technisches (kein Verkaufsargument)'), tech.map((f) => fi(f, 'technisch', 'Technisch'))] : '',
      irr.length ? h('details', {}, h('summary', {}, `Für diese Branche nicht relevant (${irr.length})`), irr.map((f) => fi(f, 'technisch', 'Nicht bewertet'))) : '',
      au.facts?.ok?.length ? h('details', {}, h('summary', {}, `In Ordnung (${au.facts.ok.length})`), h('ul', {}, au.facts.ok.map((o) => h('li', {}, o.label)))) : ''));
  }

  if (d.draft) out.push(draftBlock(d));
  if (d.mail) out.push(mailBlock(d, blocked));
  if (['entwurf_fertig', 'kontaktiert', 'auftrag', 'fakturiert'].includes(c.status) || d.orders.length) out.push(orderBlock(d));
  if (S.golive && ['entwurf_fertig', 'kontaktiert', 'auftrag', 'fakturiert'].includes(c.status)) out.push(goliveBlock(d, S.golive));
  out.push(h('section', { class: 'card' }, h('h3', {}, 'Aktionen'), h('div', { class: 'bar' },
    h('button', { id: 'btn-rerun', disabled: blocked && c.contact_state !== 'offen', onclick: act(() => api(`/api/companies/${c.id}/rerun`, {}), 'Prüfung neu gestartet') }, 'Prüfung & Entwurf neu erstellen'),
    h('button', { class: 'danger', id: 'btn-block', disabled: c.status === 'gesperrt' || ['auftrag', 'fakturiert'].includes(c.status), onclick: act(async () => { if (!confirm('Firma dauerhaft sperren? Sie wird nie wieder kontaktiert.')) throw new Error('Abgebrochen'); return api(`/api/companies/${c.id}/block`, { reason: 'nicht mehr kontaktieren' }); }, 'Firma gesperrt') }, 'Nicht mehr kontaktieren (sperren)')),
    d.jobs.some((j) => j.status === 'failed') ? h('p', { class: 'small' }, 'Fehlgeschlagene Aufgaben: ', d.jobs.filter((j) => j.status === 'failed').map((j) => `${j.agent}: ${j.cause}`).join(' · ')) : ''));
  out.push(h('section', { class: 'card', id: 'd-events' }, h('h3', {}, 'Verlauf'), h('table', {}, h('tbody', {}, d.events.map((e) => h('tr', {}, h('td', { class: 'small muted' }, dt(e.ts)), h('td', {}, e.text)))))));
  return h('div', {}, out);
}


function goliveBlock(d, G) {
  const c = d.company; const st = G.state; const steps = st ? st.steps : {};
  const file = h('input', { type: 'file', id: 'ap-file', accept: '.pdf,.png,.jpg,.jpeg,.txt,.eml' });
  const amount = h('input', { id: 'ap-amount', value: '1500.00', inputmode: 'decimal', style: 'width:120px' });
  const title = h('input', { id: 'ap-title', value: 'Webauftritt ' + c.name.replace(/\s*\(FIKTIV\)/, ''), style: 'width:100%' });
  const upload = act(async () => {
    const f = file.files[0]; if (!f) throw new Error('Bitte zuerst die Freigabe-Datei wählen');
    const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Datei nicht lesbar')); r.readAsDataURL(f); });
    return api(`/api/companies/${c.id}/approval`, { filename: f.name, data_base64: b64, order: { title: title.value, service_date: new Date().toLocaleDateString('sv-SE'), vat_bp: Math.round(d.settings_vat), positions: [{ text: title.value, qty: 1, unit_chf: amount.value }] } });
  }, (r) => r.created ? 'Freigabe gespeichert, Schritte ausgeführt' : 'Diese Freigabe war schon gespeichert – nichts doppelt angelegt');
  const stepLabel = { freigabe: 'Freigabe', rechnung: 'Auftrag & Rechnung', paket: 'Produktionspaket', hosting: 'Hosting', dns: 'Domain / DNS' };
  const out = [h('h3', {}, 'Freigabe & Go-live'),
    h('p', { class: 'small muted' }, 'Mit der Kundenfreigabe erledigt das System: Auftrag, Rechnung, Produktionsfassung, Hosting-Empfehlung und DNS-Mail. Die Veröffentlichung bleibt Ihre bewusste Entscheidung.'),
    h('div', { class: 'grid2' }, h('label', {}, 'Freigabe des Kunden (PDF, Bild, E-Mail)', file), h('label', {}, 'Betrag netto CHF', amount)), h('label', {}, 'Auftragsbezeichnung', title),
    h('div', { class: 'bar' }, h('button', { class: 'primary', id: 'btn-approval', onclick: upload }, 'Freigabe speichern & alles erledigen')),
    G.approvals.length ? h('p', { class: 'small' }, 'Gespeichert: ', G.approvals.map((a) => h('a', { href: `/approvals/${a.id}`, class: 'ap-link' }, `${a.filename} (${dt(a.uploaded_at)}) `))) : ''];
  if (st) {
    out.push(h('div', { id: 'golive-steps' }, Object.entries(steps).map(([k, v]) => h('div', { class: 'finding ' + (v.ok ? 'ok' : 'beobachtet'), 'data-step': k }, h('span', { class: 'tag' }, v.ok ? 'Erledigt' : 'Offen'), h('b', {}, stepLabel[k] || k), h('small', {}, v.detail)))));
    // Inhalte ergänzen
    const ex = G.extra; const f = {};
    const inp = (k, label, val, ph) => { f[k] = h('input', { value: val || '', placeholder: ph || '', style: 'width:100%' }); return h('label', {}, label, f[k]); };
    const omitAbout = h('input', { type: 'checkbox', checked: (ex.omit || []).includes('about') }), omitRefs = h('input', { type: 'checkbox', checked: (ex.omit || []).includes('references') });
    const svc = h('textarea', { rows: 3, style: 'min-height:70px;font:inherit' }); svc.value = (ex.services || []).join('\n');
    out.push(h('details', { open: G.blockers.length > 0 }, h('summary', {}, G.blockers.length ? `Fehlende Angaben ergänzen (${G.blockers.length}: ${G.blockers.join(', ')})` : 'Inhalte ändern'),
      h('div', { class: 'grid2' }, inp('description', 'Kurzbeschreibung', ex.description), inp('about', 'Text «Über uns»', ex.about), inp('impressum_url', 'Impressum-Adresse (https://…)', ex.impressum_url), inp('datenschutz_url', 'Datenschutz-Adresse (https://…)', ex.datenschutz_url), inp('live_domain', 'Domain (z. B. beispiel.ch)', ex.live_domain || G.domain), inp('phone', 'Telefon', c.phone), inp('email', 'E-Mail', c.email), inp('opening_hours', 'Öffnungszeiten (z. B. Mo-Fr 08:00-12:00,13:30-17:00; Sa off)', c.opening_hours)),
      h('label', {}, 'Leistungen (eine pro Zeile)', svc),
      h('label', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, omitAbout, 'Bereich «Über uns» weglassen'), h('label', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, omitRefs, 'Bereich «Referenzen» weglassen'),
      h('div', { class: 'bar' }, h('button', { id: 'btn-content', onclick: act(async () => { const p = { omit: [omitAbout.checked && 'about', omitRefs.checked && 'references'].filter(Boolean), services: svc.value }; for (const k of Object.keys(f)) p[k] = f[k].value; await api(`/api/companies/${c.id}/golive-content`, p); return api(`/api/companies/${c.id}/golive-run`, {}); }, 'Inhalte gespeichert, Entwurf neu erstellt') }, 'Speichern & Entwurf neu erstellen'))));
    // Hosting
    const req = st.requirements || {}; const cb = (k, label, def) => { const e = h('input', { type: 'checkbox', checked: req[k] ?? def, 'data-req': k }); return h('label', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, e, label); };
    const boxes = [cb('swissData', 'Schweizer Datenstandort', true), cb('cheap', 'möglichst kostenlos/günstig', false), cb('forms', 'Formular-Versand nötig', true), cb('autoDeploy', 'automatisch veröffentlichen können', false)];
    out.push(h('div', { id: 'golive-hosting' }, h('h4', {}, 'Hosting-Empfehlung'), h('div', { class: 'grid2' }, boxes),
      h('div', { class: 'bar' }, h('button', { onclick: act(() => api(`/api/companies/${c.id}/golive-run`, { requirements: Object.fromEntries(boxes.map((b) => { const i = b.querySelector('input'); return [i.getAttribute('data-req'), i.checked]; })) }), 'Empfehlung aktualisiert') }, 'Neu bewerten')),
      h('table', {}, h('thead', {}, h('tr', {}, ['', 'Anbieter', 'Warum', 'Vorgehen'].map((x) => h('th', {}, x)))), h('tbody', {}, G.hosting.slice(0, 4).map((x, i) => h('tr', {}, h('td', {}, i === 0 ? h('span', { class: 'badge gruen' }, 'Empfohlen') : ''), h('td', {}, h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.name)), h('td', { class: 'small' }, x.why.join(' · ')), h('td', { class: 'small' }, x.how))))),
      h('p', { class: 'small muted' }, 'Regelwerk nach Standort, Kosten und Technik. Aktuelle Preise und Konditionen vor dem Vertrag beim Anbieter prüfen.')));
    // DNS-Mail
    const dnsT = h('textarea', { readonly: 'readonly', rows: 9, 'aria-label': 'DNS-Mail' }); dnsT.value = G.dns.subject + '\n\n' + G.dns.body;
    out.push(h('details', {}, h('summary', {}, 'Mail an Domain-Verwalter (DNS-Eintrag)'), dnsT, h('div', { class: 'bar' }, h('button', { onclick: async () => { try { await navigator.clipboard.writeText(dnsT.value); toast('Kopiert'); } catch { dnsT.select(); } } }, 'Kopieren'))));
    out.push(redaktionBlock(d, G));
    // Checkliste + Veröffentlichen
    const chk = G.checks_def.map(([k, label]) => { const e = h('input', { type: 'checkbox', checked: !!st.checks[k], 'data-chk': k, onchange: act(() => api(`/api/companies/${c.id}/golive-checks`, { checks: { [k]: e.checked } })) }); return h('label', { style: 'flex-direction:row;display:flex;gap:8px;align-items:center' }, e, label); });
    const rd = G.readiness;
    out.push(h('div', { id: 'golive-publish' }, h('h4', {}, 'Checkliste vor der Veröffentlichung'), chk,
      rd.published_at ? h('p', { class: 'badge gruen' }, 'Veröffentlicht am ' + dt(rd.published_at)) : rd.ready ? h('p', { class: 'badge gruen' }, 'Bereit zur Veröffentlichung') : h('ul', { class: 'small' }, rd.reasons.map((r) => h('li', {}, r))),
      h('div', { class: 'bar' }, G.blockers.length ? '' : h('a', { href: `/export/${c.id}/live.zip`, id: 'dl-live' }, 'Produktionspaket (ZIP) laden'),
        h('button', { id: 'btn-publish-manual', disabled: !rd.ready || !!rd.published_at, onclick: act(async () => { if (!confirm('Bestätigen: Das Paket wurde von Hand hochgeladen und ist online?')) throw new Error('Abgebrochen'); return api(`/api/companies/${c.id}/golive-publish`, { via: 'manual', confirm: true }); }, 'Als veröffentlicht festgehalten') }, 'Als veröffentlicht bestätigen (von Hand hochgeladen)'),
        h('button', { id: 'btn-publish-netlify', disabled: !rd.ready || !!rd.published_at || !G.env_netlify, title: G.env_netlify ? '' : 'NETLIFY_TOKEN und NETLIFY_SITE_ID nicht gesetzt', onclick: act(async () => { if (!confirm('Jetzt öffentlich bei Netlify veröffentlichen?')) throw new Error('Abgebrochen'); return api(`/api/companies/${c.id}/golive-publish`, { via: 'netlify', confirm: true }); }, 'Veröffentlicht') }, 'Jetzt automatisch veröffentlichen (Netlify)'))));
  }
  return h('section', { class: 'card', id: 'd-golive' }, out);
}


function redaktionBlock(d, G) {
  const c = d.company; const R = G.redaktion; const out = [h('h4', {}, 'Redaktion: Kunde pflegt News selbst'),
    h('p', { class: 'small muted' }, 'Der Kunde bekommt einen geheimen Link mit einfachem Formular (Handy und PC). Seine Beiträge erscheinen innerhalb einer Minute auf der Website, ohne dass die Seite neu veröffentlicht werden muss.')];
  if (!R.base_set) out.push(h('p', { class: 'badge rot' }, 'Zuerst unter «Einstellungen» die öffentliche Adresse der Redaktion eintragen.'));
  const box = h('div', { id: 'red-link' });
  const show = (r) => { const t = h('textarea', { readonly: 'readonly', rows: 2, id: 'red-url', 'aria-label': 'Redaktionslink' }); t.value = r.link; box.replaceChildren(h('p', { class: 'small' }, h('b', {}, 'Link für den Kunden (wird nur jetzt angezeigt, danach nicht mehr abrufbar):')), t, h('div', { class: 'bar' }, h('button', { onclick: async () => { try { await navigator.clipboard.writeText(r.link); toast('Kopiert'); } catch { t.select(); } } }, 'Link kopieren')), h('p', { class: 'small muted' }, 'Feed der Website: ' + r.feed_url)); };
  if (S.redLink && S.redLink.company === c.id) show(S.redLink);
  out.push(h('div', { class: 'bar' }, h('button', { id: 'btn-redaktion', disabled: !R.base_set, onclick: act(async () => {
    if (R.exists && !confirm('Neuen Link erzeugen? Der bisherige Link des Kunden wird ungültig.')) throw new Error('Abgebrochen');
    const r = await api(`/api/companies/${c.id}/redaktion`, {}); S.redLink = { company: c.id, link: r.link, feed_url: r.feed_url }; return r; }, 'Redaktionszugang erzeugt') }, R.exists ? 'Neuen Zugangslink erzeugen' : 'Redaktionszugang erzeugen')), box,
    R.exists ? h('p', { class: 'small' }, `Beiträge: ${R.posts} (davon veröffentlicht: ${R.published}). Feed: ${R.feed_url || '–'}`) : '');
  return h('div', { id: 'golive-redaktion' }, out);
}

function websiteBlock(d) {
  const c = d.company; const probe = c.extra.probe;
  const inp = h('input', { id: 'in-website', placeholder: 'https://…' });
  const chk = h('input', { type: 'checkbox', id: 'chk-maps' });
  return h('section', { class: 'card', id: 'd-nosite' }, h('h3', {}, 'Website unbekannt – zusätzliche Prüfung'),
    h('p', { class: 'small' }, 'Eine Firma gilt erst nach Domain-Test und Sichtprüfung in Google Maps als «ohne Website».'),
    h('div', { class: 'bar' }, inp, h('button', { onclick: act(() => api(`/api/companies/${c.id}/website`, { website: inp.value }), 'Website gespeichert, Prüfung angelegt') }, 'Website eintragen')),
    h('div', { class: 'bar' }, h('button', { id: 'btn-probe', onclick: act(() => api(`/api/companies/${c.id}/probe`, {}), (r) => r.found ? 'Mögliche Website gefunden: ' + r.found : 'Keine passende Domain gefunden') }, 'Automatischen Website-Test starten')),
    probe ? h('div', { class: 'small' }, `Test vom ${dt(probe.at)}: `, probe.found ? h('b', {}, 'mögliche Website ' + probe.found) : 'keine passende Seite unter ' + probe.results.length + ' naheliegenden Domains', h('ul', {}, probe.results.map((r) => h('li', {}, `${r.domain}: ${r.hinweis}`)))) : '',
    h('label', { style: 'display:flex;gap:8px;align-items:center;margin:8px 0' }, chk, 'Ich habe in Google Maps geprüft: keine Website'),
    h('button', { id: 'btn-confirm-nosite', disabled: !probe || !!probe.found, onclick: act(() => api(`/api/companies/${c.id}/no-website`, { maps_checked: chk.checked }), 'Als «ohne Website» bestätigt') }, 'Als «ohne Website» bestätigen'),
    h('details', {}, h('summary', {}, 'Karte zur Sichtprüfung'), h('iframe', { src: d.maps.embed, style: 'height:320px;width:100%;border:1px solid #ccd', loading: 'lazy', referrerpolicy: 'no-referrer', title: 'Google Maps' })));
}

function draftBlock(d) {
  const c = d.company; const dr = d.draft; const mode = S.previewMode;
  const frame = h('div', { class: 'frame ' + mode }, h('iframe', { id: 'preview-frame', src: `/preview/${c.id}?v=${dr.id}`, sandbox: 'allow-scripts allow-forms allow-popups', title: 'Entwurf ' + c.name }));
  return h('section', { class: 'card', id: 'd-draft' }, h('h3', {}, 'Entwurf (privat, nicht veröffentlicht)'),
    h('div', { class: 'bar' },
      h('button', { id: 'pv-phone', class: mode === 'phone' ? 'primary' : '', onclick: () => { S.previewMode = 'phone'; render(); } }, 'Handy (390 px)'), h('button', { id: 'pv-desktop', class: mode === 'desktop' ? 'primary' : '', onclick: () => { S.previewMode = 'desktop'; render(); } }, 'Desktop'),
      h('a', { href: `/preview/${c.id}`, target: '_blank', rel: 'noopener' }, 'In neuem Tab ↗'), h('a', { href: `/export/${c.id}.zip`, id: 'dl-zip' }, 'Quellcode (ZIP)'), h('a', { href: `/export/${c.id}.html` }, 'Einzelne HTML-Datei')),
    h('p', { class: 'small muted' }, `Erstellt ${dt(dr.created_at)} · ${dr.engine} · Layout ${dr.brief.hero}/${dr.brief.palette}/${dr.brief.font} · Qualitätsprüfung: ${dr.qa?.ok ? 'bestanden' : 'Mängel'}`),
    frame,
    dr.missing.length ? h('p', { class: 'small' }, h('b', {}, 'Fehlende Angaben (im Entwurf gelb markiert, nichts erfunden): '), dr.missing.join(' · ')) : '');
}

function mailBlock(d, blocked) {
  const c = d.company; const m = d.mail;
  const subj = h('input', { id: 'mail-subject', value: m.subject, style: 'width:100%' });
  const body = h('textarea', { id: 'mail-body' }); body.value = m.body;
  const mailto = () => `mailto:${encodeURIComponent(m.to_addr || '')}?subject=${encodeURIComponent(subj.value)}&body=${encodeURIComponent(body.value)}`;
  return h('section', { class: 'card mail', id: 'd-mail' }, h('h3', {}, 'Akquise-Mail (Entwurf – Versand löse ich selbst aus)'),
    h('p', { class: 'small muted' }, `An: ${m.to_addr || 'keine E-Mail-Adresse bekannt'} · erstellt mit: ${m.engine}${m.edited ? ' (von Hand bearbeitet)' : ''}`),
    m.qa?.errors?.length ? h('p', { class: 'badge rot' }, 'Prüfung: ' + m.qa.errors.join('; ')) : '', m.qa?.warnings?.length ? h('p', { class: 'small', style: 'color:var(--warn)' }, 'Hinweis: ' + m.qa.warnings.join('; ')) : '',
    h('label', {}, 'Betreff', subj), h('label', {}, 'Text', body),
    h('div', { class: 'bar' },
      h('button', { class: 'primary', id: 'btn-mail-save', onclick: act(() => api(`/api/companies/${c.id}/mail`, { subject: subj.value, body: body.value }), 'Mail gespeichert') }, 'Speichern'),
      h('button', { onclick: async () => { try { await navigator.clipboard.writeText(`${subj.value}\n\n${body.value}`); toast('Kopiert'); } catch { body.select(); toast('Bitte Strg+C drücken'); } } }, 'Kopieren'),
      blocked ? h('button', { disabled: true, title: d.guard.reason }, 'Im Mailprogramm öffnen (gesperrt)') : h('a', { href: mailto(), onclick: (e) => { e.currentTarget.href = mailto(); } }, h('button', { type: 'button', id: 'btn-mailto' }, 'Im Mailprogramm öffnen')),
      h('button', { id: 'btn-contacted', disabled: blocked || c.status !== 'entwurf_fertig', title: blocked ? d.guard.reason : '', onclick: act(() => api(`/api/companies/${c.id}/contacted`, { note: 'Mail vom Betreiber versendet' }), 'Als kontaktiert markiert – Firma ist jetzt gesperrt für weitere Akquise') }, 'Habe ich versendet → als kontaktiert markieren')));
}

function orderBlock(d) {
  const c = d.company;
  if (!S.orderKey || S.orderKey.company !== c.id) S.orderKey = { company: c.id, key: 'o-' + c.id + '-' + Math.random().toString(36).slice(2) + Date.now().toString(36) };
  const rows = [h('div', { class: 'pos', 'data-pos': 0 }, h('input', { class: 'p-text', value: 'Webauftritt (Konzept, Gestaltung, Umsetzung)' }), h('input', { class: 'p-qty', type: 'number', value: 1, min: 0, step: 'any' }), h('input', { class: 'p-price', value: '1500.00', inputmode: 'decimal' }))];
  const wrap = h('div', {}, rows);
  const vat = h('input', { id: 'o-vat', value: (d.settings_vat / 100).toString(), style: 'width:80px' });
  const date = h('input', { id: 'o-date', type: 'date', value: new Date().toLocaleDateString('sv-SE') });
  const title = h('input', { id: 'o-title', value: 'Webauftritt ' + c.name.replace(/\s*\(FIKTIV\)/, '') });
  const collect = () => ({ order_key: S.orderKey.key, title: title.value, service_date: date.value, vat_bp: Math.round(parseFloat(vat.value.replace(',', '.')) * 100), positions: [...wrap.querySelectorAll('.pos')].map((r) => ({ text: r.querySelector('.p-text').value, qty: parseFloat(r.querySelector('.p-qty').value), unit_chf: r.querySelector('.p-price').value })) });
  const create = act(async () => { const o = await api(`/api/companies/${c.id}/orders`, collect()); const i = await api(`/api/orders/${o.order_id}/invoice`, {}); window.open(`/invoice/${i.invoice_id}`, '_blank', 'noopener'); return i; }, (i) => `Rechnung ${i.number} ${i.created ? 'erstellt' : 'war bereits vorhanden – dieselbe Rechnung geöffnet'}`);
  let busy = false;
  return h('section', { class: 'card', id: 'd-order' }, h('h3', {}, 'Auftrag & Rechnung (CHF)'),
    d.orders.length ? h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Auftrag'), h('th', {}, 'Leistungsdatum'), h('th', { class: 'right' }, 'Total'), h('th', {}, 'Rechnung'))), h('tbody', {}, d.orders.map((o) => h('tr', {}, h('td', {}, o.title), h('td', {}, o.service_date), h('td', { class: 'right' }, chf(o.totals.total)), h('td', {}, o.invoice ? h('a', { href: `/invoice/${o.invoice.id}`, target: '_blank', rel: 'noopener', class: 'inv-link' }, o.invoice.number) : h('button', { onclick: act(async () => { const i = await api(`/api/orders/${o.id}/invoice`, {}); window.open(`/invoice/${i.invoice_id}`, '_blank', 'noopener'); }, 'Rechnung erstellt') }, 'Rechnung erstellen')))))) : '',
    c.status === 'gesperrt' ? h('p', { class: 'badge rot' }, 'Firma gesperrt – kein Auftrag möglich') : [
      h('h4', {}, 'Neuer bestätigter Auftrag'),
      h('div', { class: 'grid2' }, h('label', {}, 'Betreff', title), h('label', {}, 'Leistungsdatum', date), h('label', {}, 'MWST-Satz in % (0 = nicht mwst-pflichtig)', vat)),
      wrap, h('div', { class: 'bar' }, h('button', { onclick: () => wrap.append(h('div', { class: 'pos' }, h('input', { class: 'p-text', placeholder: 'Position' }), h('input', { class: 'p-qty', type: 'number', value: 1, step: 'any' }), h('input', { class: 'p-price', placeholder: 'Preis CHF' }))) }, '+ Position')),
      h('p', { class: 'small muted' }, 'Preise und Steuersatz werden mit dem Auftrag gespeichert. Ein zweiter Klick öffnet dieselbe Rechnung.'),
      h('button', { class: 'primary', id: 'btn-invoice', onclick: async (e) => { if (busy) return; busy = true; try { await create(); } finally { busy = false; } } }, 'Auftrag bestätigen & Rechnung erstellen/öffnen')]);
}

// ---------- weitere Tabs ----------
async function viewAufgaben() {
  const jobs = await api('/api/jobs');
  return h('div', { class: 'card' }, h('h2', {}, 'Aufgaben'), h('p', { class: 'small muted' }, 'Jede Aufgabe ist einzeln wiederholbar. Fehlgeschlagene zeigen die Ursache.'),
    h('table', { id: 'jobs-table' }, h('thead', {}, h('tr', {}, ['Zeit', 'Agent', 'Firma', 'Status', 'Ursache / Ergebnis', ''].map((x) => h('th', {}, x)))), h('tbody', {}, jobs.map((j) => h('tr', { 'data-job': j.id, 'data-status': j.status },
      h('td', { class: 'small' }, dt(j.created_at)), h('td', {}, j.agent, h('div', { class: 'small muted' }, j.engine || '')), h('td', {}, j.company_name || '–'),
      h('td', {}, h('span', { class: 'badge ' + (j.status === 'failed' ? 'rot' : j.status === 'done' ? 'gruen' : '') }, { queued: 'wartet', running: 'läuft', done: 'fertig', failed: 'fehlgeschlagen', abgebrochen: 'abgebrochen' }[j.status])),
      h('td', { class: 'small' }, j.cause || (j.result ? (j.result.skipped ? 'Übersprungen: ' + j.result.skipped : JSON.stringify(j.result)) : '')),
      h('td', {}, ['failed', 'abgebrochen'].includes(j.status) ? h('button', { class: 'retry', onclick: act(() => api(`/api/jobs/${j.id}/retry`, { run: true }), 'Aufgabe wird erneut ausgeführt') }, 'Erneut ausführen') : ''))))));
}
async function viewDubletten() {
  const l = await api('/api/dups');
  const co = (c) => c ? h('dl', { class: 'kv' }, h('dt', {}, 'Name'), h('dd', {}, c.name), h('dt', {}, 'Adresse'), h('dd', {}, `${c.street || ''} ${c.place || ''}`), h('dt', {}, 'Telefon'), h('dd', {}, c.phone || '–'), h('dt', {}, 'E-Mail'), h('dd', {}, c.email || '–'), h('dt', {}, 'Website'), h('dd', {}, c.website || '–')) : h('p', {}, 'Bestehender Datensatz nicht mehr vorhanden');
  return h('div', {}, h('h2', {}, 'Dubletten zur Prüfung'), l.length ? l.map((x) => h('div', { class: 'card', 'data-dup': x.neu.id }, h('p', {}, h('b', {}, 'Widersprüchlicher Treffer: '), x.grund || ''), h('div', { class: 'grid2' }, h('div', {}, h('h4', {}, 'Neuer Datensatz'), co(x.neu)), h('div', {}, h('h4', {}, 'Bestehende Firma'), co(x.bestehend))),
    h('div', { class: 'bar' }, h('button', { onclick: act(() => api(`/api/dups/${x.neu.id}/resolve`, { verdict: 'same' }), 'Zusammengeführt') }, 'Gleiche Firma → zusammenführen'), h('button', { onclick: act(() => api(`/api/dups/${x.neu.id}/resolve`, { verdict: 'different' }), 'Als eigene Firma übernommen') }, 'Verschiedene Firma')))) : h('p', { class: 'muted' }, 'Keine offenen Fälle. Eindeutige Dubletten werden automatisch zusammengeführt, Filialen als Standort erfasst.'));
}
async function viewRechnungen() {
  const l = await api('/api/invoices');
  return h('div', { class: 'card' }, h('h2', {}, 'Rechnungen'), l.length ? h('table', { id: 'inv-table' }, h('thead', {}, h('tr', {}, ['Nummer', 'Firma', 'Datum', 'Zahlbar bis', 'Total CHF'].map((x) => h('th', {}, x)))), h('tbody', {}, l.map((i) => h('tr', {}, h('td', {}, h('a', { href: `/invoice/${i.id}`, target: '_blank', rel: 'noopener' }, i.number)), h('td', {}, i.company), h('td', {}, i.issued_at), h('td', {}, i.due_at), h('td', { class: 'right' }, chf(i.total_rappen)))))) : h('p', { class: 'muted' }, 'Noch keine Rechnungen. Rechnungen entstehen aus bestätigten Aufträgen in der Firmenansicht.'));
}
async function viewKosten() {
  const u = await api('/api/usage');
  return h('div', {}, h('div', { class: 'card' }, h('h2', {}, 'Modelle & Verbrauch'),
    h('p', {}, u.key_present ? 'Claude-Zugang: eingerichtet.' : h('b', {}, 'Kein ANTHROPIC_API_KEY gesetzt – alle Aufgaben laufen regelbasiert (kostenlos).')),
    h('p', {}, `Heute verbraucht: ${u.used_today.toLocaleString('de-CH')} von ${u.budget.toLocaleString('de-CH')} Tokens (Tageslimit). Günstiges Modell: ${u.models.cheap} · starkes Modell: ${u.models.strong}`),
    h('p', {}, `Gesamt: ${u.totals.calls} Modellaufrufe, ${u.totals.tin.toLocaleString('de-CH')} Tokens Eingabe, ${u.totals.tout.toLocaleString('de-CH')} Tokens Ausgabe.${u.cost_estimate != null ? ` Geschätzte Kosten: ${u.cost_estimate} (Währung Ihrer Preisangaben).` : ''}`), h('p', { class: 'small muted' }, u.note),
    h('p', { class: 'small' }, 'Aufgabenverteilung: Dubletten, Beträge, Statuswechsel, Audit, Qualitätsprüfung = Code. Mailtext = günstiges Modell. Design = starkes Modell nur für die besten Kandidaten pro Tag, sonst Code.')),
    h('div', { class: 'card' }, h('table', { id: 'usage-table' }, h('thead', {}, h('tr', {}, ['Tag', 'Aufgabe', 'Modell', 'Aufrufe', 'Tokens ein', 'Tokens aus', 'Fehler'].map((x) => h('th', {}, x)))), h('tbody', {}, u.rows.length ? u.rows.map((r) => h('tr', {}, h('td', {}, r.day), h('td', {}, r.task), h('td', {}, r.model === '(Code)' ? 'Code (kein Modell)' : r.model), h('td', {}, r.calls), h('td', {}, r.tin), h('td', {}, r.tout), h('td', {}, r.errors))) : h('tr', {}, h('td', { colspan: 7, class: 'muted' }, 'Noch keine Aufrufe'))))));
}
async function viewWartung() {
  const w = await api('/api/maintenance');
  const goal = h('textarea', { id: 'm-goal', rows: 3, placeholder: 'Optimierungsziel, z. B. «Mail-Betreff für Restaurants persönlicher formulieren»' });
  const patch = h('textarea', { id: 'm-patch', rows: 6, placeholder: '{"title":"…","reason":"…","edits":[{"file":"src/…","search":"…","replace":"…"}]}' });
  const auto = h('input', { type: 'checkbox', id: 'm-auto', checked: S.settings.auto_merge_maintenance });
  return h('div', {}, h('div', { class: 'card' }, h('h2', {}, 'Wartungsagent'),
    h('p', { class: 'small' }, 'Arbeitet in einem eigenen Git-Zweig (separater Worktree), führt alle Tests aus, prüft dass Firmen, Sperren und Rechnungen unverändert bleiben und übernimmt nur bei Erfolg – automatisch nur, wenn Sie das erlauben.'),
    h('label', { style: 'display:flex;gap:8px;align-items:center' }, auto, 'Erfolgreiche Änderungen automatisch übernehmen'),
    h('h4', {}, 'Auftrag an Claude (benötigt ANTHROPIC_API_KEY)'), goal,
    h('div', { class: 'bar' }, h('button', { disabled: !w.key_present, class: 'primary', onclick: act(() => api('/api/maintenance/improve', { goal: goal.value, auto_merge: auto.checked }), (r) => 'Ergebnis: ' + r.status) }, 'Optimieren lassen'), w.key_present ? '' : h('span', { class: 'small muted' }, 'Kein Schlüssel hinterlegt.')),
    h('h4', {}, 'Fertigen Patch einspielen'), patch,
    h('div', { class: 'bar' }, h('button', { id: 'm-apply', onclick: act(async () => { const p = JSON.parse(patch.value); return api('/api/maintenance/apply', { ...p, auto_merge: auto.checked }); }, (r) => 'Ergebnis: ' + r.status) }, 'Patch testen/übernehmen'))),
    h('div', { class: 'card' }, h('h3', {}, 'Protokoll'), w.log.length ? w.log.map((l) => h('div', { class: 'finding ' + (/übernommen|bereit/.test(l.status) ? 'ok' : 'beobachtet') }, h('b', {}, `${l.title} – ${l.status}`), h('small', {}, `${dt(l.ts)} · Zweig ${l.branch} · Dateien: ${JSON.parse(l.files || '[]').join(', ')}`), l.reason ? h('small', {}, 'Warum: ' + l.reason) : '', l.restore ? h('small', {}, 'Wiederherstellung: ' + l.restore) : '',
      l.status === 'bereit zur Übernahme' ? h('button', { onclick: act(() => api(`/api/maintenance/${l.id}/merge`, {}), 'Übernommen') }, 'Jetzt übernehmen') : '',
      h('details', {}, h('summary', {}, 'Testausgabe'), h('pre', { class: 'log' }, l.test_output || '')))) : h('p', { class: 'muted' }, 'Noch keine Änderungen.')));
}
function viewImport() {
  const txt = h('textarea', { id: 'csv-text', rows: 6, placeholder: 'name;strasse;plz;ort;telefon;email;website;branche' });
  const fname = h('input', { id: 'csv-name', value: 'eigene-firmen.csv' });
  const file = h('input', { type: 'file', accept: '.csv,text/csv', id: 'csv-file', onchange: async (e) => { const f = e.target.files[0]; if (f) { txt.value = await f.text(); fname.value = f.name; } } });
  const q = h('input', { id: 'maps-q', value: 'Restaurant ' + S.settings.place });
  const frame = h('iframe', { id: 'maps-frame', style: 'height:360px;width:100%;border:1px solid #ccd', title: 'Google Maps', loading: 'lazy', referrerpolicy: 'no-referrer' });
  const show = () => { frame.src = 'https://www.google.com/maps?q=' + encodeURIComponent(q.value) + '&output=embed'; };
  return h('div', {}, h('div', { class: 'card' }, h('h2', {}, 'Eigene CSV importieren'), h('p', { class: 'small' }, 'Spalten (beliebige Reihenfolge): name, strasse, plz, ort, telefon, email, website, branche, oeffnungszeiten, leistungen. Vor dem Import wird jede Zeile mit den vorhandenen Firmen abgeglichen.'), file, h('label', {}, 'Dateiname (Herkunft)', fname), txt,
    h('div', { class: 'bar' }, h('button', { id: 'btn-csv', class: 'primary', onclick: act(() => api('/api/import/csv', { text: txt.value, filename: fname.value }), (r) => `${r.gelesen} gelesen: ${r.neu} neu, ${r.zusammengefuehrt + r.bereits_vorhanden} schon bekannt, ${r.filiale} Filialen, ${r.konflikt} zur Prüfung`) }, 'Importieren'))),
    h('div', { class: 'card' }, h('h2', {}, 'OpenStreetMap-Suche'), h('p', { class: 'small' }, `Sucht Betriebe im Umkreis von ${S.settings.radius_km} km um «${S.settings.place}» (Branchen & Tageslimit unter «Einstellungen»). Daten: © OpenStreetMap-Mitwirkende, ODbL – Speicherung erlaubt, Herkunft wird je Datensatz gespeichert.`),
      h('div', { class: 'bar' }, h('button', { id: 'btn-osm', onclick: act(async () => { await api('/api/import/osm', {}); return api('/api/run', {}); }, 'Suche gestartet') }, 'Jetzt suchen und prüfen'), h('button', { id: 'btn-demo', onclick: act(async () => { await api('/api/demo/seed', {}); return api('/api/run', {}); }, 'Demo-Firmen angelegt, Durchlauf gestartet') }, 'Demo-Firmen anlegen (fiktiv)'))),
    h('div', { class: 'card' }, h('h2', {}, 'Google Maps zur Sichtprüfung'), h('p', { class: 'small' }, 'Nur zum Ansehen. Ergebnisse von Google Maps werden nicht automatisch ausgelesen oder gespeichert.'), h('div', { class: 'bar' }, q, h('button', { onclick: show }, 'Karte zeigen'), h('a', { target: '_blank', rel: 'noopener', id: 'maps-ext', onclick: (e) => { e.currentTarget.href = `https://www.google.com/maps/search/${encodeURIComponent(q.value)}/@${S.settings.lat},${S.settings.lon},14z`; }, href: '#' }, 'In Google Maps öffnen ↗')), frame));
}
function viewEinstellungen() {
  const s = S.settings; const f = {};
  const field = (k, label, type = 'text', extra = {}) => { f[k] = h('input', { type, value: s[k] ?? '', ...extra }); return h('label', {}, label, f[k]); };
  const inds = Object.entries(S.industries).map(([k, l]) => h('label', { style: 'display:flex;gap:6px;align-items:center;flex-direction:row' }, h('input', { type: 'checkbox', class: 'ind', value: k, checked: s.industries.includes(k) }), l));
  const vat = h('input', { id: 's-vat', value: s.vat_bp / 100 }); const br = h('input', { type: 'checkbox', checked: s.browser_audit });
  const save = act(async () => {
    const num = (k) => Number(String(f[k].value).replace(',', '.'));
    const p = { place: f.place.value, radius_km: num('radius_km'), daily_limit: num('daily_limit'), concurrency: num('concurrency'), min_priority: num('min_priority'), daily_token_budget: num('daily_token_budget'), industries: [...document.querySelectorAll('.ind:checked')].map((x) => x.value), vat_bp: Math.round(parseFloat(vat.value.replace(',', '.')) * 100), browser_audit: br.checked };
    for (const k of ['lat', 'lon']) if (f[k].value !== '') p[k] = num(k);
    for (const k of ['public_base_url', 'model_cheap', 'model_strong', 'price_in_per_mtok', 'price_out_per_mtok', 'daily_run_time', 'sender_name', 'sender_company', 'sender_street', 'sender_zip_city', 'sender_email', 'sender_phone', 'sender_uid', 'sender_vat_no', 'sender_iban']) p[k] = f[k].value;
    p.payment_days = num('payment_days'); p.strong_top_n = num('strong_top_n');
    const r = await api('/api/settings', p); S.settings = r.settings; if (r.warning) toast(r.warning, true); return r;
  }, 'Einstellungen gespeichert');
  return h('div', {}, h('div', { class: 'card' }, h('h2', {}, 'Suche'), h('div', { class: 'grid2' }, field('place', 'Ort', 'text', { id: 's-place' }), field('lat', 'Breite (lat)', 'number', { step: 'any' }), field('lon', 'Länge (lon)', 'number', { step: 'any' }), field('radius_km', 'Radius (km)', 'number', { id: 's-radius' }), field('daily_limit', 'Tageslimit neue Firmen', 'number', { id: 's-limit' }), field('min_priority', 'Mindestpriorität für Entwurf (0–100)', 'number')), h('h4', {}, 'Branchen'), h('div', { class: 'grid2' }, inds), h('label', { style: 'display:flex;gap:8px;flex-direction:row;align-items:center;margin-top:8px' }, br, 'Handy-Test mit echtem Browser, falls installiert')),
    h('div', { class: 'card' }, h('h2', {}, 'Kosten & Parallelität'), h('div', { class: 'grid2' }, field('concurrency', 'Parallele Aufgaben (1–8)', 'number', { id: 's-conc' }), field('daily_token_budget', 'Token-Tageslimit (Claude)', 'number'), field('strong_top_n', 'Starkes Modell: max. Aufrufe pro Tag', 'number'), field('model_cheap', 'Günstiges Modell'), field('model_strong', 'Starkes Modell'), field('price_in_per_mtok', 'Preis Eingabe pro Mio. Tokens (optional)'), field('price_out_per_mtok', 'Preis Ausgabe pro Mio. Tokens (optional)'), field('daily_run_time', 'Tagesdurchlauf um (hh:mm, Zürcher Zeit)'))),
    h('div', { class: 'card' }, h('h2', {}, 'Absender & Rechnung'), h('div', { class: 'grid2' }, field('sender_name', 'Ihr Name'), field('sender_company', 'Firma'), field('sender_street', 'Strasse'), field('sender_zip_city', 'PLZ Ort'), field('sender_email', 'E-Mail'), field('sender_phone', 'Telefon'), field('sender_uid', 'UID'), field('sender_vat_no', 'MWST-Nr.'), field('sender_iban', 'IBAN'), field('payment_days', 'Zahlungsfrist (Tage)', 'number'), h('label', {}, 'Standard-MWST in %', vat))),
    h('div', { class: 'card' }, h('h2', {}, 'Redaktion für Kunden'), h('p', { class: 'small muted' }, 'Öffentliche Adresse, unter der der Redaktions-Server (npm run redaktion, hinter HTTPS) erreichbar ist. Kunden pflegen dort ihre News selbst.'), h('div', { class: 'grid2' }, field('public_base_url', 'Öffentliche Adresse (https://…, ohne Pfad)', 'text', { id: 's-base', placeholder: 'https://redaktion.meine-agentur.ch' }))),
    h('button', { class: 'primary', id: 'btn-save-settings', onclick: save }, 'Speichern'));
}

const VIEWS = { firmen: viewFirmen, aufgaben: viewAufgaben, dubletten: viewDubletten, rechnungen: viewRechnungen, kosten: viewKosten, wartung: viewWartung, import: viewImport, einstellungen: viewEinstellungen };
let rendering = false;
async function render() {
  if (rendering) return; rendering = true;
  try {
    try { S.summary = await api('/api/summary'); } catch {}
    renderTabs(); renderTiles();
    const nodes = await VIEWS[S.tab]();
    $('#view').replaceChildren(...[].concat(nodes));
  } catch (e) { $('#view').replaceChildren(h('p', { class: 'badge rot' }, e.message)); } finally { rendering = false; }
}
async function refresh() { S.summary = await api('/api/summary'); await render(); }

$('#btn-run').addEventListener('click', act(() => api('/api/run', {}), 'Durchlauf gestartet'));
$('#btn-cancel').addEventListener('click', act(() => api('/api/run/cancel', {}), 'Abbruch angefordert'));
$('#btn-resume').addEventListener('click', act(async () => { await api('/api/run/resume', {}); return api('/api/run', {}); }, 'Fortgesetzt'));

(async () => {
  const st = await api('/api/settings'); S.settings = st.settings; S.industries = st.industries;
  $('#sub').textContent = `Lokale Geschäfte · ${S.settings.place} und Umgebung (${S.settings.radius_km} km)`;
  await refresh();
  setInterval(async () => {   // leichte Aktualisierung; Eingaben in Formularen bleiben unberührt
    try { const prev = S.summary; S.summary = await api('/api/summary'); renderTiles(); if (prev && (prev.running || S.summary.running || JSON.stringify(prev) !== JSON.stringify(S.summary)) && !document.activeElement?.matches('input,textarea,select') && ['firmen', 'aufgaben'].includes(S.tab)) await render(); } catch { /* offline */ }
  }, 3000);
})();
