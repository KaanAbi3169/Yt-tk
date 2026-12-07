/* =====================  UI / Steuerung / Hauptschleife  ===================== */
const IC={
 coin:'<svg class="ic" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#ffcb2e" stroke="#b88a00" stroke-width="2.5"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="#e8a800" stroke-width="2"/><path d="M19.5 11.2a5 5 0 100 9.6M10 14h8M10 18h8" fill="none" stroke="#9a6d00" stroke-width="2.2" stroke-linecap="round"/></svg>',
 bolt:'<svg class="ic" viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 10-13h-6z"/></svg>',
 gear:'<svg class="ic" viewBox="0 0 24 24"><path d="M19.4 13a7.5 7.5 0 000-2l2-1.5-2-3.4-2.3.9a7.5 7.5 0 00-1.7-1L15 3H9l-.4 2.5a7.5 7.5 0 00-1.7 1l-2.3-.9-2 3.4 2 1.5a7.5 7.5 0 000 2l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 001.7 1L9 21h6l.4-2.5a7.5 7.5 0 001.7-1l2.3.9 2-3.4z"/><circle cx="12" cy="12" r="3" fill="#2c3550"/></svg>',
 factory:'<svg class="ic" viewBox="0 0 24 24"><path d="M2 21V9l6 3.5V9l6 3.5V4h3v8.5l5-2.5v11z"/><rect x="5" y="15" width="3" height="3" fill="#fff" opacity=".6"/><rect x="11" y="15" width="3" height="3" fill="#fff" opacity=".6"/></svg>',
 flask:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 2h6v2l-1 1v4.5l5.5 9.5a2 2 0 01-1.7 3H6.2a2 2 0 01-1.7-3L10 9.5V5L9 4z"/><path d="M7.5 16h9" stroke="#fff" stroke-width="1.6" opacity=".6"/></svg>',
 target:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="2" /></svg>',
 clip:'<svg class="ic" viewBox="0 0 24 24"><path d="M7 3h10a2 2 0 012 2v16H5V5a2 2 0 012-2z"/><rect x="9" y="1.5" width="6" height="4" rx="1.5" fill="#2c3550"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4" stroke="#2c3550" stroke-width="1.8"/></svg>',
 trophy:'<svg class="ic" viewBox="0 0 24 24"><path d="M7 3h10v6a5 5 0 01-10 0z"/><path d="M5 4H2.5v2.5A3.5 3.5 0 006 10M19 4h2.5v2.5A3.5 3.5 0 0118 10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 14h2v3h3.5v3h-9v-3H11z"/></svg>',
 user:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M4 21c0-5 3.5-8 8-8s8 3 8 8z"/></svg>',
 wrench:'<svg class="ic" viewBox="0 0 24 24"><path d="M21.5 6.5l-3.8 3.8-2.8-.9-.9-2.8 3.8-3.8a6 6 0 00-7.6 7.6L2.5 17.5a2 2 0 003 3l7.1-7.1a6 6 0 008.9-6.9z"/></svg>',
 hammer:'<svg class="ic" viewBox="0 0 24 24"><path d="M14 3l7 7-3 3-1.5-1.5-9.5 9.5-3.5-3.5L12 7.5 10.5 6z"/></svg>',
 lock:'<svg class="ic" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
 up:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 2l8 9h-5v11H9V11H4z"/></svg>',
 warn:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 2L23 21H1z"/><rect x="11" y="9" width="2" height="6" fill="#fff"/><rect x="11" y="16.5" width="2" height="2" fill="#fff"/></svg>',
 rotL:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 4a8 8 0 11-8 8H2l3.5-4.5L9 12H6a6 6 0 106-6V4z"/></svg>',
 rotR:'<svg class="ic" viewBox="0 0 24 24" style="transform:scaleX(-1)"><path d="M12 4a8 8 0 11-8 8H2l3.5-4.5L9 12H6a6 6 0 106-6V4z"/></svg>',
 center:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" stroke-width="2.4"/></svg>',
 snd:'<svg class="ic" viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
 mute:'<svg class="ic" viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2.2"/></svg>',
 chev:'<svg class="ic" viewBox="0 0 24 24"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
 prev:'<svg class="ic" viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
 next:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
 star:'<svg class="ic" viewBox="0 0 24 24"><path d="M12 2l3 7 7.5.6-5.7 4.9 1.8 7.4L12 17.8 5.4 21.9l1.8-7.4L1.5 9.6 9 9z"/></svg>'};
/* ---------- UI-Zustand ---------- */
const UI={sheet:'closed',st:0,info:false,title:true,placing:null,pmode:null,bm:false,bsel:null,anal:0};
let lastHTML='';
const tierOf2=tierOf;
const tierL=i=>built(i)?tierOf2(S.u[i].lv):0;
/* ---------- Effekte ---------- */
const FX={
 pop(i,txt,col){if(!S.u[i])return;const p=W3.posOf(i),y=W3.stationTop(i)*0.8;const s=W3.screen(p[0],y,p[1]);this.at(s.x,s.y,txt,col);},
 at(x,y,txt,col){const d=document.createElement('div');d.className='fxp';d.textContent=txt;d.style.left=x+'px';d.style.top=y+'px';if(col)d.style.color=col;$('fx').appendChild(d);setTimeout(()=>d.remove(),1450);while($('fx').children.length>14)$('fx').firstChild.remove();},
 clear(){$('fx').innerHTML='';}};
/* ---------- Kamera-Steuerung (Touch) ---------- */
const gl=$('gl');const ptrs=new Map();let tap=null,pinch=null;
gl.addEventListener('pointerdown',e=>{unlockAudio();try{gl.setPointerCapture(e.pointerId);}catch(_){}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(ptrs.size===1)tap={x:e.clientX,y:e.clientY,t:performance.now(),moved:0};else{tap=null;pinch=pinchInfo();}});
gl.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(ptrs.size===1){if(tap)tap.moved+=Math.abs(dx)+Math.abs(dy);if(!tap||tap.moved>6)W3.pan(dx,dy);}
 else if(ptrs.size===2&&pinch){const n=pinchInfo();W3.zoomBy(n.d/pinch.d);let da=n.a-pinch.a;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;if(Math.abs(da)>0.003)W3.rotateBy(-da);
  W3.pan((n.cx-pinch.cx),(n.cy-pinch.cy));pinch=n;}});
function pinchInfo(){const a=[...ptrs.values()];if(a.length<2)return null;const dx=a[1].x-a[0].x,dy=a[1].y-a[0].y;return {d:Math.hypot(dx,dy)||1,a:Math.atan2(dy,dx),cx:(a[0].x+a[1].x)/2,cy:(a[0].y+a[1].y)/2};}
function endPtr(e){ptrs.delete(e.pointerId);
 if(tap&&e.type==='pointerup'&&tap.moved<10&&performance.now()-tap.t<450){const r=W3.pick(e.clientX,e.clientY);
  if(r&&r.slot!==undefined&&UI.pmode){const sl=r.slot;let ok=false;if(UI.pmode==='extra')ok=buildExtra(UI.placing,sl)!==undefined;else if(UI.pmode==='move'){moveUnit(UI.pi,sl);ok=S.u[UI.pi].slot===sl;}else if(UI.pmode==='restore'){restoreUnit(UI.pi,sl);ok=!S.u[UI.pi].stored;}if(ok)stopPlacing();}
  else if(r&&r.unit!==undefined&&!UI.pmode){if(UI.bm){UI.bsel=r.unit;W3.selectRing(r.unit);render(true);}else selectStation(r.unit);}}
 tap=null;if(ptrs.size<2)pinch=null;}
