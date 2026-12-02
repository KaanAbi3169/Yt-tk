/* =====================  UI / Steuerung / Hauptschleife  ===================== */
const IC={
 coin:'<svg class="ic" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#ffcb2e" stroke="#b88a00" stroke-width="2.5"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="#e8a800" stroke-width="2"/><path d="M19.5 11.2a5 5 0 100 9.6M10 14h8M10 18h8" fill="none" stroke="#9a6d00" stroke-width="2.2" stroke-linecap="round"/></svg>',
 bolt:'<svg class="ic" viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 10-13h-6z"/></svg>',
 gear:'<svg class="ic" viewBox="0 0 24 24"><path d="M19.4 13a7.5 7.5 0 000-2l2-1.5-2-3.4-2.3.9a7.5 7.5 0 00-1.7-1L15 3H9l-.4 2.5a7.5 7.5 0 00-1.7 1l-2.3-.9-2 3.4 2 1.5a7.5 7.5 0 000 2l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 001.7 1L9 21h6l.4-2.5a7.5 7.5 0 001.7-1l2.3.9 2-3.4z"/><circle cx="12" cy="12" r="3" fill="#2c3550"/></svg>',
 factory:'<svg class="ic" viewBox="0 0 24 24"><path d="M2 21V9l6 3.5V9l6 3.5V4h3v8.5l5-2.5v11z"/><rect x="5" y="15" width="3" height="3" fill="#fff" opacity=".6"/><rect x="11" y="15" width="3" height="3" fill="#fff" opacity=".6"/></svg>',
 flask:'<svg class="ic" viewBox="0 0 24 24"><path d="M9 2h6v2l-1 1v4.5l5.5 9.5a2 2 0 01-1.7 3H6.2a2 2 0 01-1.7-3L10 9.5V5L9 4z"/><path d="M7.5 16h9" stroke="#fff" stroke-width="1.6" opacity=".6"/></svg>',
 target:'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="2" /></svg>',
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
const UI={sheet:'closed',st:0,info:false,col:false};
let lastHTML='';
const stName=i=>ST[i].n;
const tierL=i=>built(i)?tierOf2(S.lv[i]):0;
const tierOf2=L=>L<10?0:L<50?1:L<200?2:3;
/* ---------- Effekte ---------- */
const FX={
 pop(i,txt,col){const y=W3.stationTop(i)*0.8;const s=W3.screen(W3.POS[i][0],y,W3.POS[i][1]);this.at(s.x,s.y,txt,col);},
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
 if(tap&&e.type==='pointerup'&&tap.moved<10&&performance.now()-tap.t<450){const i=W3.pick(e.clientX,e.clientY);if(i>=0)selectStation(i);else if(UI.sheet==='st'){}}
 tap=null;if(ptrs.size<2)pinch=null;}
gl.addEventListener('pointerup',endPtr);gl.addEventListener('pointercancel',endPtr);
gl.addEventListener('wheel',e=>{e.preventDefault();W3.zoomBy(e.deltaY<0?1.12:.9);},{passive:false});
/* ---------- Auswahl / Sheets ---------- */
function openSheet(k){UI.sheet=k;UI.col=false;W3.setShift(k==='closed'?0:.42);render(true);}
function selectStation(i){W3.userMoved=true;UI.st=i;UI.sheet='st';UI.col=false;W3.focus(i,2.0);W3.setShift(.42);render(true);}
function closeSheet(){UI.sheet='closed';W3.setShift(0);render(true);}
function toggleCol(){UI.col=!UI.col;render(true);}
function navTo(k){if(UI.sheet===k)closeSheet();else openSheet(k);}
function stepSt(d){let i=UI.st;for(let n=0;n<ST.length;n++){i=(i+d+ST.length)%ST.length;break;}selectStation(i);}
function setBuy(m){S.buyMul=m;render(true);}
/* ---------- Vorschau-Icons ---------- */
function thumbOf(i){const b=built(i);return W3.thumb(b?i:99,b?tierL(i):0);}
/* ---------- Sheet-Inhalte ---------- */
function stSheet(i){
 const s=ST[i],b=built(i),L=S.lv[i];const lq=lineQ();
 let h=`<div class="nav2"><button onclick="stepSt(-1)">${IC.prev}</button><button onclick="stepSt(1)">${IC.next}</button></div>`;
 if(!b){const nb=nextBuild()===i;
  return h+`<div class="card"><div class="hd"><img class="thumb" src="${thumbOf(i)}"><div style="flex:1"><div class="nm">${s.n}</div><div class="sub">Noch nicht gebaut</div></div></div><div class="ds">${s.d}</div>
  <div class="btnrow"><button class="btn gr" ${nb&&S.money>=s.build?'':'disabled'} onclick="build(${i});render(true)">${IC.hammer} ${nb?'Bauen':'Erst vorherige Anlage bauen'}${nb?`<small>${eur(s.build)}</small>`:''}</button></div></div>`;}
 const c=cap(i),bott=lq.who===i,prodStage=PRODCHAIN.includes(s.id);
 const nm=MS.find(m=>m[0]>L),prev=MS.filter(m=>m[0]<=L).pop(),from=prev?prev[0]:0,to=nm?nm[0]:L,pr=nm?(L-from)/(to-from)*100:100;
 const mul=S.buyMul,n=mul==='max'?Math.max(1,maxBuy(i)):mul,cost=upCost(i,n);
 const mi=Math.max(0,MS.findIndex(m=>m[0]>L)-2);
 const msH=MS.slice(mi,mi+5).map(m=>`<div class="${L>=m[0]?'done':''}"><span>${L>=m[0]?'✓':IC.lock}</span>${m[0]}<br><b>×${m[1]}</b></div>`).join('');
 h+=`<div class="card"><div class="hd"><img class="thumb" src="${thumbOf(i)}"><div style="flex:1"><div class="nm">${s.n}</div><div class="sub">Level ${L} · ${IC.user} ${S.wk[i]}/5 ${S.broken[i]?'<span class="tag">STÖRUNG</span>':''}${bott?'<span class="tag o">ENGPASS</span>':''}</div></div></div>
 <div class="bar g"><span>Kapazität</span><span>${fmt(c)}/s</span></div>
 <div class="mult">${[1,10,100,'max'].map(m=>`<button class="${S.buyMul===m?'on':''}" onclick="setBuy(${typeof m==='number'?m:"'max'"})">${m==='max'?'MAX':'×'+m}</button>`).join('')}</div>
 <div class="btnrow">${S.broken[i]?`<button class="btn red" onclick="repair(${i})">${IC.wrench} Reparieren<small>kostenlos</small></button>`:`<button class="btn" ${S.money>=cost?'':'disabled'} onclick="buy(${i},'${mul}')">${IC.up} Verbessern${mul==='max'||mul>1?' ×'+n:''}<small>${eur(cost)}</small></button>`}
 <button class="btn or" ${S.wk[i]>=5||S.money<wkCost(i)?'disabled':''} onclick="hire(${i})">${IC.user} Mitarbeiter<small>${S.wk[i]>=5?'voll':eur(wkCost(i))}</small></button></div> <div class="info-h" onclick="UI.info=!UI.info;render(true)"><span>Produktionsinfo</span><span style="transform:rotate(${UI.info?180:0}deg)">${IC.chev}</span></div>
 ${UI.info?`<div class="ds">${s.d}</div><div class="ds" style="font-size:10.5px">Technische Angaben laut Betriebsunterlagen; Preise, Kosten und Leistungen im Spiel sind Spielwerte.</div>${prodStage?`<div class="kv">Wert je Einheit <b>${eur(s.val*priceMult())}</b></div><div class="kv">Einnahmen der Linie <b>${eur(income())}/s</b></div>`:''}
 <div class="kv">Auslastung <b>${nf0(W3.vis.util[i]*100)} %</b></div><div class="pb g"><i style="width:${W3.vis.util[i]*100}%"></i></div>
 <div class="kv" style="margin-top:6px">Nächster Meilenstein <b>${nm?'Lv '+nm[0]+' · ×'+nm[1]:'MAX'}</b></div><div class="pb"><i style="width:${pr}%"></i></div><div class="ms">${msH}</div>`:''}</div>`;
 return h;}
const nf0=x=>String(Math.round(x));
function listSheet(){
 const lq=lineQ();
 let h=`<div class="sum"><div>Produkt<b>${ST[IDX[lastProd()]].prod}</b></div><div>Durchsatz<b>${fmt(lq.q)}/s</b></div><div>Einnahmen<b>${eur(income())}/s</b></div></div>`;
 ORDER.forEach(id=>{const i=IDX[id],b=built(i),nb=nextBuild()===i;
  h+=`<div class="row ${b||nb?'':'lockd'}" onclick="selectStation(${i})"><img class="thumb" src="${thumbOf(i)}"><div class="mid"><div class="nm" style="font-size:13px">${ST[i].n}</div>
  <div class="sub">${b?`Level ${S.lv[i]} · ${fmt(cap(i))}/s ${lq.who===i?'<span class="tag o">ENGPASS</span>':''}${S.broken[i]?'<span class="tag">STÖRUNG</span>':''}`:nb?'Bauplatz verfügbar':'Gesperrt'}</div>${b?`<div class="pb g" style="margin-top:4px"><i style="width:${W3.vis.util[i]*100}%"></i></div>`:''}</div>
  <div>${b?`<button class="btn" style="padding:7px 8px;font-size:11px" ${S.money>=upCost(i,1)?'':'disabled'} onclick="event.stopPropagation();buy(${i},1)">${IC.up}<small>${eur(upCost(i,1))}</small></button>`:nb?`<button class="btn gr" style="padding:7px 8px;font-size:11px" ${S.money>=ST[i].build?'':'disabled'} onclick="event.stopPropagation();build(${i})">${IC.hammer}<small>${eur(ST[i].build)}</small></button>`:IC.lock}</div></div>`;});
 return h;}
function resSheet(){return `<h3>Forschung & Zertifikate</h3>`+RES.map(r=>{const l=rl(r.id),done=l>=r.max,c=done?0:r.c(l);
 return `<div class="card"><div class="nm">${r.n}</div><div class="ds">${r.d}</div><div class="kv">Stufe <b>${l}/${r.max}</b></div><div class="pb"><i style="width:${l/r.max*100}%"></i></div><div class="btnrow"><button class="btn" ${done||S.money<c?'disabled':''} onclick="buyRes('${r.id}')">${done?'Erledigt':'Erforschen'}<small>${done?'':eur(c)}</small></button></div></div>`;}).join('');}
function goalSheet(){const a=activeGoals();let h=`<h3>Ziele</h3>`;if(!a.length)h+='<div class="card">Alle Ziele erledigt!</div>';
 a.forEach(g=>{const ok=g.chk();const p=ok?1:g.pr();h+=`<div class="card goal"><div class="nm" style="font-size:14px">${g.t}</div><div class="pb y" style="margin:6px 0"><i style="width:${p*100}%"></i></div><div class="kv">Belohnung <b>${eur(Math.max(100,income()*300))}</b></div><div class="btnrow"><button class="btn gr" ${ok?'':'disabled'} onclick="claimGoal('${g.k}')">${ok?'Abholen':nf0(p*100)+' %'}</button></div></div>`;});
 return h;}
function werkSheet(){const g=aktienGain(),now=Date.now(),on=now<S.boostUntil,cd=Math.max(0,Math.ceil((S.boostCd-now)/1000));
 return `<h3>Werk</h3><div class="card"><div class="kv">Verdient (dieses Werk)<b>${eur(S.run)}</b></div><div class="kv">Verdient (gesamt)<b>${eur(S.total)}</b></div><div class="kv">Aktien<b>${S.aktien} (+${S.aktien*10} %)</b></div>
 <div class="btnrow"><button class="btn gr" ${g<1?'disabled':''} onclick="prestige()">Neues Werk gründen<small>${g<1?'ab 1 T € verdient':'+'+g+' Aktien'}</small></button></div></div>
 <div class="card"><div class="nm" style="font-size:14px">Schichtprämie</div><div class="ds">Alle Einnahmen ×2 für 2 Minuten, danach 10 Minuten Pause.</div><div class="btnrow"><button class="btn or" ${cd>0?'disabled':''} onclick="boost()">${IC.bolt} ${on?'Läuft…':cd>0?'Bereit in '+Math.floor(cd/60)+':'+String(cd%60).padStart(2,'0'):'Aktivieren'}</button></div></div>
 <details><summary>Echte Anlagendaten</summary><ul><li>Refiner: 3–10 t Faser/h, bis 1.600 kW, ca. 4 min Kochzeit unter Druck</li><li>Kessel: 23,1 MW, 31,7 t/h Dampf, 20 bar / 217 °C</li><li>Trockner 10,3 MW · Prozessdampf 8,4 MW · Warmwasser 4,3 MW</li><li>Grenzwerte: Staub 10, CO 150, NOx 150, HCl 30 mg/Nm³</li><li>Eindampfanlage: Presswasser → Kondensat + ca. 350 kg/h Konzentrat</li></ul></details>
 <p class="small">Preise, Kosten und Leistungen im Spiel sind Spielwerte. Zahlen aus den Betriebsunterlagen stehen in der Liste oben.</p>`;}
function sheetHTML(){switch(UI.sheet){case 'st':return stSheet(UI.st);case 'list':return listSheet();case 'res':return resSheet();case 'goals':return goalSheet();case 'werk':return werkSheet();}return '';}
/* ---------- Render ---------- */
function render(force){
 if(!S)return;
 const nb=S.broken.filter(x=>x).length,gc=GOALS.filter(g=>!S.goals[g.k]&&g.chk()).length;
 const navH=[['list','factory','Anlagen',nb],['res','flask','Forschung',0],['goals','target','Ziele',gc],['werk','trophy','Werk',0]].map(([k,ic,n,b])=>`<button class="${UI.sheet===k||(k==='list'&&UI.sheet==='st')?'on':''}" onclick="navTo('${k}')">${IC[ic]}${n}${b?`<i>${b}</i>`:''}</button>`).join('');
 if(navH!==render._nav){$('nav').innerHTML=navH;render._nav=navH;}
 const sh=$('sheet');sh.classList.toggle('open',UI.sheet!=='closed');sh.classList.toggle('col',UI.col);
 if(UI.sheet!=='closed'){const html=sheetHTML();if(html!==lastHTML||force){const sb=$('sbody'),y=sb.scrollTop;sb.innerHTML=html;sb.scrollTop=y;lastHTML=html;}}else lastHTML='';
 $('grab').innerHTML=`<span style="transform:rotate(${UI.col?180:0}deg);display:inline-block">${IC.chev}</span>`;
 // Boost-Chip
 const b=$('boostChip'),now=Date.now();
 if(now<S.boostUntil){b.className='hbtn on';b.innerHTML=IC.bolt+'×2 '+Math.ceil((S.boostUntil-now)/1000)+'s';}else if(now<S.boostCd){b.className='hbtn cd';b.innerHTML=IC.bolt+Math.ceil((S.boostCd-now)/60000)+' min';}else{b.className='hbtn';b.innerHTML=IC.bolt+'BOOST';}
 $('mute').innerHTML=S.mute?IC.mute:IC.snd;
}
window.render=render;
/* ---------- Beschriftungen über den Anlagen ---------- */
const labels=[];
function initLabels(){for(let i=0;i<ST.length;i++){const d=document.createElement('div');d.className='lb';d.dataset.i=i;d.onclick=ev=>{ev.stopPropagation();const nb=nextBuild()===i;if(nb&&S.money>=ST[i].build&&!built(i)){build(i);return;}selectStation(i);};$('labels').appendChild(d);labels.push({d,html:'',cls:''});}}
function updateLabels(){
 const lq=lineQ();
 for(let i=0;i<ST.length;i++){const L=labels[i],b=built(i),nb=nextBuild()===i;
  let html,cls='lb';
  if(b){const brk=S.broken[i],bott=lq.who===i&&PRODCHAIN.filter(id=>built(IDX[id])).length>2;
   const far=W3.CS.zoom<1.35&&!brk&&!bott&&!(UI.sheet==='st'&&UI.st===i);html=far?`<div class="lv" style="padding:1px 6px">${S.lv[i]}</div>`:`<div class="lv ${brk?'brk':bott?'bott':''}">${brk?IC.warn:IC.gear}Lv ${S.lv[i]}${S.wk[i]?`<span class="wk">${IC.user}${S.wk[i]}</span>`:''}</div>`;}
  else if(nb){const ok=S.money>=ST[i].build;html=`<div class="buy next ${ok?'':'no'}">${IC.hammer}${eur(ST[i].build)}</div>`;}
  else html='';
  if(UI.sheet==='st'&&UI.st===i)cls+=' sel';
  if(html!==L.html){L.d.innerHTML=html;L.html=html;}if(cls!==L.cls){L.d.className=cls;L.cls=cls;}
  if(!html){L.d.style.transform='translate(-9999px,-9999px)';continue;}
  const top=W3.stationTop(i)+1.2;const s=W3.screen(W3.POS[i][0],Math.min(top,22),W3.POS[i][1]);
  const sc=Math.max(.6,Math.min(1,W3.CS.zoom*.85));L.d.style.transform=s.vis?`translate(${s.x}px,${s.y}px) translate(-50%,-100%) scale(${sc})`:'translate(-9999px,-9999px)';}
}
/* ---------- Spiel-Tick: Einnahmen, Störungen, Bonus ---------- */
let popAcc=0;
function gameTick(dt){
 const inc=income();S.money+=inc*dt;S.run+=inc*dt;S.total+=inc*dt;
 const now=Date.now();
 popAcc+=dt;if(popAcc>1.6&&inc>0){popAcc=0;const li=IDX[lastProd()];FX.pop(li,'+'+fmt(inc*1.6),'#d9ff9a');}
 if(now>S.nextBreak){S.nextBreak=now+(70+Math.random()*100)*1000;const cand=ST.map((s,i)=>i).filter(i=>built(i)&&i!==0&&!S.broken[i]);
  if(cand.length&&inc>0){const i=cand[Math.floor(Math.random()*cand.length)];if(rl('auto')){FX.pop(i,'auto-repariert','#fff');}else{S.broken[i]=1;dirty();SFX.err();toast('Störung: '+ST[i].n+' – Kapazität nur 30 %. Tippe auf die Anlage!');render(true);}}}
 if(now>S.nextBonus){S.nextBonus=now+(50+Math.random()*70)*1000;showCoin();}
}
let coinT=0;
function showCoin(){const b=$('coinbtn');b.style.left=(60+Math.random()*(innerWidth-160))+'px';b.style.top=(150+Math.random()*(innerHeight*.35))+'px';b.style.display='block';coinT=12;}
$('coinbtn').onclick=()=>{const v=Math.max(50,income()*60);S.money+=v;S.run+=v;S.total+=v;const b=$('coinbtn');FX.at(parseFloat(b.style.left)+30,parseFloat(b.style.top),'+'+fmt(v),'#ffe45c');b.style.display='none';coinT=0;SFX.coin();};
/* ---------- Tutorial ---------- */
function tutText(){
 if(S.tutDone)return null;
 const L=S.lv;
 if(L[0]<4)return UI.sheet==='st'&&UI.st===0?'Tippe auf „Verbessern“, um die Annahme auszubauen.':'Tippe auf die Hackschnitzel-Annahme, um sie zu verbessern.';
 if(!built(1))return S.money>=ST[1].build?'Tippe auf das grüne Schild und baue die Energieanlage!':'Verbessere weiter – gleich kannst du die Energieanlage bauen.';
 if(!built(2))return S.money>=ST[2].build?'Baue jetzt die Druckzerfaserung (Refiner).':'Die Linie wächst: Sammle Geld für den Refiner.';
 if(S.wk.every(w=>!w))return 'Mitarbeiter erhöhen die Kapazität einer Anlage um 25 %.';
 S.tutDone=1;return null;}
let tutLast='';
function updTut(){const t=tutText();if(t!==tutLast){tutLast=t;const e=$('tut');if(t){e.textContent=t;e.classList.add('on');}else e.classList.remove('on');}}
/* ---------- Einstellungen ---------- */
let CFG={q:'auto',eco:false};
function cfgLoad(){try{Object.assign(CFG,JSON.parse(localStorage.getItem('lig_cfg')||'{}'));}catch(e){}}
function cfgSave(){try{localStorage.setItem('lig_cfg',JSON.stringify(CFG));}catch(e){}}
function settings(){showModal(`<h1>Einstellungen</h1><div class="kv">Grafikqualität</div><div class="seg">${['auto','hoch','mittel','niedrig'].map(q=>`<button class="${CFG.q===q?'on':''}" onclick="setQ('${q}')">${q}</button>`).join('')}</div>
 <div class="kv">Energiesparen (30 FPS)</div><div class="seg"><button class="${CFG.eco?'on':''}" onclick="CFG.eco=true;cfgSave();settings()">An</button><button class="${CFG.eco?'':'on'}" onclick="CFG.eco=false;cfgSave();settings()">Aus</button></div>
 <div class="kv">Ton</div><div class="seg"><button class="${S.mute?'':'on'}" onclick="S.mute=false;settings();render(true)">An</button><button class="${S.mute?'on':''}" onclick="S.mute=true;settings();render(true)">Aus</button></div>
 <div class="btnrow"><button class="btn" onclick="closeModal()">Schließen</button><button class="btn red" onclick="askReset()">Spielstand löschen</button></div>`);}
function setQ(q){CFG.q=q;cfgSave();if(q==='auto'){W3.lockQ=false;}else{W3.lockQ=true;W3.setQuality({hoch:3,mittel:2,niedrig:1}[q]);}settings();}
function askReset(){showModal(`<h1>Alles löschen?</h1><p>Der komplette Spielstand geht verloren.</p><div class="btnrow"><button class="btn red" onclick="resetAll()">Ja, löschen</button><button class="btn" onclick="closeModal()">Abbrechen</button></div>`);}
/* ---------- Speichern / Laden ---------- */
function save(){if(!S)return;S.saved=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function load(){try{let s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===2)return Object.assign(newState(),s);
 const o=JSON.parse(localStorage.getItem('lignatherm_idle_v1'));if(o&&o.lv){const n=newState();for(const k of ['money','run','total','lv','wk','res','aktien','boostUntil','boostCd','buyMul'])if(o[k]!==undefined)n[k]=o[k];return n;}}catch(e){}return null;}
/* ---------- Start ---------- */
let last=0,lastThumb=0,lastLbl=0,lastRender=0,frame=0;
function loop(t){
 requestAnimationFrame(loop);if(!S)return;
 const raw=Math.min(t-last,100);const dt=raw/1000;
 if(CFG.eco&&(frame++&1))return;last=t;
 gameTick(dt);W3.update(dt,t/1000);W3.render(raw);
 if(coinT>0){coinT-=dt;if(coinT<=0)$('coinbtn').style.display='none';}
 if(t-lastThumb>260){lastThumb=t;W3.thumbStep();}
 updateLabels();
 if(t-lastLbl>250){lastLbl=t;updTut();$('money').textContent=eur(S.money);$('inc').textContent='+'+eur(income())+'/s';}
 if(t-lastRender>500&&!ptrs.size&&!$('modal').innerHTML){lastRender=t;render(false);}
}
function start(){
 cfgLoad();S=load()||newState();if(!S.goals)S.goals={};
 const el=Math.min((Date.now()-S.saved)/1000,8*3600);
 if(el>20){const f=.5+.1*rl('offline');const g=income()*el*f;S.money+=g;S.run+=g;S.total+=g;S.broken=S.broken.map(()=>0);
  setTimeout(()=>showModal(`<h1>Willkommen zurück!</h1><p>Während du weg warst, hat dein Werk <b>${eur(g)}</b> verdient (${Math.floor(el/60)} Min.).</p><button class="btn gr" onclick="closeModal()">Einsammeln</button>`),600);}
 $('hudmoney').innerHTML=IC.coin;$('cfg').innerHTML=IC.gear;$('rl').innerHTML=IC.rotL;$('rr').innerHTML=IC.rotR;$('rc').innerHTML=IC.center;$('coinbtn').innerHTML=IC.coin;initLabels();W3.init();if(CFG.q!=='auto'){W3.lockQ=true;W3.setQuality({hoch:3,mittel:2,niedrig:1}[CFG.q]||2);}
 window.addEventListener('resize',()=>{W3.resize();});
 render(true);$('load').style.display='none';
 const sp=$('splash');sp.classList.add('on');sp.onclick=()=>{unlockAudio();SFX.up();sp.classList.add('out');setTimeout(()=>sp.remove(),600);};
 setInterval(save,5000);document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
 last=performance.now();requestAnimationFrame(loop);
}
$('grab').onclick=toggleCol;
window.addEventListener('DOMContentLoaded',()=>setTimeout(start,30));
window.G={get S(){return S},W3,render,selectStation,openSheet,UI,tick:gameTick};
