'use strict';
(function () {
  var token = location.pathname.split('/').filter(Boolean)[1];
  var app = document.getElementById('app'), msg = document.getElementById('msg'), state = null;
  function h(t, a) { var e = document.createElement(t); a = a || {}; for (var k in a) { if (k === 'class') e.className = a[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), a[k]); else if (k === 'value') e.value = a[k]; else if (a[k] === true) e.setAttribute(k, ''); else if (a[k] !== false && a[k] != null) e.setAttribute(k, a[k]); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; [].concat(c).forEach(function (x) { if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(String(x))); }); } return e; }
  function say(t, err) { msg.hidden = !t; msg.textContent = t || ''; msg.className = err ? 'err' : ''; if (t) scrollTo({ top: 0 }); }
  function api(action, body) { return fetch('/redaktion-api/' + action, body === undefined ? { headers: { 'x-redaktion-token': token } } : { method: 'POST', headers: { 'content-type': 'application/json', 'x-redaktion-token': token }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Fehler'); return j; }); }); }
  var fmt = function (d) { return d ? d.split('-').reverse().join('.') : ''; };
  function load() { return api('state').then(function (s) { state = s; document.getElementById('name').textContent = 'Redaktion · ' + s.name; document.title = 'Redaktion ' + s.name; list(); }).catch(function (e) { app.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Zugang nicht möglich'), h('p', {}, e.message))); }); }
  function list() {
    var news = state.posts.filter(function (p) { return p.kind === 'news'; }), ev = state.posts.filter(function (p) { return p.kind === 'event'; });
    var item = function (p) { return h('button', { class: 'item', 'data-post': p.id, onclick: function () { edit(p); } }, h('b', {}, p.title), h('span', { class: 'meta' }, h('span', { class: 'chip ' + (p.published ? 'on' : '') }, p.published ? 'Veröffentlicht' : 'Entwurf'), fmt(p.date_from) + (p.date_to ? ' – ' + fmt(p.date_to) : '') + (p.time ? ' · ' + p.time : '') + (p.place ? ' · ' + p.place : ''))); };
    var parts = [h('div', { class: 'bar' }, h('button', { class: 'p', id: 'new-news', onclick: function () { edit({ kind: 'news', published: 1 }); } }, '+ Neue Meldung'), h('button', { id: 'new-event', onclick: function () { edit({ kind: 'event', published: 1 }); } }, '+ Neuer Anlass')),
      h('h2', {}, 'Neuigkeiten'), news.length ? news.map(item) : h('p', { class: 'hint' }, 'Noch keine Meldungen.'), h('h2', {}, 'Anlässe'), ev.length ? ev.map(item) : h('p', { class: 'hint' }, 'Noch keine Anlässe.'),
      h('p', { class: 'hint' }, 'Veröffentlichte Beiträge erscheinen innerhalb einer Minute auf Ihrer Website.')];
    app.replaceChildren.apply(app, [].concat.apply([], parts));
  }
  function edit(p) {
    var isEv = p.kind === 'event', f = {};
    var fld = function (k, label, type, val, ph) { f[k] = h('input', { type: type || 'text', value: val || '', placeholder: ph || '', id: 'f-' + k, maxlength: k === 'title' ? 140 : 300 }); return h('label', {}, label, f[k]); };
    f.body = h('textarea', { id: 'f-body', maxlength: 2000 }); f.body.value = p.body || '';
    var today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
    var form = h('div', { class: 'card' }, h('h2', { class: 'first' }, p.id ? 'Beitrag bearbeiten' : isEv ? 'Neuer Anlass' : 'Neue Meldung'),
      fld('title', 'Titel', 'text', p.title), h('label', {}, 'Text', f.body),
      h('div', { class: 'row' }, fld('date_from', isEv ? 'Beginn' : 'Datum', 'date', p.date_from || today), isEv ? fld('date_to', 'Ende (optional)', 'date', p.date_to) : ''),
      isEv ? h('div', { class: 'row' }, fld('time', 'Uhrzeit', 'text', p.time, 'z. B. 19.00 Uhr'), fld('place', 'Ort', 'text', p.place)) : '',
      fld('link', 'Link für mehr Informationen (optional)', 'url', p.link, 'https://…'),
      h('div', { class: 'bar' }, h('button', { class: 'p', id: 'btn-pub', onclick: function () { save(1); } }, 'Veröffentlichen'), h('button', { id: 'btn-draft', onclick: function () { save(0); } }, 'Als Entwurf speichern'), h('button', { onclick: list }, 'Abbrechen'),
        p.id ? h('button', { class: 'd', id: 'btn-del', onclick: function () { if (confirm('Diesen Beitrag endgültig löschen?')) api('delete', { id: p.id }).then(function () { say('Beitrag gelöscht.'); return load(); }).catch(function (e) { say(e.message, true); }); } }, 'Löschen') : ''));
    function save(pub) { var b = { id: p.id, kind: p.kind, published: pub, body: f.body.value }; Object.keys(f).forEach(function (k) { if (k !== 'body') b[k] = f[k].value; }); api('save', b).then(function () { say(pub ? 'Veröffentlicht. Auf der Website sichtbar in etwa einer Minute.' : 'Entwurf gespeichert.'); return load(); }).catch(function (e) { say(e.message, true); }); }
    app.replaceChildren(form); say(''); scrollTo({ top: 0 }); f.title.focus();
  }
  load();
})();