gl.addEventListener('pointerup',endPtr);gl.addEventListener('pointercancel',endPtr);
gl.addEventListener('wheel',e=>{e.preventDefault();W3.zoomBy(e.deltaY<0?1.12:.9);},{passive:false});
/* ---------- Auswahl / Sheets / Platzieren ---------- */
function openSheet(k){(S.seen||(S.seen={}))[k]=1;UI.sheet=k;W3.setShift(k==='closed'?0:.42);render(true);}
function selectStation(i){W3.userMoved=true;UI.st=i;UI.sheet='st';W3.focus(i,2.0);W3.setShift(.42);render(true);}
function closeSheet(){UI.sheet='closed';W3.setShift(0);render(true);}
function navTo(k){if(UI.sheet===k)closeSheet();else openSheet(k);}
function stepSt(d){const n=S.u.length;selectStation((UI.st+d+n)%n);}
function setBuy(m){S.buyMul=m;render(true);}
function startPlacing(t){if(!typeBuilt(t)||unitsOf(t).length>=TYPES[t].max||anyBuilding())return SFX.err();if(S.money<extraCost(t))return SFX.err();UI.pmode='extra';UI.placing=t;UI.sheet='closed';W3.setShift(0);W3.setPlacing(t);W3.userMoved=true;W3.CS.gzoom=1.0;render(true);}
function stopPlacing(){UI.placing=null;UI.pmode=null;UI.pi=null;W3.setPlacing(null);render(true);}
function startMove(i){UI.pmode='move';UI.pi=i;UI.placing=S.u[i].t;W3.setPlacing(S.u[i].t);W3.userMoved=true;render(true);}
function startRestore(i){UI.pmode='restore';UI.pi=i;UI.placing=S.u[i].t;UI.sheet='closed';W3.setShift(0);W3.setPlacing(S.u[i].t);W3.userMoved=true;render(true);}
function toggleBM(){UI.bm=!UI.bm;(S.seen||(S.seen={})).bm=1;UI.bsel=null;W3.selectRing(null);if(UI.bm){UI.sheet='closed';W3.setShift(0);}else if(UI.pmode)stopPlacing();render(true);}
function thumbOf(t,tier){return W3.thumb(t,tier||0);}
const unitThumb=i=>S.u[i].lv>0&&built(i)?W3.thumb(S.u[i].t,tierL(i)):W3.thumb(99,0);
/* ---------- Sheet-Inhalte ---------- */
const bar=(p,c)=>`<div class="pb ${c||''}"><i style="width:${clampf(p,0,1)*100}%"></i></div>`;
const clampf=(x,a,b)=>Math.max(a,Math.min(b,x));
function stSheet(i){
 const u=S.u[i],T=TYPES[u.t],b=built(i),L=u.lv;const lq=lineQ();
 let h=`<div class="nav2"><button onclick="stepSt(-1)">${IC.prev}</button><button onclick="stepSt(1)">${IC.next}</button></div>`;
 if(constructing(i)){const sec=(u.bt-now())/1000,tot=Math.max(1,(u.bt-(u.bt-BT[ORDER.indexOf(T.id)]*1000))/1000);return h+`<div class="card"><div class="hd"><img class="thumb" src="${unitThumb(i)}"><div style="flex:1"><div class="nm">${T.n}</div><div class="sub">Baustelle</div></div></div>
  <div class="kv" style="margin-top:8px">Fertigstellung in <b>${formatDuration(sec)}</b></div>${bar(1-sec/Math.max(sec,BT[ORDER.indexOf(T.id)]||sec),'y')}
  <div class="btnrow"><button class="btn or" ${S.money>=speedCost(sec)?'':'disabled'} onclick="speedBuild(${i})">${IC.bolt} Beschleunigen<small>${eur(speedCost(sec))}</small></button></div></div>`;}
 const c=cap(i),bott=lq.who===u.t,prodStage=T.val>0;
 const nm=MS.find(m=>m[0]>L),prev=MS.filter(m=>m[0]<=L).pop(),from=prev?prev[0]:0,to=nm?nm[0]:L,pr=nm?(L-from)/(to-from):1;
 const lc=lvCap(i),atCap=L>=lc,mul=S.buyMul,room=lc-L,n=mul==='max'?Math.max(1,maxBuy(i)):Math.min(mul,room),cost=upCost(i,Math.max(1,n));
 const mi=Math.max(0,MS.findIndex(m=>m[0]>L)-2);
 const msH=MS.slice(mi,mi+5).map(m=>`<div class="${L>=m[0]?'done':''}"><span>${L>=m[0]?'✓':IC.lock}</span>${m[0]}<br><b>×${m[1]}</b></div>`).join('');
 const mod=modernizing(i);
 let act;
 if(u.br)act=`<button class="btn red" onclick="repair(${i})">${IC.wrench} Notreparatur<small>${eur(partCost((u.fault&&u.fault.part)||'v')*2)}</small></button>`;
 else if(mod){const sec=(u.ut-now())/1000;act=`<button class="btn or" ${S.money>=speedCost(sec)?'':'disabled'} onclick="speedMod(${i})">${IC.bolt} Umbau beschleunigen<small>${eur(speedCost(sec))}</small></button>`;}
 else if(atCap){act=u.ct>=LVCAP.length-1?`<button class="btn" disabled>Maximale Ausbaustufe</button>`:`<button class="btn gr" ${S.money>=modCost(i)?'':'disabled'} onclick="modernize(${i})">${IC.hammer} Modernisieren<small>${eur(modCost(i))} · ${formatDuration(modTime(i))}</small></button>`;}
 else act=`<button class="btn" ${S.money>=cost?'':'disabled'} onclick="buy(${i},'${mul}')">${IC.up} Verbessern${mul==='max'||mul>1?' ×'+n:''}<small>${eur(cost)}</small></button>`;
 const cnt=unitsOf(u.t).length,extraOk=cnt<T.max,ec=extraCost(u.t);
 h+=`<div class="card"><div class="hd"><img class="thumb" src="${unitThumb(i)}"><div style="flex:1"><div class="nm">${T.n}</div><div class="sub">Level ${L} / ${lc} · Grundfläche ${(T.fp?T.fp[0]:1)+'×'+(T.fp?T.fp[1]:1)} · ${IC.user} ${u.wk}/5 ${u.br?'<span class="tag">STÖRUNG</span>':''}${bott?'<span class="tag o">ENGPASS</span>':''}${mod?'<span class="tag o">UMBAU</span>':''}</div></div></div>
 <div class="bar g"><span>Kapazität</span><span>${fmt(c)}/s</span></div>
 ${mod?`<div class="kv" style="margin-top:6px">Umbau fertig in <b>${formatDuration((u.ut-now())/1000)}</b> (Leistung 40 %)</div>`:''}
 ${faultCard(i)}${wearCard(i)}${logCard(u.t)}${tradeCard(u.t)}
 <div class="mult">${[1,10,100,'max'].map(m=>`<button class="${S.buyMul===m?'on':''}" onclick="setBuy(${typeof m==='number'?m:"'max'"})">${m==='max'?'MAX':'×'+m}</button>`).join('')}</div>
 <div class="btnrow">${act}
 <button class="btn or" onclick="hire(${i})">${IC.user} Personal<small>${opsAt(i).length}/3 Operatoren</small></button></div>

 <div class="btnrow"><button class="btn gr" ${extraOk&&S.money>=ec&&!anyBuilding()?'':'disabled'} onclick="startPlacing(${u.t})">${IC.hammer} Weitere Maschine platzieren (${cnt}/${T.max})<small>${extraOk?eur(ec):'Maximum erreicht'}</small></button></div>
 <div class="info-h" onclick="UI.info=!UI.info;render(true)"><span>Produktionsinfo</span><span style="transform:rotate(${UI.info?180:0}deg)">${IC.chev}</span></div>
 ${UI.info?`<div class="ds">${T.d}</div><div class="ds" style="font-size:10.5px">Beschreibung nach den Betriebsunterlagen; Preise, Kosten und Leistungen im Spiel sind Spielwerte.</div>${prodStage?`<div class="kv">Wert je Einheit <b>${eur(T.val*priceMult()*INC_SCALE)}</b></div><div class="kv">Einnahmen der Linie <b>${eur(income())}/s</b></div>`:''}
 <div class="kv">Auslastung <b>${nf0(W3.vis.util[i]*100)} %</b></div>${bar(W3.vis.util[i],'g')}
 <div class="kv" style="margin-top:6px">Nächster Meilenstein <b>${nm?'Lv '+nm[0]+' · ×'+nm[1]:'MAX'}</b></div>${bar(pr)}<div class="ms">${msH}</div>`:''}</div>`;
 return h;}
function tradeCard(t){if(TYPES[t].id!=='annahme')return '';
 const a=sellable(),pr=sellPrice(),nm=S.trade.mkt+1<MKT.length;
 return `<div class="info-h" style="border-top:0"><span>Vertrieb</span><span>${MKT[S.trade.mkt].n}</span></div>
 <div class="kv">Einkauf je Einheit <b>${eur(unitCost('chips'))}</b></div><div class="kv">Hackschnitzel-Verkauf <b>${eur(pr)}</b></div><div class="kv">Verkäufer <b>Stufe ${S.trade.seller}/20</b> · Abholung Fertigware <b>${formatDuration(pickupDelay())}</b></div>
 <div class="ds">Dieselben Verkäufer: höherer Hackschnitzelpreis und kürzere Abholung der Platten. Der Euro-Betrag der Lagerware bleibt der einbehaltene Lagerwert.</div>
 <div class="kv">Verkaufbar (Reserve ${nf0(reserveFrac()*100)} % bleibt) <b>${fmt(a)}</b></div>
 <div class="btnrow"><button class="btn gr" ${a<1?'disabled':''} onclick="sellChips()">Schnitzel verkaufen<small>${eur(a*pr)}</small></button><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae;color:#26304a" onclick="S.trade.auto=!S.trade.auto;render(true)">Auto-Verkauf: ${S.trade.auto?'AN':'AUS'}<small style="color:#5b3fd6">Silo &gt; 90 % · Lager früher</small></button></div>
 <div class="btnrow"><button class="btn" ${S.trade.seller>=20||S.money<sellerCost()?'disabled':''} onclick="buySeller()">Verkäufer verbessern<small>${S.trade.seller>=20?'max':eur(sellerCost())}</small></button><button class="btn" ${!nm||S.money<mktCost(S.trade.mkt+1)?'disabled':''} onclick="buyMkt()">${nm?'Neuer Markt: '+MKT[S.trade.mkt+1].n:'Alle Märkte'}<small>${nm?eur(mktCost(S.trade.mkt+1)):''}</small></button></div>`;}
function logCard(t){const id=TYPES[t].id;const k=id==='annahme'?'chips':id==='brennstoff'?'fuel':null;if(!k)return '';
 const active=logActive(k);const fr=siloFrac(k),f=S.fleet[k];
 const col=fr<.10?'r':fr<.3?'w':'g';
 let h=`<div class="info-h" style="border-top:0"><span>Logistik · ${KN[k]}</span><span>${active?nf0(fr*100)+' %':'inaktiv'}</span></div>`;
 if(!active)return h+`<div class="ds">Wird aktiv, sobald die Anlage gebaut ist.</div>`;
 h+=`<div class="pb ${col==='r'?'r':col==='w'?'y':'g'}"><i style="width:${fr*100}%"></i></div>`;
 h+=`<div class="kv" style="margin-top:4px">Silo <b>${fmt(S.sil[k])} / ${fmt(siloCap(k))}</b></div><div class="kv">Verbrauch <b>${consumes(k)?fmt(demand(k,lineQ().q))+'/s':'– (Energieanlage fehlt)'}</b></div><div class="kv">Anlieferung <b>${fmt(f.d.length*truckLoad(k)/(awayT(k)+unloadT(k)))}/s</b> · ${f.d.length} LKW</div>`;
 if(S.halt[k])h+=`<div class="hint2" style="background:#fde4e0;border-color:#e08b80;color:#6a2a22">Silo unter 10 % – die Produktion steht, bis es wieder 25 % erreicht.</div>`;
 h+=`<div class="btnrow" style="flex-wrap:wrap">`+['vol','spd','drv','park'].map(id=>{const L=fleetLv(k,id),m=FLV[id],done=L>=m.max,c=done?0:fleetCost(k,id);return `<button class="btn" style="flex:1 1 46%;font-size:11px" ${done||S.money<c?'disabled':''} onclick="fleetBuy('${k}','${id}')">${m.n} (${L}/${m.max})<small>${done?'max':eur(c)}</small></button>`;}).join('')+`</div>`;
 return h;}
function listSheet(){
 const lq=lineQ();
 let h=`<div class="btnrow" style="margin:0 0 8px"><button class="btn" onclick="openSheet('warte')">Leitwarte öffnen</button></div><div class="sum"><div>Produkt<b>${TYPES[TI[lastProd()]].prod}</b></div><div>Durchsatz<b>${fmt(lq.q)}/s</b></div><div>Einnahmen<b>${eur(income())}/s</b></div></div>`;
 ORDER.forEach(id=>{const t=TI[id],T=TYPES[t],us=unitsOf(t),nb=nextType()===t;
  if(!us.length){h+=`<div class="row ${nb?'':'lockd'}"><img class="thumb" src="${thumbOf(99,0)}"><div class="mid"><div class="nm" style="font-size:13px">${T.n}</div><div class="sub">${nb?'Bauzeit '+formatDuration(BT[ORDER.indexOf(id)]):'Gesperrt'}</div></div>${nb?`<button class="btn gr" style="padding:7px 8px;font-size:11px;flex:none;width:92px" ${S.money>=T.build&&!anyBuilding()?'':'disabled'} onclick="buildType(${t});render(true)">${IC.hammer}<small>${eur(T.build)}</small></button>`:IC.lock}</div>`;return;}
  us.forEach((i,k)=>{const u=S.u[i];h+=`<div class="row" onclick="selectStation(${i})"><img class="thumb" src="${unitThumb(i)}"><div class="mid"><div class="nm" style="font-size:13px">${T.n}${us.length>1?' #'+(k+1):''}</div>
   <div class="sub">${constructing(i)?'Im Bau · '+formatDuration((u.bt-now())/1000):`Level ${u.lv}/${lvCap(i)} · ${fmt(cap(i))}/s ${lq.who===t?'<span class="tag o">ENGPASS</span>':''}${u.br?'<span class="tag">STÖRUNG</span>':''}${modernizing(i)?'<span class="tag o">UMBAU</span>':''}`}</div>${built(i)?bar(W3.vis.util[i],'g'):''}</div>
   ${built(i)?(u.lv>=lvCap(i)?`<button class="btn gr" style="padding:7px 8px;font-size:11px;flex:none;width:92px" ${S.money>=modCost(i)&&!modernizing(i)?'':'disabled'} onclick="event.stopPropagation();modernize(${i})">${IC.hammer}<small>${eur(modCost(i))}</small></button>`:`<button class="btn" style="padding:7px 8px;font-size:11px;flex:none;width:92px" ${S.money>=upCost(i,1)?'':'disabled'} onclick="event.stopPropagation();buy(${i},1)">${IC.up}<small>${eur(upCost(i,1))}</small></button>`):''}</div>`;});});
 return h;}
function resSheet(){
 let h=`<h3>Forschung (${S.rq.length}/${resSlots()} Labore belegt)</h3>`;h+=`<div class="seg"><button class="${UI.resV!=='liste'?'on':''}" onclick="UI.resV='baum';render(true)">Baum</button><button class="${UI.resV==='liste'?'on':''}" onclick="UI.resV='liste';render(true)">Liste</button></div>`;
 S.rq.forEach(q=>{const r=RES.find(x=>x.id===q.id),sec=(q.end-now())/1000;h+=`<div class="card goal"><div class="nm" style="font-size:14px">${r.n} → Stufe ${rl(q.id)+1}</div><div class="kv" style="margin-top:6px">Fertig in <b>${formatDuration(sec)}</b></div><div class="pb y"><i style="width:${(1-(q.end-now())/q.dur)*100}%"></i></div><div class="btnrow"><button class="btn or" ${S.money>=speedCost(sec)*1.5?'':'disabled'} onclick="speedRes('${q.id}')">${IC.bolt} Beschleunigen<small>${eur(speedCost(sec)*1.5)}</small></button></div></div>`;});
 h+=UI.resV==='liste'?RES.map(r=>{const lk=resLocked(r),l=rl(r.id),done=l>=r.max,busy=S.rq.some(q=>q.id===r.id),c=done?0:r.c(l),free=S.rq.length<resSlots();
 return `<div class="card"><div class="nm">${r.n}${lk?' 🔒':''}</div><div class="ds">${r.d}${lk?'<br><b>Benötigt: '+RES.find(x=>x.id===r.req[0]).n+' Stufe '+r.req[1]+'</b>':''}</div><div class="kv">Stufe <b>${l}/${r.max}</b>${done?'':` · Dauer <b>${formatDuration(r.t(l))}</b>`}</div><div class="pb"><i style="width:${l/r.max*100}%"></i></div><div class="btnrow"><button class="btn" ${lk||done||busy||!free||S.money<c?'disabled':''} onclick="startRes('${r.id}')">${lk?'Gesperrt':done?'Erledigt':busy?'In Arbeit':!free?'Alle Labore belegt':'Erforschen'}<small>${done||busy?'':eur(c)}</small></button></div></div>`;}).join(''):resTree();
 return h;}
function ordSheet(){
 let h='';
 {const st=fgStock(),cp=fgCap(),lv=S.fgLv||0,fr=S.fgFree||0,rs=fgReserved();const ft=S.fgTruck?`<div class="kv">LKW für freie Ware <b>in ${formatDuration((S.fgTruck.eta-now())/1000)}</b></div>`:'';h+=`<div class="card"><div class="nm" style="font-size:14px">Fertigwarenlager (Stufe ${lv}/5)</div><div class="kv">Bestand <b>${fmt(st)} / ${fmt(cp)}</b></div><div class="pb ${st>cp*.9?'r':'y'}"><i style="width:${Math.min(100,cp?st/cp*100:0)}%"></i></div><div class="kv">Reserviert <b>${fmt(rs)}</b> · frei <b>${fmt(fr)}</b> · <b>${eur(S.fgFreeVal||0)}</b></div><div class="kv">Vertrieb <b>Verkäufer ${S.trade.seller||0}/20 · Abholung ${formatDuration(pickupDelay())}</b></div>${ft}<div class="btnrow"><button class="btn gr" ${fr>1e-6?'':'disabled'} onclick="fgSellNow()">Lagerware verkaufen<small>${eur(S.fgFreeVal||0)}</small></button><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae;color:#26304a" onclick="S.trade.auto=!S.trade.auto;render(true)">Auto: ${S.trade.auto?'AN':'AUS'}</button><button class="btn" ${lv>=5||S.money<fgUpCost()?'disabled':''} onclick="fgUpgrade()">Erweitern<small>${lv>=5?'max':eur(fgUpCost())}</small></button></div><div class="ds">${nf0(FG_KEEP*100)} % ohne Auftrag liegen hier statt in der Kasse. Verkauf zahlt genau diesen Wert. Auto-Verkauf (auch an der Annahme) holt die Ware früher ab, ohne den Betrag zu erhöhen.</div></div>`;}
 h+=`<h3>Aktive Aufträge (${S.orders.length}/${ORD_MAX()})</h3>`;
 if(!S.orders.length)h+='<div class="card">Keine aktiven Aufträge. Nimm eine Anfrage an – Kunden zahlen gut, wenn du die Liefermenge in der Zeit schaffst.</div>';
 S.orders.forEach(o=>{const left=(o.end-now())/1000,p=o.prog/o.target;const tr=o.truck?`<div class="kv">Abhol-LKW <b>${o.truck.fin?'Endabholung':'Teillieferung'} in ${formatDuration((o.truck.eta-now())/1000)}</b></div>`:'';h+=`<div class="card goal"><div class="nm" style="font-size:14px">${esc(o.cust)}</div><div class="kv">Produkt <b>${o.variant||"Dämmplatte"}</b></div><div class="kv" style="margin-top:6px">Produziert <b>${fmt(o.prog)} / ${fmt(o.target)}</b></div><div class="kv">Abgeholt <b>${fmt(o.ship||0)}</b></div><div class="kv">Charge <b>C-${o.bn||'–'}${o.qs&&o.prog?' · Ø Q '+nf0(o.qs/o.prog*100)+' %':''}</b></div>${tr}<div class="pb y"><i style="width:${Math.min(100,p*100)}%"></i></div><div class="kv" style="margin-top:6px">Restzeit <b>${formatDuration(left)}</b></div><div class="kv">Belohnung <b>${eur(o.reward)} + 1 Ruf</b></div></div>`;});
 h+=`<h3>Neue Anfragen</h3>`;
 if(!S.offers.length)h+='<div class="card">Aktuell keine Anfragen. Neue kommen alle paar Minuten.</div>';
 S.offers.forEach(o=>{h+=`<div class="card"><div class="nm" style="font-size:14px">${esc(o.cust)}</div><div class="kv">Produkt <b>${o.variant||"Dämmplatte"}</b></div><div class="kv">Klasse <b>${o.cls||'Standard'} (ab ${nf0((o.minq||.85)*100)} %)</b></div><div class="kv">Deine Qualität <b style="color:${(!labActive()||quality()>=(o.minq||.85))?'#2f8a46':'#c1281d'}">${labActive()?nf0(quality()*100)+' %':'–'}</b></div><div class="kv">Menge <b>${fmt(o.target)} in ${formatDuration(o.dur)}</b></div><div class="kv">Belohnung <b>${eur(o.reward)}</b></div><div class="kv">Bindet <b>${nf0(ORD_SH*100)} % des Durchsatzes (kein Normalverkauf dafür)</b></div><div class="kv">Normalverkauf dieser Menge <b>${eur(o.target*TYPES[TI[lastProd()]].val*priceMult()*xM()*INC_SCALE)}</b></div><div class="kv">Erwarteter Mehrgewinn <b style="color:#2f8a46">${eur(o.reward-o.target*TYPES[TI[lastProd()]].val*priceMult()*xM()*INC_SCALE)}</b></div><div class="kv">Schwierigkeit <b>${o.f<1.3?'machbar':o.f<1.6?'anspruchsvoll':'sehr anspruchsvoll'}</b></div><div class="kv">Verfällt in <b>${formatDuration((o.exp-now())/1000)}</b></div><div class="btnrow"><button class="btn gr" ${S.orders.length>=ORD_MAX()?'disabled':''} onclick="acceptOffer(${o.id})">Annehmen</button><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae" onclick="declineOffer(${o.id})">Ablehnen</button></div></div>`;});
 h+=`<p class="small">Tipp: Du brauchst mehr Durchsatz als jetzt. Verbessere die Engpass-Anlage, während der Auftrag läuft. Erfüllte Aufträge steigern deinen Ruf (+2 % Einnahmen je Punkt).</p>`;
 return h;}
function goalSheet(){const a=activeGoals();let h=`<h3>Ziele</h3>`;if(!a.length)h+='<div class="card">Alle Ziele erledigt!</div>';
 a.forEach(g=>{const ok=g.chk();const p=ok?1:g.pr();h+=`<div class="card goal"><div class="nm" style="font-size:14px">${g.t}</div><div class="pb y" style="margin:6px 0"><i style="width:${p*100}%"></i></div><div class="kv">Belohnung <b>${eur(Math.max(100,income()*300))}</b></div><div class="btnrow"><button class="btn gr" ${ok?'':'disabled'} onclick="claimGoal('${g.k}')">${ok?'Abholen':nf0(p*100)+' %'}</button></div></div>`;});
 return h+awardCard();}
function warteSheet(){
 const lq=lineQ(),m=modeM(),inc=income(),ox=opexRate(),an=analyze();
 let h=`<h3>Leitwarte</h3><div class="sum"><div>Durchsatz<b>${fmt(lq.q)}/s</b></div><div>Einnahmen<b>${eur(inc)}/s</b></div><div>Betriebskosten<b>${eur(ox)}/s</b></div></div>
 <div class="card"><div class="nm" style="font-size:14px">Betriebsmodus</div><div class="seg">${Object.entries(MODES).map(([k,v])=>`<button class="${S.mode===k?'on':''}" onclick="setMode('${k}')">${v.n}</button>`).join('')}</div><div class="ds">${m.d}</div>
 <div class="kv">Leistung <b>×${m.cap}</b></div><div class="kv">Energiekosten <b>${nf0(m.opex*100)} % der Einnahmen</b></div><div class="kv">Störungshäufigkeit <b>×${m.wear}</b></div><div class="kv">Netto (Einnahmen − Betrieb) <b>${eur(inc-ox)}/s</b></div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Ursachen & Hinweise</div>`+(an.length?an.slice(0,8).map(a=>`<div class="ds" style="color:${a.sev>=3?'#c1281d':a.sev===2?'#b86b00':a.sev===1?'#6c7590':'#2a7a40'};margin:5px 0;${a.unit>=0?'cursor:pointer':''}" ${a.unit>=0?`onclick="selectStation(${a.unit})"`:''}>${a.sev>=3?'● ':a.sev===2?'▲ ':'• '}${a.text}</div>`).join(''):'<div class="ds">Keine Auffälligkeiten.</div>')+`</div>`;
 const en=typeCap(TI.energie),use=['refiner','trockner','presse'].reduce((a,id)=>a+(typeBuilt(TI[id])?typeCap(TI[id]):0),0)*.6;
 const ratio=en>0?Math.min(1.2,en/Math.max(use,1e-9)):0;
 if(typeBuilt(TI.energie))h+=`<div class="card"><div class="nm" style="font-size:14px">Energie & Dampf <span class="tag" style="background:#8d96a6">abgeleitet</span></div><div class="kv">Kesselauslastung <b>${nf0(Math.min(100,100/Math.max(ratio,.01)*.8))} %</b></div>${bar(Math.min(1,.8/Math.max(ratio,.01)),'g')}<div class="kv">Dampfdruck <b>${nf0(14+6*Math.min(1,ratio))} bar</b></div><div class="kv">Feuerleistung <b>${nf0(23.1*Math.min(1,.4+.6*Math.min(1,.8/Math.max(ratio,.01))))} MW</b></div></div>`;
 h+=schemaCard();h+=`<div class="btnrow"><button class="btn ${UI.anal?'gr':''}" onclick="toggleAnal()">Analyse auf der Karte: ${UI.anal?'AN':'AUS'}</button></div>`;h+=chartsCard();h+=opsCard();
 h+=`<div class="card"><div class="nm" style="font-size:14px">Silos & Logistik</div>`+KINDS.filter(logActive).map(k=>`<div class="kv">${KN[k]}-Silo <b>${nf0(siloFrac(k)*100)} % · ${S.fleet[k].d.length} LKW</b></div>${bar(siloFrac(k),siloFrac(k)<.1?'r':siloFrac(k)<.3?'y':'g')}`).join('')+`</div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Anlagen</div>`+S.u.map((u,i)=>{const st=constructing(i)?'Bau':u.br?'Störung':modernizing(i)?'Umbau':S.halt.chips||S.halt.fuel?'steht':lq.who===u.t&&chainTypes().length>2?'Engpass':'läuft';const col=st==='läuft'?'#2f8a46':st==='Engpass'?'#b86b00':'#c1281d';
  return `<div class="row" style="margin:4px 0;padding:6px" onclick="selectStation(${i})"><div class="mid"><div class="nm" style="font-size:12px">${TY(i).n}</div><div class="sub">Lv ${u.lv} · ${fmt(cap(i))}/s · <b style="color:${col}">${st}</b></div>${built(i)?bar(W3.vis.util[i]||0,'g'):''}</div></div>`;}).join('')+`</div>`;
 return h;}
function toggleAnal(){UI.anal=UI.anal?0:1;render(true);}
function avatar(e){const ini=(e.name.split(' ').map(w=>w[0]).join('')).slice(0,2);return `<svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="23" fill="hsl(${e.hue},45%,62%)"/><circle cx="23" cy="18" r="8" fill="#f1cfae"/><path d="M7 44c2-11 8-15 16-15s14 4 16 15z" fill="hsl(${e.hue},50%,38%)"/><path d="M14 16a9 9 0 0118 0z" fill="#ffd400"/><text x="23" y="41" font-size="9" font-weight="900" fill="#fff" text-anchor="middle" font-family="system-ui">${ini}</text></svg>`;}
const bar5=(v,max)=>`<div class="pb g" style="height:5px;margin:1px 0 3px"><i style="width:${Math.min(100,v/max*100)}%"></i></div>`;
function statRows(e){return `<div class="kv">Tempo <b>${e.speed.toFixed(2)}</b></div>${bar5(e.speed,1.6)}<div class="kv">Qualität <b>${e.quality.toFixed(2)}</b></div>${bar5(e.quality,1.6)}<div class="kv">Zuverlässigkeit <b>${e.reliab.toFixed(2)}</b></div>${bar5(e.reliab,1.6)}`;}
function staffSheet(){
 const nbu=S.u.filter((x,i)=>built(i)).length;
 let h=`<h3>Personal</h3><div class="sum"><div>Mitarbeiter<b>${S.staff.length}</b></div><div>Lohn/s<b>${eur(wagesPerS())}</b></div><div>Moral Ø<b>${nf0(MORALE_AVG)} %</b></div></div>
 <div class="card"><div class="nm" style="font-size:14px">Stellen</div>${RK.map(r=>`<div class="kv">${ROLES[r].n} <b>${activeOf(r)} / ${slotsFor(r)}</b></div>`).join('')}<div class="kv">Reserve <b>${S.staff.filter(e=>e.unit===-2).length} / ${reserveSlots()}</b></div>
 <div class="btnrow" style="flex-wrap:wrap">${RK.map(r=>`<button class="btn s" style="flex:1 1 46%;font-size:11px;background:#c9ced8;box-shadow:0 4px 0 #959cae;color:#26304a" ${S.money<slotCost(r)?'disabled':''} onclick="buySlot('${r}')">+1 Stelle ${ROLES[r].n}<small style="color:#5b3fd6">${eur(slotCost(r))}</small></button>`).join('')}</div>
 <div class="btnrow"><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae;color:#26304a" onclick="S.autoRenew=!S.autoRenew;render(true)">Auto-Verlängerung: ${S.autoRenew?'AN (+8 %)':'AUS'}</button><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae;color:#26304a" onclick="S.vacAuto=S.vacAuto?0:1;render(true)">Urlaubsplanung: ${S.vacAuto?'AUTO':'manuell'}</button></div>
 <div class="kv">Schichtabdeckung <b>${nf0(coverage()*100)} %</b></div><div class="ds">Jede Schicht des Schichtmodells braucht mindestens einen Mitarbeiter (Tippe auf das Schicht-Schild eines Mitarbeiters). Fehlende Schichten senken die Leistung bis −8 %.</div>
 <div class="ds">Ein Spieljahr = 2 h Spielzeit, Verträge laufen 2 Jahre. Fehlende Operatoren senken die Moral.</div></div>`;
 h+=`<h3>Bewerber (${S.apps.length})</h3>`;
 if(!S.apps.length)h+='<div class="card">Keine Bewerbungen. Neue kommen alle paar Minuten.</div>';
 S.apps.forEach(a=>{h+=`<div class="card"><div class="hd">${avatar(a)}<div style="flex:1"><div class="nm" style="font-size:14px">${esc(a.name)}</div><div class="sub">${ROLES[a.role].n} · Stufe ${a.lvl} · ${a.trait}</div></div></div>${statRows(a)}<div class="kv">Lohn <b>${eur(wageOf(Object.assign({},a,{prom:false})))}/s</b> · Antritt <b>${eur(hireCost(a))}</b></div><div class="btnrow"><button class="btn gr" ${S.money<hireCost(a)?'disabled':''} onclick="hireApp(${a.id})">Einstellen</button><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae;color:#26304a" onclick="S.apps=S.apps.filter(x=>x.id!==${a.id});render(true)">Ablehnen</button></div></div>`;});
 h+=`<h3>Belegschaft</h3>`;
 if(!S.staff.length)h+='<div class="card">Noch niemand eingestellt.</div>';
 S.staff.forEach(e=>{const left=e.end-S.pt,warn=left<600;const opts=e.role==='operator'?S.u.map((u,i)=>built(i)?`<option value="${i}" ${e.unit===i?'selected':''}>${TY(i).n}${opsAt(i).length?' ('+opsAt(i).length+'/3)':''}</option>`:'').join(''):'';
  h+=`<div class="card"><div class="hd">${avatar(e)}<div style="flex:1"><div class="nm" style="font-size:14px">${esc(e.name)} ${e.prom?'⭐':''} <span class="tag" style="background:#5b6b8a;cursor:pointer" onclick="cycleShift(${S.staff.indexOf(e)})">${SHN[shiftOf(e)]}</span></div><div class="sub">${ROLES[e.role].n} · Stufe ${e.lvl} · ${e.trait}</div></div></div>
  <div class="kv">Moral <b style="color:${e.morale<40?'#c1281d':'#2f8a46'}">${nf0(e.morale)} %</b>${e.absent>0?' · <b style="color:#b86b00">'+(e.vac?'im Urlaub':'krank')+'</b>':''}</div>${bar5(e.morale,100)}<div class="kv">Erholungsbedarf <b style="color:${restOf(e)>70?'#c1281d':'inherit'}">${nf0(restOf(e))} %</b> <button class="btn s" style="flex:none;padding:3px 8px;font-size:11px" ${e.absent>0?'disabled':''} onclick="vacation(${e.id})">Urlaub</button></div>${statRows(e)}
  <div class="kv">Lohn <b>${eur(wageOf(e))}/s</b> · Vertrag <b style="color:${warn?'#c1281d':'inherit'}">${formatDuration(left)}</b></div>
  <div class="btnrow" style="flex-wrap:wrap"><select style="flex:1 1 100%" onchange="assign(${e.id},this.value)"><option value="-1" ${e.unit===-1?'selected':''}>${e.role==='operator'?'Nicht zugewiesen':'Aktiver Dienst'}</option>${opts}<option value="-2" ${e.unit===-2?'selected':''}>Reserve</option></select>
  <button class="btn" style="flex:1 1 30%;font-size:11px" ${e.lvl>=10||S.money<trainCost(e)?'disabled':''} onclick="train(${e.id})">Weiterbilden<small>${eur(trainCost(e))}</small></button>
  <button class="btn gr" style="flex:1 1 30%;font-size:11px" ${e.prom||e.lvl<5||S.money<promoCost(e)?'disabled':''} onclick="promote(${e.id})">${e.prom?'Fachkraft':'Befördern'}<small>${e.prom?'':e.lvl<5?'ab Stufe 5':eur(promoCost(e))}</small></button>
  <button class="btn or" style="flex:1 1 30%;font-size:11px" ${S.money<staffRate()*900?'disabled':''} onclick="moraleBonus(${e.id})">Prämie<small>${eur(staffRate()*900)}</small></button>
  ${warn?`<button class="btn gr" style="flex:1 1 46%;font-size:11px" onclick="renew(${e.id},.05)">Verlängern +5 %</button><button class="btn" style="flex:1 1 46%;font-size:11px" onclick="renew(${e.id},.15)">Verlängern +15 %</button>`:''}
  <button class="btn red" style="flex:1 1 100%;font-size:11px" onclick="if(window.__fa===${e.id}){window.__fa=0;fire(${e.id});}else{window.__fa=${e.id};render(true);toast('Nochmal tippen zum Kündigen');}">${window.__fa===e.id?'Wirklich kündigen?':'Kündigen'}</button></div></div>`;});
 return h;}
function labSheet(){labInit();const q=quality(),parts=qualityParts();
 let h=`<h3>Labor & Qualität</h3>`;
 if(!labActive())return h+'<div class="card">Das Labor wird mit der Dampfpresse freigeschaltet. Der Bauplatz liegt westlich vom Büro; das Gebäude wächst mit der Laborstufe.</div>';
 h+=`<div class="sum"><div>Qualität<b>${nf0(q*100)} %</b></div><div>Preisfaktor<b>×${qualityMult().toFixed(2)}</b></div><div>Labor<b>Stufe ${S.lab.lv}</b></div></div>
 <div class="card"><div class="nm" style="font-size:14px">Einflussfaktoren</div>${parts.map(x=>`<div class="kv">${x.n} <b style="color:${x.v<0?'#c1281d':x.v>0?'#2f8a46':'inherit'}">${x.v>=0?'+':''}${(x.v*100).toFixed(1).replace('.',',')} %</b></div>`).join('')}
 <div class="ds">Das Laborgebäude steht westlich vom Büro und wächst mit der Stufe. Kundenklassen: Standard ab 85 %, Premium ab 100 %, Hochleistung ab 112 %. Reklamationen beziehen sich auf die Charge (Durchschnitt über die Produktionszeit), nicht auf den Momentwert.</div>
 <div class="btnrow"><button class="btn gr" ${S.lab.lv>=10||S.money<labCost()?'disabled':''} onclick="labBuy()">Labor ausbauen<small>${S.lab.lv>=10?'max':eur(labCost())}</small></button></div>
 <div class="ds">Je Stufe: +3 % Qualität, −3 % Latexverbrauch (max 30 %), ab Stufe 5 halb so viele zufällige Reklamationen.</div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Chargenprotokoll</div>${(S.blog||[]).length?S.blog.map(b=>`<div class="kv">C-${b.bn} ${esc(b.cust)} <b style="color:${b.bad?'#c1281d':'#2f8a46'}">Ø ${nf0(b.q*100)} % / ${nf0(b.minq*100)} %${b.bad?' ✗ '+b.why:' ✓'}</b></div>`).join(''):'<div class="ds">Noch keine ausgelieferte Charge. Die Qualität einer Lieferung ist der Durchschnitt über die Produktionszeit des Auftrags – nicht der Momentwert bei Abholung.</div>'}</div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Latex in Produktion</div><div class="seg" style="flex-wrap:wrap">${GK.map(k=>`<button class="${S.latex.grade===k?'on':''}" onclick="setGrade('${k}')">${GRADES[k].n.replace('-Latex','').replace('Günstiges','Günstig').replace('Hochwertiges','Hochwertig')}</button>`).join('')}</div><div class="ds">${GRADES[S.latex.grade].d} · Qualität ${GRADES[S.latex.grade].q>=0?'+':''}${nf0(GRADES[S.latex.grade].q*100)} %</div>
 <div class="kv">Vorrat (gewählt) <b>${formatDuration(latexLeft())}</b></div>${bar(Math.min(1,latexLeft()/1800),latexLeft()<300?'r':'g')}
 ${GK.map(k=>`<div class="kv">${GRADES[k].n} <b>${formatDuration(S.latex.stock[k])}</b></div>`).join('')}
 ${S.latex.inb.length?`<div class="ds">Unterwegs: ${S.latex.inb.map(x=>GRADES[x.g].n+' in '+formatDuration(x.t)).join(', ')}</div>`:''}</div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Rohstoffshop</div><div class="seg">${SUPS.map((s,i)=>`<button class="${S.latex.sup===i?'on':''}" onclick="setLatexSup(${i})">${s.n}</button>`).join('')}</div><div class="ds">Marktpreis ×${S.lp.toFixed(2)} · Großhändler: günstiger, Lieferung dauert länger. Mengenrabatt bei großen Lieferungen.</div>`+
  GK.map(k=>`<div class="kv" style="margin-top:6px">${GRADES[k].n}</div><div class="btnrow" style="margin-top:3px">${LOTS.map((l,i)=>`<button class="btn" style="font-size:10.5px;padding:6px 2px" ${S.money<lotPrice(k,i)?'disabled':''} onclick="latexBuy('${k}',${i})">${formatDuration(l.s)}${l.disc?' −'+nf0(l.disc*100)+'%':''}<small>${eur(lotPrice(k,i))}</small></button>`).join('')}</div>`).join('')+`</div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Reklamationen</div>`+(S.compl.length?S.compl.map(c=>`<div class="ds" style="margin:6px 0"><b>${c.txt}</b><br>Ursache: ${c.why||'–'} · Kosten ${eur(c.amt||0)}</div>`).join(''):'<div class="ds">Keine Reklamationen.</div>')+`<div class="kv">Rückerstattungen gesamt <b>${eur(S.stats.refunds||0)}</b></div><div class="kv">Latexkosten gesamt <b>${eur(S.stats.latex||0)}</b></div></div>`;
 return h;}
const PORTN=['Auto','Nord','Ost','Süd','West'];
function finSheet(){
 let h='<h3>Finanzen</h3>';
 const hs=S.hist||[];let svg='<div class="sub">Noch keine Daten (alle 30 s ein Messpunkt)</div>';
 if(hs.length>1){const mx=Math.max(...hs.map(x=>x.i),1e-9),W=320,H=70;const pts=hs.map((x,k)=>(k/(hs.length-1)*W).toFixed(1)+','+(H-x.i/mx*(H-4)-2).toFixed(1)).join(' ');svg=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="80"><polyline fill="none" stroke="#3ddc6a" stroke-width="2" points="${pts}"/></svg><div class="sub">Einnahmen/s im Verlauf (Spitze ${eur(mx)}/s)</div>`;}
 h+=`<div class="card"><div class="nm" style="font-size:14px">Einnahmen-Statistik</div>${svg}</div>`;
 h+=bookCard();h+=ctrCard();
 h+=`<div class="card"><div class="nm" style="font-size:14px">Kredit</div><div class="kv">Schulden<b>${eur(S.loan)}</b></div><div class="kv">Zins<b>${nf0(LOANRATE*3600*100)} % je Stunde</b></div><div class="kv">Rahmen frei<b>${eur(Math.max(0,loanCap()-S.loan))}</b></div><div class="btnrow"><button class="btn gr" ${loanCap()-S.loan>1?'':'disabled'} onclick="borrow(Math.max(1,(loanCap()-S.loan)/2))">Hälfte leihen</button><button class="btn" ${S.loan>0&&S.money>0?'':'disabled'} onclick="repay(S.loan)">Zurückzahlen</button></div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Konkurrenz · Preisindex ×${mktIdx().toFixed(2).replace('.',',')}</div><div class="sub">Dein Ruf, Qualität und Labor bestimmen deinen Marktpreis gegenüber den Wettbewerbern.</div>${COMP.map((c,k)=>`<div class="kv">${c[0]}<b>Stärke ${compStr(k).toFixed(2).replace('.',',')}</b></div>`).join('')}</div>`;
 return h;}
function planSheet(){const lr=S.land||0;let h='<h3>Werk anpassen</h3>';
 h+=`<div class="card"><div class="nm" style="font-size:14px">Grundflächen</div><div class="ds">Die meisten Anlagen stehen auf einem Feld. Energieanlage 1×2, Verpackung und Fertigwarenlager 2×1. Die gelbe Fläche auf dem Boden ist belegt. Vor dem nächsten Bau liegt dieselbe Fläche als Vorschau auf dem Bauplatz. Drehen schwenkt die Fläche, wenn der Nachbar frei ist.</div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Grundstück (${landRows()*6} von 30 Feldern)</div><div class="sub">Zusätzliche Bauflächen für Zusatzmaschinen und freie Layouts.</div><div class="btnrow">${lr>=2?'<button class="btn" disabled>Komplett erworben</button>':`<button class="btn gr" ${S.money>=landCost()?'':'disabled'} onclick="buyLand()">Fläche kaufen<small>${eur(landCost())}</small></button>`}</div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Layouts (${(S.layouts||[]).length}/5)</div><div class="sub">Speichert Position und Ausrichtung aller Anlagen. Anwenden kostet die Umbaugebühr.</div>`;
 (S.layouts||[]).forEach((L,k)=>{const p=layoutPlan(k);h+=`<div class="btnrow" style="margin-top:6px"><span style="flex:1;align-self:center">${esc(L.n)}</span><button class="btn gr" ${p&&S.money>=p.fee?'':'disabled'} onclick="applyLayout(${k})">${p?(p.fee?'Anwenden<small>'+eur(p.fee)+'</small>':'Anwenden'):'Passt nicht'}</button><button class="btn" onclick="delLayout(${k})">✕</button></div>`;});
 h+=`<div class="btnrow" style="margin-top:8px"><button class="btn" ${(S.layouts||[]).length<5?'':'disabled'} onclick="saveLayout()">Aktuelles Layout speichern</button></div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Farbschema</div><div class="btnrow" style="flex-wrap:wrap">${THEMES.map((t,k)=>`<button class="btn ${S.theme===k?'gr':''}" style="flex:1 1 30%" onclick="setTheme(${k})"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${t[1]};border:1px solid #888;margin-right:4px"></span>${t[0]}</button>`).join('')}</div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Innenansicht</div><div class="sub">Blendet Dächer und hohe Aufbauten aus, um Anlagen und Wege zu sehen.</div><div class="btnrow"><button class="btn ${UI.cut?'gr':''}" onclick="UI.cut=!UI.cut;W3.setCut(UI.cut);render(true)">${UI.cut?'Dächer ausgeblendet':'Dächer ausblenden'}</button></div></div>`;
 return h;}
function lagerSheet(){const st=S.u.map((u,k)=>k).filter(k=>S.u[k].stored);let h='<h3>Lager (eingelagerte Anlagen)</h3>';if(!st.length)h+='<div class="card">Nichts eingelagert.</div>';st.forEach(k=>{const u=S.u[k];h+=`<div class="card"><div class="hd"><img class="thumb" src="${W3.thumb(u.t,tierOf(u.lv))}"><div style="flex:1"><div class="nm" style="font-size:14px">${TY(k).n}</div><div class="sub">Level ${u.lv} · Ausbau bleibt erhalten</div></div></div><div class="btnrow"><button class="btn gr" ${freeSlots().length&&S.money>=moveFee(k)?'':'disabled'} onclick="startRestore(${k})">Aufstellen<small>${eur(moveFee(k))}</small></button></div></div>`;});return h;}
function wissenSheet(){return `<h3>So wird Holzfaserdämmstoff hergestellt</h3><div class="hint2">Das Spiel bildet das Trockenverfahren deines Werks nach. Die Zahlen aus den Betriebsunterlagen sind belegt, Preise und Kosten im Spiel sind Spielwerte.</div>
<details open><summary>Prozesskette im Spiel</summary><ol><li><b>Hackschnitzel- und Brennstoff-Annahme:</b> LKW liefern nur Hackschnitzel (Nadelholz-Restholz) und Brennstoff (Altholz, Rinde).</li><li><b>Energieanlage:</b> Aus Brennstoff entsteht Feuer, daraus Dampf, der über Rohre zu Refiner, Trockner und Dampfpresse geht.</li><li><b>Refiner:</b> Vordämpfen, Kochen unter Druck, Mahlen zu Fasern. Eine Blowline (Rohr) fördert sie weiter.</li><li><b>Trockner:</b> Rohrstromtrockner bringt die Fasern auf wenige Prozent Restfeuchte.</li><li><b>Beleimungsaggregat:</b> Faserbunker, dann Beleimung mit fein verdüstem Harz; Förderung wieder durch Rohre.</li><li><b>Formstation:</b> Faserbunker der Vorpresse, Streuköpfe formen die Matte, Sensoren prüfen Gewicht und Fremdkörper, die Vorpresse verdichtet vor.</li><li><b>Dampfpresse:</b> Pressen und Aushärten mit Dampf; je nach Produkt wird die Platte mit Latex besprüht.</li><li><b>Diagonalsäge:</b> schneidet die laufende Platte auf Länge, Lasersensor prüft das Maß.</li><li><b>Profilierung:</b> je nach Produkt mit oder ohne Nut & Feder, Kamerakontrolle.</li><li><b>Verpackung:</b> Roboter palettieren, Kantenschutz und Packband sichern, der Palettenfolierer umhüllt die Palette.</li><li><b>Lager:</b> Paletten bis zur Abholung durch die Kunden.</li></ol></details>
<details><summary>Quellen aus der Recherche</summary><ul><li>Im Trockenverfahren werden die Fasern nach dem Aufschluss getrocknet und mit rund 4 % PUR-Harz gemischt: <a href="https://de.wikipedia.org/wiki/Holzfaserd%C3%A4mmplatte" target="_blank" rel="noopener">Wikipedia</a></li><li>Bindemittel wird nach der Trocknung in einem Sprühkanal aufgebracht, danach wird auf Dicke gepresst: <a href="https://www.holzfaser.org/holzfaserdaemmstoffe/herstellung/mn_3" target="_blank" rel="noopener">Verband Dämmstoffe aus nachwachsenden Rohstoffen</a></li><li>Platten werden auf Format gesägt, Beschnitt geht in die energetische Verwertung: <a href="https://oekobaudat.de/OEKOBAU.DAT/datasetdetail/process.xhtml?lang=de&uuid=51a420d8-6366-4e14-83db-ecfe0721774d" target="_blank" rel="noopener">OEKOBAU.DAT</a></li><li>Beleimungsaggregat: trockene Faserbeleimung mit Düsen und Schutzluft: <a href="https://dieffenbacher.com/wood-based-panels/products/gluing/evojet-m" target="_blank" rel="noopener">Dieffenbacher</a></li><li>Beispielwerk mit Trockner, EVOjet, Formstation und Dampfpresse: <a href="https://www.wbpionline.com/news/zieglers-new-wood-fibre-insulation-board-plant-completed-10098348" target="_blank" rel="noopener">WBPI</a></li></ul></details>
<details><summary>Echte Anlagendaten (Betriebsunterlagen)</summary><ul><li>Refiner: 3–10 t Faser/h, bis 1.600 kW, ca. 4 min Kochzeit unter Druck</li><li>Kessel: 23,1 MW, 31,7 t/h Dampf, 20 bar / 217 °C</li><li>Trockner 10,3 MW · Prozessdampf 8,4 MW · Warmwasser 4,3 MW</li><li>Grenzwerte: Staub 10, CO 150, NOx 150, HCl 30 mg/Nm³</li><li>Eindampfanlage: Presswasser → Kondensat + ca. 350 kg/h Konzentrat</li></ul></details>`;}
function werkSheet(){const g=aktienGain(),tn=now(),on=tn<S.boostUntil,cd=Math.max(0,Math.ceil((S.boostCd-tn)/1000));
 return `<h3>Werk</h3>${S.ev&&S.ev.end>now()?`<div class="card goal"><div class="nm" style="font-size:14px">${S.ev.n}</div><div class="kv">Einnahmen <b>×${String(S.ev.m).replace('.',',')}</b></div><div class="kv">Noch <b>${formatDuration((S.ev.end-now())/1000)}</b></div></div>`:''}<div class="card"><div class="kv">Energiekosten (Betrieb)<b>${eur(S.stats.energy||0)}</b></div><div class="kv">Materialkosten (Einkauf)<b>${eur(S.stats.spent||0)}</b></div><div class="kv">Hackschnitzel-Verkauf<b>${eur(S.trade.rev||0)}</b></div><div class="kv">Nettogewinn (alle Kosten, siehe Finanzen)<b>${eur(books().net)}</b></div><div class="kv">Ruf (Aufträge)<b>${S.rep} (+${Math.min(S.rep,60)*2} %)</b></div><div class="kv">Verdient (dieses Werk)<b>${eur(S.run)}</b></div><div class="kv">Verdient (gesamt)<b>${eur(S.total)}</b></div><div class="kv">Aktien (gesammelt)<b>${S.aktien}</b></div>${pReqs().map(r=>`<div class="kv" style="color:${r.ok?'#2a7a40':'#b86b00'}">${r.ok?'✓':'○'} ${r.t}</div>`).join('')}
 <div class="btnrow"><button class="btn gr" ${pReady()?'':'disabled'} onclick="prestige()">${(S.pl||0)>=5?'Höchste Stufe erreicht':'Stufe '+((S.pl||0)+1)+' starten'}<small>${(S.pl||0)>=5?'':pReady()?'+'+g+' Aktien':'ab '+eur(PNEED(S.pl||0))+' verdient'}</small></button></div></div>
 <div class="card"><div class="nm" style="font-size:14px">${PNAME[S.pl||0]} · Stufe ${S.pl||0}/5 · +${PBONUS[S.pl||0]*100} % Einnahmen</div><div class="ds">Fähigkeitspunkte: <b>${S.sp||0}</b></div>${SKILLS.map(s=>{const l=S.sk[s.id]||0;return `<div class="btnrow" style="margin-top:6px"><span style="flex:1"><b>${s.n}</b> ${l}/${s.max}<br><small>${s.d}</small></span><button class="btn" ${l<s.max&&S.sp>=skCost(l)?'':'disabled'} onclick="buySkill('${s.id}')">${l>=s.max?'max':skCost(l)+' P.'}</button></div>`;}).join('')}</div>
 <div class="card"><div class="btnrow"><button class="btn" onclick="openSheet('fin')">Finanzen, Kredit &amp; Konkurrenz</button></div></div>
 ${chCard()}${notesCard()}
 <div class="card"><div class="nm" style="font-size:14px">Schichtprämie</div><div class="ds">Die Kasse füllt sich 2 Minuten doppelt so schnell, danach 10 Minuten Pause.</div><div class="btnrow"><button class="btn or" ${cd>0?'disabled':''} onclick="boost()">${IC.bolt} ${on?'Läuft…':cd>0?'Bereit in '+Math.floor(cd/60)+':'+String(cd%60).padStart(2,'0'):'Aktivieren'}</button></div></div>
 <div class="btnrow">${S.total>=2e3?`<button class="btn gr" onclick="openSheet('i4')">Betriebsleitung (HMI · OEE · Technik)</button>`:''}</div><div class="btnrow"><button class="btn" onclick="openSheet('labor')">Labor & Qualität</button><button class="btn" onclick="openSheet('warte')">Leitwarte</button></div><div class="btnrow"><button class="btn" onclick="openSheet('wissen')">So wird’s gemacht</button><button class="btn s" style="background:#c9ced8;box-shadow:0 4px 0 #959cae" onclick="settings()">Einstellungen</button></div>`;}
function sheetHTML(){switch(UI.sheet){case 'st':return stSheet(UI.st);case 'list':return listSheet();case 'plan':return planSheet();case 'fin':return finSheet();case 'res':return resSheet();case 'goals':return goalSheet();case 'ord':return ordSheet();case 'werk':return werkSheet();case 'wissen':return wissenSheet();case 'warte':return warteSheet();case 'staff':return staffSheet();case 'labor':return labSheet();case 'lager':return lagerSheet();case 'i4':return i4Sheet();}return '';}
/* ---------- Render ---------- */
function render(force){if(force)ecoTouch();
 if(!S)return;
 const nb=S.u.filter(u=>u.br).length,gc=GOALS.filter(g=>!S.goals[g.k]&&g.chk()).length;
 const navH=[['list','factory','Anlagen',nb],['ord','clip','Aufträge',S.offers.length],['staff','user','Personal',S.apps.length],['res','flask','Forschung',0],['goals','target','Ziele',gc],['werk','trophy','Werk',0]].map(([k,ic,n,b])=>`<button class="${UI.sheet===k||(k==='list'&&(UI.sheet==='st'||UI.sheet==='warte'))||(k==='werk'&&(UI.sheet==='wissen'||UI.sheet==='labor'))?'on':''}" onclick="navTo('${k}')">${IC[ic]}${n}${b?`<i>${b}</i>`:''}</button>`).join('');
 if(navH!==render._nav){$('nav').innerHTML=navH;render._nav=navH;}
 const sh=$('sheet');sh.classList.toggle('open',UI.sheet!=='closed');
 if(UI.sheet!=='closed'){const html=sheetHTML();if(html!==lastHTML||force){const sb=$('sbody'),y=sb.scrollTop;sb.innerHTML=html;sb.scrollTop=y;lastHTML=html;}}else lastHTML='';
 $('grab').innerHTML=`<span style="display:inline-block">${IC.chev}</span>`;

 const bb=$('bmbar');bb.classList.toggle('on',UI.bm&&!UI.pmode&&UI.sheet==='closed');
 if(UI.bm&&!UI.pmode&&UI.sheet==='closed'){const i=UI.bsel,u=i!=null?S.u[i]:null,stored=S.u.map((x,k)=>k).filter(k=>S.u[k].stored);
  bb.innerHTML=`<div class="t"><span>Baumodus${u?' · '+TY(i).n+' · Anschluss: '+PORTN[u.rot||0]:' · Anlage antippen'}</span><span>${layoutExtra()>0?'Wege +'+nf0(layoutExtra())+' m · −'+nf0((1-layoutEff())*100)+' %':'Layout optimal'}</span></div><div class="r">
  <button ${u&&!u.stored&&!constructing(i)&&S.money>=moveFee(i)?'':'disabled'} onclick="startMove(${i})">Verschieben${u?' ('+eur(moveFee(i))+')':''}</button>
  <button ${u&&!u.stored?'':'disabled'} onclick="rotUnit(${i})">Drehen</button>
  <button class="o" ${u&&!u.stored&&!constructing(i)?'':'disabled'} onclick="storeUnit(${i});UI.bsel=null;W3.selectRing(null);render(true)">Einlagern</button>
  <button ${canUndo()?'':'disabled'} onclick="undo()">↶ Zurück</button><button ${canRedo()?'':'disabled'} onclick="redo()">↷ Wiederholen</button>
  <button ${stored.length?'':'disabled'} onclick="openSheet('lager')">Lager (${stored.length})</button><button onclick="openSheet('plan')">Werk anpassen</button>
  <button class="g" style="flex:1 1 100%" onclick="toggleBM()">Fertig</button></div>`;}
 $('placebar').classList.toggle('on',UI.placing!=null);if(UI.placing!=null)$('placebar').firstElementChild.textContent=(UI.pmode==='move'?'Ziel wählen für: ':UI.pmode==='restore'?'Aufstellen: ':'Tippe auf ein grünes Feld für: ')+TYPES[UI.placing].n;
 const b=$('boostChip'),tn=now();
 if(tn<S.boostUntil){b.className='hbtn on';b.innerHTML=IC.bolt+'×2 '+Math.ceil((S.boostUntil-tn)/1000)+'s';}else if(tn<S.boostCd){b.className='hbtn cd';b.innerHTML=IC.bolt+Math.ceil((S.boostCd-tn)/60000)+' min';}else{b.className='hbtn';b.innerHTML=IC.bolt+'BOOST';}
 $('mute').innerHTML=S.mute?IC.mute:IC.snd;
}
window.render=render;
/* ---------- Kasse (Füllkreis) ---------- */
function updPot(){const f=potFrac(),full=f>=0.999;const e=$('pot');e.classList.toggle('full',full);
 const R=30,C=2*Math.PI*R;e.querySelector('.ring').style.strokeDashoffset=C*(1-f);
 e.querySelector('.amt').textContent=full?'ABHOLEN':nf0(f*100)+' %';e.querySelector('.val').textContent=eur(S.pot);}
/* ---------- Beschriftungen über den Anlagen ---------- */
const labels={};
function lab(key,onclick){if(!labels[key]){const d=document.createElement('div');d.className='lb';d.onclick=ev=>{ev.stopPropagation();onclick();};$('labels').appendChild(d);labels[key]={d,html:'',cls:''};}return labels[key];}
function setLab(L,html,cls,x,y,sc){if(html!==L.html){L.d.innerHTML=html;L.html=html;}if(cls!==L.cls){L.d.className=cls;L.cls=cls;}L.d.style.transform=x==null?'translate(-9999px,-9999px)':`translate(${x}px,${y}px) translate(-50%,-100%) scale(${sc})`;}
function updateLabels(){
 const lq=lineQ();const sc=Math.max(.6,Math.min(1,W3.CS.zoom*.85));
 for(let i=0;i<S.u.length;i++){const u=S.u[i],L=lab('u'+i,()=>{if(UI.bm){UI.bsel=i;W3.selectRing(i);render(true);}else selectStation(i);});let html,cls='lb';if(u.stored){setLab(L,'','lb',null,0,1);continue;}
  if(constructing(i))html=`<div class="buy no" style="background:linear-gradient(#ffa13a,#ee7a10)">${IC.hammer}${formatDuration((u.bt-now())/1000)}</div>`;
  else{const brk=u.br,bott=lq.who===u.t&&chainTypes().length>2,md=modernizing(i),far=W3.CS.zoom<1.35&&!brk&&!bott&&!md&&!UI.anal&&!(UI.sheet==='st'&&UI.st===i);
   const sk=u.t===TI.annahme?'chips':u.t===TI.brennstoff?'fuel':null,low=sk&&S.halt[sk];
   if(low)html=`<div class="lv brk">${IC.warn}Silo leer</div>`;
   else if(UI.anal&&built(i)){const ut=W3.vis&&W3.vis.util?W3.vis.util[i]||0:0;const st=brk?'Störung':bott?'Engpass':md?'Umbau':'läuft';
    html=W3.CS.zoom>=1.55?`<div class="lv ${brk?'brk':bott||md?'bott':''}" style="white-space:normal;max-width:128px;text-align:center;line-height:1.2">${esc(TY(i).n)}<br>${nf0(ut*100)} % · ${st}</div>`:`<div class="lv ${brk?'brk':bott?'bott':''}">${nf0(ut*100)} %</div>`;}
   else html=far?`<div class="lv" style="padding:1px 6px">${u.lv}</div>`:`<div class="lv ${brk?'brk':bott||md?'bott':''}">${brk?IC.warn:md?IC.hammer:IC.gear}${md?'Umbau '+formatDuration((u.ut-now())/1000):'Lv '+u.lv}${!md&&u.wk?`<span class="wk">${IC.user}${u.wk}</span>`:''}</div>`;}
  if(UI.sheet==='st'&&UI.st===i)cls+=' sel';
  const p=W3.posOf(i),s=W3.screen(p[0],Math.min(W3.stationTop(i)+1.2,22),p[1]);setLab(L,html,cls,s.vis?s.x:null,s.y,sc);}
 for(const k in labels){if(k[0]==='u'&&+k.slice(1)>=S.u.length)setLab(labels[k],'','lb',null,0,1);}
 // Entlade-Ringe über LKW
 for(const k of KINDS){const arr=W3.trucks[k]||[];for(let j=0;j<6;j++){const L=lab('r'+k+j,()=>{});const tr=arr[j];
  if(tr&&tr.vis&&tr.unl){const s=W3.screen(tr.x,5.2,tr.z),p=tr.d.p||0,C=2*Math.PI*11;
   setLab(L,`<svg width="34" height="34" viewBox="0 0 28 28"><circle cx="14" cy="14" r="11" fill="#1d2438dd" stroke="#ffffff33" stroke-width="4"/><circle cx="14" cy="14" r="11" fill="none" stroke="#5fe27a" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-p)).toFixed(1)}" transform="rotate(-90 14 14)"/></svg>`,'lb',s.vis?s.x:null,s.y,1);}
  else setLab(L,'','lb',null,0,1);}}
 const pk=W3.pickVis||[];for(let j=0;j<4;j++){const tr=pk[j],L=lab('pk'+j,()=>openSheet('ord'));
  if(tr&&tr.vis){const s=W3.screen(tr.x,6.2,tr.z);setLab(L,`<div class="lv">Abholung ${esc(tr.name||'')}</div>`,'lb',s.vis?s.x:null,s.y,sc);}
  else setLab(L,'','lb',null,0,1);}
 if(W3.labPos){const L=lab('qlab',()=>openSheet('labor'));const s=W3.screen(W3.labPos[0],W3.labPos[1],W3.labPos[2]);const on=labActive();
  setLab(L,`<div class="lv">${on?'Labor Stufe '+(S.lab&&S.lab.lv||0):'Labor'}</div>`,'lb',s.vis?s.x:null,s.y,sc);}
 // Preisschild der nächsten Baustelle
 const nt=nextType(),L2=lab('next',()=>{const t=nextType();if(t>=0&&S.money>=TYPES[t].build&&!anyBuilding())buildType(t);else if(t>=0){W3.focusSlot(TYPES[t].slot,2);}});
 if(nt>=0&&!anyBuilding()){const T=TYPES[nt],ok=S.money>=T.build,p=SLOTS[T.slot],s=W3.screen(p[0],11,p[1]);setLab(L2,`<div class="buy next ${ok?'':'no'}">${IC.hammer}${eur(T.build)}</div>`,'lb',s.vis?s.x:null,s.y,sc);}else setLab(L2,'','lb',null,0,1);
}
/* ---------- Spiel-Tick: Kasse füllen, Störungen, Bonus ---------- */
let popAcc=0;
function gameTick(dt){
 ecoTouch();coreTick(dt);trendTick(dt);const inc=income();
 const hold=Math.min(Math.max(0,FG_INC||0),Math.max(0,FG_HOLD||0));const cash=Math.max(0,(FG_INC||0)-hold);
 const cap=potCap();if(S.pot<cap)S.pot=Math.min(cap,S.pot+cash);else S.stats.lost=(S.stats.lost||0)+cash;if(S.autoCollect&&rl('cash')&&potFrac()>=.999)collect();
 const tn=now();
 if(popAcc+=dt,popAcc>2&&inc>0){popAcc=0;const li=firstBuilt(TI[lastProd()]);if(li>=0)FX.pop(li,'+'+fmt(inc*2),'#d9ff9a');}
 if(tn>S.nextBreak){const nb=S.u.filter((u,i)=>built(i)).length;S.nextBreak=tn+(110+Math.random()*140)*1000*(1+.12*rl('rel'))/((1+.12*nb)*modeM().wear*breakFactor());const cand=S.u.map((u,i)=>i).filter(i=>built(i)&&S.u[i].t!==0&&!S.u[i].br&&i4Producing(i));
  if(cand.length&&inc>0){const i=i4PickFault(cand);S.u[i].fault=mkFault(i);S.u[i].wr=0;S.u[i].br=1;S.u[i].bt0=now();S.u[i].rp=0;S.u[i].rstart=0;dirty();SFX.err();toast('Störung: '+TY(i).n+' – '+S.u[i].fault.n+' (Kapazität nur 30 %)');render(true);}}
 if(tn>S.nextBonus){S.nextBonus=tn+(70+Math.random()*90)*1000;showCoin();}
}
let coinT=0;
function showCoin(){const b=$('coinbtn');b.style.left=(60+Math.random()*(innerWidth-160))+'px';b.style.top=(190+Math.random()*(innerHeight*.3))+'px';b.style.display='block';coinT=12;}
$('coinbtn').onclick=()=>{const v=Math.max(30,income()*45);S.money+=v;S.run+=v;S.total+=v;const b=$('coinbtn');FX.at(parseFloat(b.style.left)+30,parseFloat(b.style.top),'+'+fmt(v),'#ffe45c');b.style.display='none';coinT=0;SFX.coin();};
/* ---------- Tutorial ---------- */
function tutText(){
 if(UI.placing!=null)return null;if(S.tutDone)return tut2();
 const u0=S.u[0];
 if(S.stats.collects<1)return potFrac()>=.999?'Der Kreis ist voll – tippe auf die Kasse oben links und hole dein Geld ab!':'Dein Werk produziert. Die Kasse oben links füllt sich – warte, bis der Kreis voll ist.';
 if(u0.lv<4)return UI.sheet==='st'&&UI.st===0?'Tippe auf „Verbessern“, um die Annahme auszubauen.':'Tippe auf die Hackschnitzel-Annahme, um sie zu verbessern.';
 const nt=nextType();
 if(nt>=0&&nt<=TI.refiner&&!anyBuilding())return S.money>=TYPES[nt].build?'Tippe auf das grüne Schild und starte den Bau: '+TYPES[nt].n+'.':'Sammle Geld für den nächsten Bauabschnitt: '+TYPES[nt].n+'.';
 if(!S.staff.length)return 'Stelle im Tab „Personal“ einen Operator ein – er erhöht die Kapazität einer Anlage.';
 S.tutDone=1;return null;}
let tutLast='',helpOpen=false,helpT=0;
const SPEEDS=[1,2,4,0];let spdI=0;function cycleSpeed(){spdI=(spdI+1)%SPEEDS.length;const s=SPEEDS[spdI];$('spd').textContent=s?s+'×':'⏸';toast(s?'Spielgeschwindigkeit '+s+'×':'Pause');}
function toggleHelp(){helpOpen=!helpOpen;const t=tutText()||helpFallback();const e=$('tut');e.textContent=t;e.classList.toggle('on',helpOpen);$('help').classList.remove('new');helpT=helpOpen?10:0;}
function helpFallback(){const an=analyze();const xt=extraTip();if(xt&&!(an.length&&an[0].sev>=2))return xt;if(an.length&&an[0].sev>=2)return an[0].text;const nt=nextType();if(nt>=0&&!anyBuilding())return S.money>=TYPES[nt].build?'Du kannst jetzt bauen: '+TYPES[nt].n+' (grünes Schild).':'Nächstes Ziel: '+TYPES[nt].n+' – '+eur(TYPES[nt].build)+'. Hole die Kasse ab und verbessere deine Anlagen.';if(anyBuilding())return 'Es wird gebaut. Währenddessen kannst du Anlagen verbessern, Mitarbeiter einstellen oder forschen.';return 'Alle Typen gebaut. Platziere Zusatzmaschinen, modernisiere Anlagen, nimm Aufträge an.';}
function updTut(){const t=tutText();if(t!==tutLast){tutLast=t;if(!helpOpen&&t)$('help').classList.add('new');if(helpOpen){const e=$('tut');e.textContent=t||helpFallback();}}}
/* ---------- Einstellungen ---------- */
let CFG={q:'auto',eco:false};
function cfgLoad(){try{Object.assign(CFG,JSON.parse(localStorage.getItem('lig_cfg')||'{}'));}catch(e){}}
function cfgSave(){try{localStorage.setItem('lig_cfg',JSON.stringify(CFG));}catch(e){}}
function settings(){showModal(`<h1>Einstellungen</h1><div class="kv">Grafikqualität</div><div class="seg">${['auto','ultra','hoch','mittel','niedrig'].map(q=>`<button class="${CFG.q===q?'on':''}" onclick="setQ('${q}')">${q}</button>`).join('')}</div>
 <div class="kv">Kamera</div><div class="seg"><button onclick="camSave()">Position speichern</button><button onclick="camRestore()">Gespeicherte laden</button></div>
 <div class="kv">Innenansicht (Dächer aus)</div><div class="seg"><button class="${W3.cutOn?'on':''}" onclick="W3.setCut(true);settings()">An</button><button class="${W3.cutOn?'':'on'}" onclick="W3.setCut(false);settings()">Aus</button></div>
 <div class="kv">Grafikstil</div><div class="seg"><button class="${CFG.mod===0?'':'on'}" onclick="setStyle(1)">Modern</button><button class="${CFG.mod===0?'on':''}" onclick="setStyle(0)">Klassisch</button></div>
 <div class="kv">Energiesparen (30 FPS)</div><div class="seg"><button class="${CFG.eco?'on':''}" onclick="CFG.eco=true;cfgSave();settings()">An</button><button class="${CFG.eco?'':'on'}" onclick="CFG.eco=false;cfgSave();settings()">Aus</button></div>
 <div class="kv">Ton</div><div class="seg"><button class="${S.mute?'':'on'}" onclick="S.mute=false;settings();render(true)">An</button><button class="${S.mute?'on':''}" onclick="S.mute=true;settings();render(true)">Aus</button></div>
 <div class="btnrow"><button class="btn" onclick="closeModal()">Schließen</button><button class="btn" onclick="savesSheet()">Spielstände</button><button class="btn red" onclick="askReset()">Spielstand löschen</button></div>`);}
function camSave(){S.cam=W3.camGet();save();toast('Kameraposition gespeichert');}
function camRestore(){if(!W3.camSet(S.cam))toast('Keine Kameraposition gespeichert');else closeModal();}
function setStyle(v){CFG.mod=v;W3.modU.value=v;cfgSave();try{W3.redrawNow();}catch(e){}settings();}
function setQ(q){CFG.q=q;cfgSave();if(q==='auto'){W3.lockQ=false;}else{W3.lockQ=true;W3.setQuality({ultra:4,hoch:3,mittel:2,niedrig:1}[q]);}settings();}
function askReset(){showModal(`<h1>Alles löschen?</h1><p>Der Spielstand wird gelöscht. Ein Backup bleibt unter Einstellungen → Spielstände erhalten.</p><div class="btnrow"><button class="btn red" onclick="resetAll()">Ja, löschen</button><button class="btn" onclick="closeModal()">Abbrechen</button></div>`);}
/* ---------- Speichern / Laden ---------- */
/* ---------- Start ---------- */
function shiftClocks(ms){if(!S)return;S.orders.forEach(o=>{o.end+=ms;if(o.truck){o.truck.eta+=ms;if(o.truck.t0)o.truck.t0+=ms;}});if(S.fgTruck){S.fgTruck.eta+=ms;if(S.fgTruck.t0)S.fgTruck.t0+=ms;}S.offers.forEach(o=>o.exp+=ms);if(S.ev)S.ev.end+=ms;S.nextOffer+=ms;S.nextEv+=ms;S.nextBreak+=ms;S.nextBonus+=ms;if(S.boostUntil>now())S.boostUntil+=ms;if(S.boostCd>now())S.boostCd+=ms;}
let anim=0,last=0,lastWall=Date.now(),lastThumb=0,lastLbl=0,lastRender=0,frame=0;
function loop(t){
 requestAnimationFrame(loop);if(!S)return;
 const gap=t-last;const raw=Math.min(gap,100);const dt=raw/1000;last=t;
 if(UI.title){if(!(CFG.eco&&(frame++&1))){W3.update(dt*.4,t/1000);W3.render(raw);}return;}   // Titel: Welt lebt (Kamerafahrt), Simulation steht
 const sp=SPEEDS[spdI];const wall=Date.now(),dWall=wall-lastWall;lastWall=wall;advanceClock(dWall,gap>1500?0:gap/1000,sp,gameTick);ecoTouch();   // Simulation: fester Schritt, unabhängig von FPS/Energiesparen
 anim+=dt*(sp||0);if(CFG.eco&&(frame++&1))return;           // Energiesparen überspringt nur die Darstellung
 W3.update(anim,t/1000);anim=0;if(W3.i4frame)W3.i4frame(dt);W3.render(raw);
 if(helpT>0){helpT-=dt;if(helpT<=0){helpOpen=false;$('tut').classList.remove('on');}}
 if(coinT>0){coinT-=dt;if(coinT<=0)$('coinbtn').style.display='none';}
 if(t-lastThumb>260){lastThumb=t;W3.thumbStep();}
 updateLabels();
 if(t-lastLbl>200){lastLbl=t;updTut();updPot();$('money').textContent=eur(S.money);{const nt=income()-opexRate();$('inc').textContent=(nt>=0?'+':'−')+eur(Math.abs(nt))+'/s netto';$('inc').classList.toggle('neg',nt<0);}}
 if(t-lastRender>500&&!ptrs.size&&!$('modal').innerHTML){lastRender=t;render(false);}
}
function enterGame(){UI.title=false;SAVEI.hold=false;const T=$('title');T.classList.add('out');setTimeout(()=>T.style.display='none',700);unlockAudio();SFX.up();last=performance.now();lastWall=Date.now();W3.reset();if(S.cam)W3.camSet(S.cam);if(S.i4&&S.i4.tw.on)i4Twin(true);if(W3.i4sync)W3.i4sync();render(true);}
function titleMenu(){const had=!!stoGet(KEY);$('t_cont').textContent=had?'Weiterspielen':'Spielen';}
function newGameFromTitle(){showModal(`<h1>Neues Spiel?</h1><p>Der aktuelle Spielstand wird als Backup gesichert (Einstellungen → Spielstände) und danach ersetzt.</p><div class="btnrow"><button class="btn red" onclick="confirmNewGame()">Ja, neu beginnen</button><button class="btn" onclick="closeModal()">Abbrechen</button></div>`);}
function confirmNewGame(){try{if(stoGet(KEY)){const r=parseSave(stoGet(KEY));if(r.s){S=r.s;saveSlotBackup('vor-neues-spiel');}}localStorage.removeItem(KEY);}catch(e){}SAVEI.hold=true;location.reload();}
function formatTimestamp(t){try{return new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}
function savesSheet(msg){
 let h='<h1>Spielstände</h1>'+(msg?`<p style="color:#ffb74d">${esc(msg)}</p>`:'')+(SAVEI.err?`<p style="color:#ff6b6b">⚠ Letzter Speicherversuch fehlgeschlagen: ${esc(SAVEI.err)}</p>`:'');
 h+='<div class="kv">Manuelle Slots</div>';
 for(let i=0;i<NSLOT;i++){const s=slotInfo(i);h+=`<div class="card"><div class="kv">Slot ${i+1}<b>${s?(s.bad?'defekt':formatTimestamp(s.t)+' · '+esc(s.name)):'leer'}</b></div><div class="btnrow">${S&&!UI.title?`<button class="btn gr" onclick="doSlot(${i},'save')">Speichern</button>`:''}${s&&!s.bad?`<button class="btn" onclick="doSlot(${i},'load')">Laden</button>`:''}${s?`<button class="btn red" onclick="doSlot(${i},'del')">×</button>`:''}</div></div>`;}
 let m=[];try{m=JSON.parse(stoGet(SK.bakT)||'[]');}catch(e){}
 h+='<div class="kv">Automatische Backups</div>';
 for(let i=0;i<NBAK;i++){const b=stoGet(SK.bak(i));if(!b)continue;const mi=m[i];h+=`<div class="card"><div class="kv">${mi?formatTimestamp(mi.t)+' · '+esc(mi.l):'Backup '+(i+1)}<b>${mi?eur(mi.m):''}</b></div><div class="btnrow"><button class="btn" onclick="doSlot(${i},'bak')">Wiederherstellen</button></div></div>`;}
 if(stoGet(SK.corrupt))h+=`<div class="card"><div class="kv">Gesichertes defektes Original</div><div class="btnrow"><button class="btn" onclick="exportBox(stoGet(SK.corrupt))">Anzeigen</button></div></div>`;
 h+=`<div class="kv">Export / Import (JSON)</div><div class="btnrow">${S&&!UI.title?'<button class="btn" onclick="exportBox()">Exportieren</button>':''}<button class="btn" onclick="importBox()">Importieren</button></div><div class="btnrow"><button class="btn" onclick="closeModal()">Schließen</button></div>`;
 showModal(h);}
function doSlot(i,a){
 if(a==='save'){slotSave(i);return savesSheet('Gespeichert in Slot '+(i+1)+'.');}
 if(a==='del'){slotDelete(i);return savesSheet();}
 const d=a==='bak'?(()=>{const r=parseSave(stoGet(SK.bak(i))||'');return r.s;})():slotData(i);
 if(!d)return savesSheet('Dieser Stand ist beschädigt und kann nicht geladen werden.');
 showModal(`<h1>Stand laden?</h1><p>Der aktuelle Fortschritt wird vorher als Backup gesichert.</p><div class="btnrow"><button class="btn red" id="ldgo">Ja, laden</button><button class="btn" onclick="savesSheet()">Abbrechen</button></div>`);
 $('ldgo').onclick=()=>{const e=installSave(d,'laden');if(e)return savesSheet(e);location.reload();};}
function exportBox(txt){const j=txt||exportSave();showModal(`<h1>Export</h1><p>Zum Sichern den Text kopieren oder als Datei speichern.</p><textarea id="expta" readonly style="width:100%;height:120px;font-size:11px">${j.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</textarea><div class="btnrow"><button class="btn gr" onclick="dlSave()">Datei speichern</button><button class="btn" onclick="savesSheet()">Zurück</button></div>`);UI._exp=j;}
function dlSave(){try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([UI._exp||exportSave()],{type:'application/json'}));a.download='lignatherm-spielstand.json';document.body.appendChild(a);a.click();a.remove();}catch(e){toast('Download nicht möglich – Text kopieren');}}
function importBox(){showModal(`<h1>Import</h1><p>JSON-Text einfügen. Der Stand wird geprüft; der aktuelle wird vorher gesichert.</p><textarea id="impta" style="width:100%;height:120px;font-size:11px"></textarea><div class="btnrow"><button class="btn gr" id="impgo">Importieren</button><button class="btn" onclick="savesSheet()">Zurück</button></div>`);
 $('impgo').onclick=()=>{const r=parseSave($('impta').value);if(!r.s)return savesSheet('Import abgelehnt: '+r.err+'. Nichts wurde geändert.');const e=installSave(r.s,'import');if(e)return savesSheet(e);location.reload();};}
function statsSheet(){const st=S.stats||{};showModal(`<h1>Statistiken</h1><div class="card"><div class="kv">Gesamtverdienst<b>${eur(S.total||0)}</b></div><div class="kv">Kasse<b>${eur(S.money)}</b></div><div class="kv">Prestige-Stufe<b>${S.pl||0}</b></div><div class="kv">Maschinen<b>${S.u.length}</b></div><div class="kv">Spielzeit<b>${Math.round((S.gt||0)/60)} min</b></div></div><div class="btnrow"><button class="btn" onclick="closeModal()">Schließen</button></div>`);}
function helpSheet(){showModal(`<h1>Hilfe</h1><p>Baue Maschinen in der Reihenfolge Hackschnitzel → Trocknung → Formung → Presse → Aushärtung. Lade Rohstoffe, halte Mitarbeiter und Wartung im Blick, erfülle Aufträge. Im Spiel zeigt das ?-Symbol den nächsten sinnvollen Schritt.</p><div class="btnrow"><button class="btn" onclick="closeModal()">Schließen</button></div>`);}
function start(){
 cfgLoad();W3.modU.value=CFG.mod===0?0:1;UI.sz=CFG.sz!=null?CFG.sz:1;applySheetSize();let old=false;try{old=!load()&&!!(localStorage.getItem('lignatherm_idle_v3')||localStorage.getItem('lignatherm_idle_v2'));}catch(e){}
 S=load()||newState();OFFS=Number.isFinite(S.off)?S.off:0;if(!S.goals)S.goals={};if(SAVEI.notice&&stoGet(KEY)&&!parseSave(stoGet(KEY)).s)SAVEI.hold=true;
 // Kein Verdienst, solange das Spiel nicht läuft: Kasse wird nicht nachgerechnet. Bauzeiten laufen per Uhr weiter.
 sanitizeState();
 migrateStaff();labInit();
 shiftClocks(Math.max(0,now()-S.saved));
 $('help').textContent='?';$('bmb').innerHTML=IC.hammer;$('hudmoney').innerHTML=IC.coin;$('cfg').innerHTML=IC.gear;$('rl').innerHTML=IC.rotL;$('rr').innerHTML=IC.rotR;$('rc').innerHTML=IC.center;$('coinbtn').innerHTML=IC.coin;
 W3.init();if(CFG.q!=='auto'){W3.lockQ=true;W3.setQuality({ultra:4,hoch:3,mittel:2,niedrig:1}[CFG.q]||3);}
 window.addEventListener('resize',()=>{W3.resize();});
 {const sd=$('side'),sb=$('sideT');const ap=()=>{sb.innerHTML=sd.classList.contains('min')?'☰':'✕';};try{if(localStorage.getItem('lt_side')==='1')sd.classList.add('min');}catch(e){}ap();sb.onclick=()=>{sd.classList.toggle('min');try{localStorage.setItem('lt_side',sd.classList.contains('min')?'1':'0');}catch(e){}ap();};}
 $('pot').onclick=collect;$('pbcancel').onclick=stopPlacing;
 render(true);$('load').style.display='none';
 const T=$('title');T.classList.add('on');titleMenu();$('t_cont').onclick=enterGame;$('t_new').onclick=newGameFromTitle;$('t_set').onclick=settings;$('t_sav').onclick=()=>savesSheet();$('t_stat').onclick=()=>S&&statsSheet();$('t_help').onclick=helpSheet;if(SAVEI.notice){const nn=SAVEI.notice;setTimeout(()=>savesSheet(nn),500);}
 if(old)setTimeout(()=>showModal('<h1>Neues Werk-Layout</h1><p>Das Spiel wurde stark erweitert (neue Maschinen, Platzieren, Kasse). Dein alter Spielstand ist damit nicht mehr kompatibel, du startest neu.</p><button class="btn gr" onclick="closeModal()">OK</button>'),400);
 setInterval(save,5000);document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
 last=performance.now();lastWall=Date.now();requestAnimationFrame(loop);
}
function sheetSize(d){UI.sz=((UI.sz==null?1:UI.sz)+(d||1))%3;applySheetSize();try{CFG.sz=UI.sz;cfgSave();}catch(e){}}
function applySheetSize(){const s=$('sheet');s.classList.remove('sz0','sz1','sz2');s.classList.add('sz'+(UI.sz==null?1:UI.sz));}
$('grab').onclick=()=>sheetSize(1);$('ssz').onclick=()=>sheetSize(1);$('sx').onclick=closeSheet;
window.addEventListener('DOMContentLoaded',()=>setTimeout(start,30));
window.G={get S(){return S},W3,render,selectStation,openSheet,UI,tick:gameTick,enterGame};
