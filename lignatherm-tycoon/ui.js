/* ---------- Aktionen ---------- */
window.setC=function(id,v){S.c[id]=+v;const d=CTL[id];const e=$('v_'+id);if(e)e.textContent=nf(+v,d.d)+d.u;const q=qOf(id);const e2=$('q_'+id);if(e2&&q){e2.textContent='Qualität '+nf(q.q*100)+' %';e2.style.color=q.q>0.85?'var(--ok)':q.q>0.65?'var(--warn)':'var(--bad)';}};
window.setS=function(k,v,lab,unit){S[k]=+v;const e=$(lab);if(e)e.textContent=v+unit;};
window.setSub=function(k,id,v,lab,unit){S[k][id]=+v;const e=$(lab);if(e)e.textContent=v+unit;};
window.setRec=function(i){S.rec=+i;render();};
window.buyRec=function(i){const c=REC[i].rd;if(S.money<c)return alarm('Nicht genug Geld.','bad');S.money-=c;S.unlocked[i]=1;alarm('Neues Rezept: '+REC[i].n,'good');render();};
window.buyUp=function(id){const u=UPS[id],l=lvl(id);if(l>=u.max)return;if(u.req&&!lvl(u.req))return alarm('Voraussetzung fehlt.','bad');const c=u.c(l);if(S.money<c)return alarm('Nicht genug Geld.','bad');S.money-=c;S.up[id]=l+1;alarm(u.n+' → Stufe '+(l+1),'good');render();};
const MAINT=[
 {k:'ref',n:'Refiner-Mahlsegmente wechseln',c:38000,dn:{ref:6},d:'Segmentwechsel am Einscheibendruckrefiner'},
 {k:'press',n:'Dampfpresse warten',c:55000,dn:{press:8},d:'Heizplatten, Dichtungen, Stahlband'},
 {k:'saw',n:'Diagonalsäge: Sägeblatt tauschen',c:12000,dn:{saw:2},d:''},
 {k:'prof',n:'Profilierer: Werkzeug tauschen',c:14000,dn:{prof:2},d:'Nut & Feder'},
 {k:'grate',n:'Rost & Einschieber überholen',c:70000,dn:{},boiler:10,d:'Hydraulik Rost / Brennstoffeinschieber 1–3'},
 {k:'bags',n:'Gewebefilter-Schläuche tauschen',c:60000,dn:{},d:'Rauchgasreinigung (Staub)'},
 {k:'scale',n:'Faserbandwaage kalibrieren',c:400,dn:{},d:'Milltronics-Bandwaage'}];
window.doMaint=function(k){const m=MAINT.find(x=>x.k===k);if(S.money<m.c)return alarm('Nicht genug Geld.','bad');cost('maint',m.c);S.cond[k]=100;for(const d in m.dn)S.down[d]=Math.max(S.down[d],m.dn[d]);if(m.boiler)S.B.down=m.boiler;alarm('🔧 '+m.n+' abgeschlossen.','good');render();};
window.cleanFilters=function(){S.filt=[8,8,8,8];cost('maint',800);alarm('Filter F1–F4 abgereinigt.','');render();};
window.sootBlow=function(){S.B.foul=8;cost('maint',450);alarm('💨 Rußbläser: Heizflächenreinigung durchgeführt.','');render();};
window.ashBtn=function(){if(S.B.ash<1)return;ashLoad();alarm('🪣 Asche auf LKW verladen.','');render();};
window.doCIP=function(w){if(w==='eva'){cost('chem',6000);S.eva.cip=4;}else{cost('chem',3000);S.ro.cip=3;}alarm('CIP-Reinigung gestartet (Säure/Lauge).','');render();};
window.toggleEva=function(){S.eva.on=!S.eva.on;render();};
window.setEstop=function(){S.estop=true;S.estopT=S.t;alarm('⛔ NOT-HALT von Formstrang/Trockner/Absaugung betätigt.','bad');render();};
window.doStart=function(){if(!S.estop)return;if(S.t-S.estopT<2)return alarm('Neustart-Verriegelung aktiv – bitte 1 Stunde warten.','warn');S.estop=false;S.startup=2;cost('gas',800);alarm('▶ Neustart quittiert – Anlage fährt an (Aufwärmen 1 h).','good');render();};
window.toggleAuto=function(){S.B.auto=!S.B.auto;render();};
window.spotSell=function(k,all){const s=S.stock[k];if(!s)return;const res=S.orders.filter(o=>o.rec==k).reduce((a,o)=>a+o.left,0);const m=all?s.m3:Math.min(s.m3,300);const v=m*spot(+k,s.q);s.m3-=m;if(s.m3<0.5)delete S.stock[k];earn(v);alarm(`Spotverkauf ${nf(m)} m³: ${eur(v)}`,'good');render();};
window.declineOrder=function(id){S.orders=S.orders.filter(o=>o.id!==id);S.rep=Math.max(0,S.rep-1);render();};
window.setRej=function(v){S.rejMode=v;render();};
window.sellRej=function(){if(!lvl('evojet')||S.rejects<1)return;const v=S.rejects*110;S.rejects=0;earn(v);alarm('🌬️ EVOjet: Loosefill verkauft – '+eur(v),'good');render();};
window.dumpRej=function(){const t=S.rejects;S.rejects=0;cost('other',t*60);render();};
window.setSup=function(v){S.sup=v;render();};
window.setSubTab=function(v){S.sub=v;render();};
window.showModal=function(h){$('modal').innerHTML=`<div class="modal"><div class="box">${h}</div></div>`;};
window.matchTph=function(){const need=S.k.need;S.c.tph=clamp(Math.round(need*1.03*10)/10,3,10);render();};
/* ---------- UI-Bausteine ---------- */
const bar=(p,c='')=>`<div class="bar ${c}"><i style="width:${clamp(p,0,100)}%"></i></div>`;
const row=(a,b)=>`<div class="row"><span>${a}</span><b>${b}</b></div>`;
const card=(ic,t,st,body)=>`<section class="card"><h3>${ic} ${t}${st?`<em class="st ${st}">${{ok:'läuft',wait:'wartet',bad:'Störung',off:'aus',full:'Stau'}[st]||st}</em>`:''}</h3>${body}</section>`;
const stc=s=>s==='full'?'wait':(s||'off');
function slC(id){
 const d=CTL[id],v=S.c[id],q=qOf(id);
 let mk='';
 if(q&&lvl('lab'))mk=`<span class="mk" style="left:calc(${(q.o-d.min)/(d.max-d.min)*100}% - 1px)"></span>`;
 return `<div class="sl"><label><span>${d.n}</span><b id="v_${id}">${nf(v,d.d)}${d.u}</b></label>${q?`<small id="q_${id}" style="color:${q.q>0.85?'var(--ok)':q.q>0.65?'var(--warn)':'var(--bad)'}">Qualität ${nf(q.q*100)} %</small>`:''}<div class="rng"><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" oninput="setC('${id}',this.value)">${mk}</div></div>`;
}
function slX(label,key,min,max,step,unit,obj){
 const v=obj?S[obj][key]:S[key];const id='x_'+key;
 return `<div class="sl"><label><span>${label}</span><b id="${id}">${v}${unit}</b></label><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" oninput="${obj?`setSub('${obj}','${key}',this.value,'${id}','${unit}')`:`setS('${key}',this.value,'${id}','${unit}')`}"></div>`;
}
const pbar=(p,c)=>bar(p,c);
/* ---------- Tabs ---------- */
let tab='ov';
const TABS=[['ov','🏭','Anlage'],['fa','🪵','Faser'],['pr','🛠️','Presse'],['en','🔥','Energie'],['wa','💧','Wasser'],['mk','🚛','Markt'],['mx','⚙️','Mehr']];
function buildNav(){$('nav').innerHTML=TABS.map(([id,ic,n])=>`<button data-t="${id}" class="${tab===id?'on':''}"><b>${ic}</b>${n}${id==='mk'&&S.orders.length?`<i>${S.orders.length}</i>`:''}</button>`).join('');}
function tile(ic,n,st,m){return `<div class="tile"><span class="led ${stc(st)}"></span><b>${ic} ${n}</b><small>${m}</small></div>`;}
function tipText(){
 if(S.estop)return ['b','⛔ NOT-HALT aktiv. Ursache beheben, dann <b>START</b> drücken (Neustart-Verriegelung).'];
 if(S.B.state==='down')return ['b','🔥 Kessel steht (Notabschaltung/Revision). Das Werk läuft nur mit Restdampf.'];
 if(S.p<14&&S.B.state==='run')return ['w','Dampfdruck niedrig ('+nf(S.p,1)+' bar): Prozess wird gedrosselt. Mehr Feuerleistung oder weniger Durchsatz.'];
 if(S.chips<40)return ['w','🪵 Hackschnitzel-Silos fast leer! Erhöhe die LKW pro Tag im Tab „Faser“.'];
 if(fuelTotal()<40)return ['w','🔥 Brennstoff-Silo 4 fast leer. Erhöhe die Brennstoff-LKW im Tab „Energie“.'];
 if(Object.keys(S.em).some(k=>S.em[k]>LIM[k]))return ['b','📛 Emissionsgrenzwert überschritten – siehe Tab „Energie“ (Harnstoff/Bicarbonat/O₂).'];
 if(Math.abs(S.k.need-S.c.tph)>1.2&&S.k.m3h>0)return ['w','⚖️ Formstrang braucht '+nf(S.k.need,1)+' t/h Fasern, Refiner liefert '+nf(S.c.tph,1)+' t/h. Tab „Faser“ → „Abgleichen“.'];
 if(S.stats.m3<50)return ['','👋 Du leitest das Werk. Schicht läuft 24/7. Halte Dampfdruck (~20 bar), Emissionen und Fasernachschub stabil und beliefere die Kunden im Tab „Markt“. Tippe auf Regler – die Stufenqualität zeigt, wo das Optimum liegt.'];
 return null;
}
function viewOv(){
 const k=S.k,st=S.st,B=S.B;
 const tp=tipText();
 let h=tp?`<div class="hint ${tp[0]}">${tp[1]}</div>`:'';
 h+=`<div class="card"><div class="row"><span>Produktion</span><b>${nf(k.m3h)} m³/h · ${nf(k.tphF,1)} t/h Faser</b></div>
 <div class="row"><span>Qualität Platten</span><b>${nf(k.Q*100)} %</b></div>
 <div class="row"><span>Dampfdruck · Kesselleistung</span><b>${nf(S.p,1)} bar · ${nf(B.steamMW||0,1)} MW</b></div>
 <div class="row"><span>Lager · Aufträge</span><b>${nf(stockVol())} / ${nf(stockCap())} m³ · ${S.orders.length}</b></div>
 <div class="btns">${S.estop?`<button class="btn g" onclick="doStart()">▶ START</button>`:`<button class="btn d" onclick="setEstop()">⛔ NOT-HALT</button>`}<span style="align-self:center;font-size:12px;color:var(--mut)">Rezept: ${REC[S.rec].s}</span></div></div>`;
 const ci=S.chips/chipCap()*100,fi=fuelTotal()/fuelCap()*100;
 h+=`<h2>Holz & Faser</h2><div class="tiles">
 ${tile('🚚','Abkippstelle B21',S.trucksDay>0?'ok':'off',nf(S.trucksDay)+' LKW/Tag')}
 ${tile('🏗️','Silos 1–3',ci<8?'bad':ci<20?'wait':'ok',nf(S.chips)+' t atro')}
 ${tile('♨️','Vordämpfer / Kocher',st.kocher,nf(S.c.press,1)+' bar')}
 ${tile('⚙️','Refiner',st.refiner,nf(k.kW)+' kW')}
 ${tile('🌀','Filter F1–F4',st.filter,nf(Math.max(...S.filt))+' % Δp')}
 ${tile('🌬️','Trockner',st.trockner,nf(S.dem.dry,1)+' MW')}
 ${tile('🧪','Leimdosierung',st.leim,nf(S.c.glue,1)+' % Leim')}
 ${tile('🗑️','Fehlschüttsilo',S.rejects>60?'bad':'ok',nf(S.rejects,1)+' t')}</div>
 <h2>Formstrang & Fertigung</h2><div class="tiles">
 ${tile('🧱','Formstation',st.form,nf(k.v)+' mm/s')}
 ${tile('🗜️','Vorpresse',st.vorpresse,nf(S.c.pforce)+' % Kraft')}
 ${tile('♨️','Dampfpresse',st.presse,nf(S.c.psteam,1)+' bar')}
 ${tile('❄️','Kühlzone',st.kuehl,'Rohplatten '+nf(S.raw)+' m³')}
 ${tile('🪚','Diagonalsäge',st.saege,'Zustand '+nf(S.cond.saw)+' %')}
 ${tile('📐','Profilierer',st.prof,'Zustand '+nf(S.cond.prof)+' %')}
 ${tile('📦','Lager',st.lager,nf(stockVol())+' m³')}
 ${tile('🚛','LKW-Verladung',st.lkw,nf(S.load.trucks,1)+' LKW/Tick')}</div>
 <h2>Energieanlage</h2><div class="tiles">
 ${tile('🌲','Brennstoff Silo 4',fi<5?'bad':fi<15?'wait':'ok',nf(fuelTotal())+' t')}
 ${tile('🔥','Rostfeuerung',st.rost,nf(B.load*100)+' % Last')}
 ${tile('♨️','Dampfkessel',st.kessel,nf(S.p,1)+' bar')}
 ${tile('🧪','SNCR',st.sncr,'NOx '+nf(S.em.nox)+' mg')}
 ${tile('🧵','Gewebefilter',st.gfilter,'Staub '+nf(S.em.dust,1)+' mg')}
 ${tile('🪣','Aschesilo',st.asche,nf(B.ash)+' / 80 t')}</div>
 <h2>Wasser</h2><div class="tiles">
 ${tile('🛢️','Presswasser B01',S.B01>200?'bad':S.B01>150?'wait':'ok',nf(S.B01)+' m³')}
 ${tile('🌡️','Eindampfanlage (GEA)',st.eva,nf(S.eva.foul)+' % Belag')}
 ${tile('🚰','Umkehrosmose',st.ro,nf(S.ro.foul)+' % Belag')}
 ${tile('💧','Speisewasser B07',S.B07<30?'bad':S.B07<60?'wait':'ok',nf(S.B07)+' m³')}</div>
 <h2>Meldungen</h2><div class="alarm">${S.alarms.slice(0,6).map(a=>`<div class="${a.cls}">${String(Math.floor((a.t%DAYT)/2)).padStart(2,'0')}:${a.t%2?'30':'00'}:00 ${a.txt}</div>`).join('')||'<div>–</div>'}</div>`;
 return h;
}
function viewFa(){
 const k=S.k,st=S.st,sup=SUP[S.sup];
 const so=Object.entries(SUP).map(([id,s])=>`<option value="${id}" ${S.sup===id?'selected':''}>${s.n} · ${s.p} €/t</option>`).join('');
 const per=chipCap()/3;
 let h=card('🚚','Hackschnitzel-Annahme (Abkippstelle B21)',null,`
  <div class="btns" style="margin:0 0 4px"><select onchange="setSup(this.value)">${so}</select></div>
  ${slX('LKW pro Tag (je ${TRUCK_T} t atro)','trucksDay',0,30,1,'')}
  ${row('Rindenanteil Lieferant',nf(sup.bark,2)+' % (Auslegung &lt; 0,5 %)')}
  ${row('Preis heute',nf(sup.p*S.mk.wood)+' €/t atro')}
  ${row('Walzensieb','6 % Überlauf/Feines → Brennstoff')}
  ${row('Chipsqualität (Mittel)',nf(S.cq*100)+' %')}`.replace('${TRUCK_T}',TRUCK_T));
 h+=card('🏗️','Hackschnitzel-Silos 1–3',null,[0,1,2].map(i=>{const f=clamp((S.chips-per*i)/per,0,1)*100;return `<div class="row"><span>Silo ${i+1}</span><b>${nf(f)} %</b></div>${bar(f,f<10?'r':'g')}`;}).join('')+row('Gesamt',nf(S.chips)+' / '+nf(chipCap())+' t atro'));
 h+=card('♨️','Druckzerfaserung (ANDRITZ)',st.refiner,`
  <div class="row"><span>Vordämpfbehälter → Stopfschnecke → vertikaler Kocher → Austragseinheit → C-Feeder → Einscheibendruckrefiner → Fingerblasventil → Faserweiche</span></div>
  ${slC('tph')}${slC('press')}${slC('energy')}
  ${row('Frischdampf',nf(k.steamKgT)+' kg/t Faser (Ausl. 395–460)')}
  ${row('Refiner-Leistung',nf(k.kW)+' kW (max. 1.600)')}
  ${row('Mahlsegmente',nf(S.cond.ref)+' %')}${bar(S.cond.ref,S.cond.ref<35?'r':'g')}
  ${row('Faserproduktion',nf(k.tphF,1)+' t atro/h (3–10)')}
  <div class="btns"><button class="btn s" onclick="matchTph()">⚖️ Abgleichen mit Formstrang (${nf(k.need,1)} t/h)</button></div>`);
 h+=card('🌀','Filter F1–F4, Zyklone, Funkenerkennung',st.filter,S.filt.map((f,i)=>`<div class="row"><span>Filter F${i+1}</span><b>${nf(f)} %</b></div>${bar(f,f>85?'r':f>65?'w':'g')}`).join('')+`<div class="btns"><button class="btn s" onclick="cleanFilters()">Abreinigen (800 €)</button></div>`);
 h+=card('🌬️','Trockner & Leimdosierung',st.trockner,`${slC('dryM')}${slC('glue')}${row('Wärmebedarf Trockner',nf(S.dem.dry,1)+' MW (nom. 10,3)')}${row('Leimkosten',nf(k.tphF*S.c.glue*10*1.9)+' €/h')}`);
 h+=card('⚖️','Faserbandwaage (Milltronics)',null,`${row('Kalibrierung',nf(S.cond.scale)+' %')}${bar(S.cond.scale,S.cond.scale<50?'r':'g')}<div class="row"><small>Drift führt zu ungleichem Mattengewicht → Qualitätsverlust.</small></div><div class="btns"><button class="btn s" ${lvl('waage')?'disabled':''} onclick="doMaint('scale')">Kalibrieren (400 €)</button></div>`);
 h+=card('🗑️','Fehlschüttsilo',null,`${row('Inhalt',nf(S.rejects,1)+' t')}<div class="btns"><select onchange="setRej(this.value)"><option value="fuel" ${S.rejMode==='fuel'?'selected':''}>Austrag: Brennstoff</option><option value="hold" ${S.rejMode==='hold'?'selected':''}>Austrag: sammeln</option></select><button class="btn s" ${lvl('evojet')&&S.rejects>=1?'':'disabled'} onclick="sellRej()">🌬️ EVOjet verkaufen (110 €/t)</button><button class="btn s" onclick="dumpRej()">Dump (60 €/t)</button></div>`);
 return h;
}
function viewPr(){
 const R=R_(),k=S.k,st=S.st,vm=vmax(R.th);
 const ro=REC.map((r,i)=>S.unlocked[i]?`<option value="${i}" ${S.rec===i?'selected':''}>${r.n} · ${r.s}</option>`:'').join('');
 let h=card('📋','Rezept',null,`<div class="btns" style="margin:0 0 4px"><select onchange="setRec(this.value)">${ro}</select></div>${row('Mattengewicht',nf(R.rho*R.th/1000,1)+' kg/m²')}${row('Max. Pressgeschwindigkeit',nf(vm)+' mm/s')}${row('Preis Basis',nf(R.price)+' €/m³')}<div class="row"><small>Rezept wechseln = neuer Produktionsstrang; Rohplatten im Puffer behalten ihre Qualität.</small></div>`);
 h+=card('🧱','Formstation & Vorpresse',st.form,`${slC('speed')}${row('Faserbedarf',nf(k.need,1)+' t/h')}${row('Ist-Geschwindigkeit',nf(k.v)+' mm/s')}${c_over(vm)}${slC('pforce')}`);
 h+=card('♨️','Dampfpresse',st.presse,`${slC('psteam')}${row('Zustand Presse',nf(S.cond.press)+' %')}${bar(S.cond.press,S.cond.press<35?'r':'g')}${row('Presswasser → Vorlage B01',nf(S.B01)+' m³')}${row('Plattenqualität gesamt',nf(k.Q*100)+' %')}`);
 h+=card('🧴','Sprühstationen',null,`${slC('release')}${slC('latex')}`);
 h+=card('❄️','Kühlzone · Rohplattentransport',st.kuehl,`${row('Rohplattenpuffer',nf(S.raw)+' / 480 m³')}${bar(S.raw/4.8,S.raw>400?'r':'b')}`);
 h+=card('🪚','Diagonalsäge · Profilierer',st.saege,`${row('Säge Zustand',nf(S.cond.saw)+' %')}${bar(S.cond.saw,S.cond.saw<35?'r':'g')}${row('Profilierer Zustand',nf(S.cond.prof)+' %')}${bar(S.cond.prof,S.cond.prof<35?'r':'g')}${row('Kapazität',nf(Math.min(120*(1+0.3*lvl('saw')),110*(1+0.3*lvl('prof'))))+' m³/h')}`);
 return h;
}
const c_over=vm=>S.c.speed>vm?`<div class="hint w">Über der Presskapazität (${nf(vm)} mm/s): Platten werden nicht durchgehärtet → Qualitätsverlust.</div>`:'';
function limRow(k){const v=S.em[k],l=LIM[k],p=v/l*100;return `<div class="lim"><span>${LIMN[k]}</span>${bar(p/1.3,p>100?'r':p>80?'w':'g')}<b style="font-size:12px;color:${p>100?'var(--bad)':'var(--tx)'}">${nf(v,1)} / ${l}</b></div>`;}
function viewEn(){
 const B=S.B,st=S.st;const comp=S.comp||{N:0.9,Cl:0.05,S:0.05,moist:37.5};
 let h=card('🚚','Brennstoff-Annahme (B51) & Silo 4',null,`
  ${Object.entries(FUEL).filter(([t])=>t!=='ueber').map(([t,f])=>slX(f.n+' – LKW/Tag ('+(f.price<0?'+'+(-f.price):'−'+f.price)+' €/t)',t,0,12,1,'','fuelTr')).join('')}
  ${Object.entries(FUEL).map(([t,f])=>row(f.n,nf(S.fuel[t])+' t')).join('')}${row('Silo gesamt',nf(fuelTotal())+' / '+fuelCap()+' t')}${bar(fuelTotal()/fuelCap()*100,fuelTotal()<100?'r':'g')}
  <div class="row"><small>Altholz A3 bringt Annahmeerlös und Heizwert, aber Chlor/Stickstoff → HCl, NOx, Korrosion.</small></div>`);
 h+=card('🔥','Rostfeuerung (Dieffenbacher)',st.rost,`
  ${slC('alt')}${slC('gruen')}${slC('fiberMW')}
  ${row('Brennstoffmischung',`Hu ≈ ${nf((comp.moist>0?10.5:10.5),1)} MJ/kg · Wasser ${nf(comp.moist)} %`)}
  ${row('Chlor / Stickstoff',nf(comp.Cl,2)+' % / '+nf(comp.N,2)+' %')}
  ${row('Brennstoffdurchsatz',nf(S.B.fuelTh||0,1)+' t/h (Einschieber max. 12)')}
  <div class="btns"><button class="btn ${B.auto?'g':'s'}" onclick="toggleAuto()">Lastregelung Druck: ${B.auto?'AUTO':'HAND'}</button></div>
  ${B.auto?'':slC('load')}`);
 h+=card('♨️','Dampfkessel 31,7 t/h · 20 bar',st.kessel,`
  ${row('Dampfdruck',nf(S.p,1)+' bar (Soll 20, max 26)')}${bar((S.p-8)/18*100,S.p>24||S.p<14?'r':'g')}
  ${row('Feuerungsleistung',nf(B.load*23.1,1)+' MW ('+nf(B.load*100)+' %, Feuerleistungsdiagramm 30–100 %)')}
  ${row('Dampfleistung',nf(B.steamTh||0,1)+' t/h · '+nf(B.steamMW||0,1)+' MW')}
  ${row('Verbrauch: Prozessdampf / Trockner / Warmwasser',nf(S.dem.proc,1)+' / '+nf(S.dem.dry,1)+' / '+nf(S.dem.ww,1)+' MW')}
  ${row('Verschmutzung Heizflächen',nf(B.foul)+' %')}${bar(B.foul,B.foul>70?'r':'g')}
  ${row('Rost / Hydraulik Zustand',nf(S.cond.grate)+' %')}${bar(S.cond.grate,S.cond.grate<35?'r':'g')}
  ${B.auth>0?'<div class="hint b">Behördenauflage: max. 60 % Feuerleistung ('+B.auth+' Tg.)</div>':''}
  <div class="btns"><button class="btn s" ${lvl('russ')?'disabled':''} onclick="sootBlow()">💨 Rußbläser (450 €)</button></div>`);
 h+=card('🧪','Luft · SNCR · Rauchgasreinigung',st.sncr,`
  ${slC('o2')}${slC('urea')}${slC('bic')}
  <div class="row"><small>O₂ zu niedrig → CO. Harnstoff zu hoch → NH₃-Schlupf. Bicarbonat bindet HCl/SOx. ${lvl('noxctl')?'NOx-Regelung steuert Harnstoff automatisch.':''}</small></div>
  <h3 style="margin:6px 0 2px;font-size:13px">Emissionen (Grenzwerte mg/Nm³)</h3>${['dust','co','hcl','sox','nox','nh3'].map(limRow).join('')}
  ${row('Gewebefilter Schläuche',nf(S.cond.bags)+' %')}${bar(S.cond.bags,S.cond.bags<30?'r':'g')}`);
 h+=card('🪣','Entaschung',st.asche,`${row('Aschesilo',nf(B.ash,1)+' / 80 t')}${bar(B.ash/0.8,B.ash>70?'r':'g')}<div class="btns"><button class="btn s" ${lvl('aschev')?'disabled':''} onclick="ashBtn()">LKW verladen (95 €/t)</button></div>`);
 h+=card('♨️','Warmwassernetz',null,`${row('Wärmeabnahme (Saison)',nf(S.dem.ww,1)+' MW')}${row('Erlös',' 32 €/MWh bei Überschuss')}`);
 return h;
}
function viewWa(){
 const e=S.eva,ro=S.ro,st=S.st;
 let h=card('🛢️','Presswasser-Vorlage B01 (250 m³)',null,`${row('Füllstand',nf(S.B01)+' / 250 m³')}${bar(S.B01/2.5,S.B01>200?'r':S.B01>150?'w':'b')}${row('Zulauf aus Dampfpresse','~1,1 m³ je t Platte')}<div class="row"><small>Läuft B01 über, wird Abwasser (28 €/m³) fällig – bei &gt; 245 m³ stoppt die Presse.</small></div>`);
 h+=card('🌡️','Eindampfanlage (GEA)',st.eva,`
  <div class="row"><span>Dekanter → Fallstromverdampfer W01 → Brüdenverdichter V01 → Kondensat / Konzentrat</span></div>
  ${row('Verdampferleistung',nf((12+2*lvl('eva'))*(1-e.foul/200),1)+' m³/h')}
  ${row('Belag / Verschmutzung',nf(e.foul)+' %')}${bar(e.foul,e.foul>75?'r':e.foul>50?'w':'g')}
  ${row('Konzentratbehälter B03 (25 % TS)',nf(S.B03,1)+' / 20 t')}${bar(S.B03*5,S.B03>17?'r':'b')}
  ${row('Konzentrat → Kessel','max. 400 kg/h')}
  <div class="btns"><button class="btn ${e.on?'g':'s'}" onclick="toggleEva()">${e.on?'Betrieb: EIN':'Betrieb: AUS'}</button><button class="btn s" ${lvl('cip')?'disabled':''} onclick="doCIP('eva')">🧴 CIP (6.000 €)</button></div>`);
 h+=card('💧','Speisewasser B07 & Kondensat (250 m³)',null,`${row('Füllstand',nf(S.B07)+' / 250 m³')}${bar(S.B07/2.5,S.B07<30?'r':S.B07<60?'w':'b')}<div class="row"><small>Das Kondensat der Eindampfung speist den Prozessdampferzeuger (Frischdampf zum Refiner und zur Presse). Fehlt Wasser, steht die Linie.</small></div>`);
 h+=card('🚰','Wasseraufbereitung (Umkehrosmose)',st.ro,`
  ${row('Permeatleistung',nf((12+4*lvl('ro'))*(1-ro.foul/222),1)+' m³/h')}
  ${row('Membranbelag',nf(ro.foul)+' %')}${bar(ro.foul,ro.foul>75?'r':ro.foul>50?'w':'g')}
  ${row('Kosten Permeat',nf(2.4+ro.foul*0.01,2)+' €/m³')}
  ${row('Kesselwasser-Leitfähigkeit',nf(S.kc)+' µS/cm (max. ~600)')}${bar(S.kc/7,S.kc>600?'r':S.kc>450?'w':'g')}
  ${slC('blow')}
  <div class="btns"><button class="btn s" ${lvl('cip')?'disabled':''} onclick="doCIP('ro')">🧴 CIP (3.000 €)</button></div>`);
 return h;
}
function viewMk(){
 let h=`<h2 style="margin-top:2px">Aufträge (${S.orders.length})</h2>`;
 if(!S.orders.length)h+=card('📋','Keine offenen Aufträge',null,'Neue Anfragen kommen jeden Tag.');
 [...S.orders].sort((a,b)=>a.due-b.due).forEach(o=>{
  const s=S.stock[o.rec],left=o.due-day(),done=o.m3-o.left;
  h+=`<div class="card"><h3>${o.ic} ${o.cn}<em class="st ${left<=1?'bad':left<=3?'wait':'ok'}">${left<=0?'heute!':left+' Tg.'}</em></h3>
  ${row(REC[o.rec].n+' · '+REC[o.rec].s,nf(o.m3)+' m³ ('+Math.round(o.m3/TRUCK_M3)+' LKW)')}
  ${row('Preis',nf(o.price,1)+' €/m³ · '+eur(o.price*o.m3))}${row('Mindestqualität',nf(o.minq*100)+' %')}
  ${row('Lager (passende Platten)',s?nf(s.m3)+' m³ · Q '+nf(s.q*100)+' %':'–')}${bar(done/o.m3*100,'g')}
  <div class="row"><span>${'🚛'.repeat(Math.min(10,Math.floor(done/TRUCK_M3)))}</span><b>${nf(done)} m³ geladen</b></div>
  <div class="btns"><button class="btn s" onclick="declineOrder(${o.id})">Ablehnen</button></div></div>`;});
 h+=`<div class="hint">Verladung läuft automatisch (früheste Frist zuerst), solange Menge &amp; Mindestqualität passen. Verladeleistung: ${nf(90+60*lvl('gabel'))} m³/h.</div>`;
 h+=`<h2>Fertigwarenlager</h2><div class="card">${row('Belegung',nf(stockVol())+' / '+nf(stockCap())+' m³')}${bar(stockVol()/stockCap()*100,stockVol()/stockCap()>0.9?'r':'g')}</div>`;
 const ks=Object.keys(S.stock);
 if(!ks.length)h+=card('📦','Lager leer',null,'Noch keine fertigen Platten.');
 ks.forEach(k=>{const s=S.stock[k];const sp=spot(+k,s.q);h+=card('📦',REC[k].n+' '+REC[k].s,null,`${row('Menge',nf(s.m3)+' m³')}${row('Qualität',nf(s.q*100)+' %')}${row('Spotpreis',nf(sp,1)+' €/m³ (Markt '+nf(S.mk.idx[k]*100)+' %)')}<div class="btns"><button class="btn s" onclick="spotSell('${k}',false)">300 m³</button><button class="btn" onclick="spotSell('${k}',true)">Alles · ${eur(sp*s.m3)}</button></div>`);});
 return h;
}
function viewMx(){
 const sub=S.sub||'up';
 let h=`<div class="pills">${[['up','Ausbau'],['wa','Wartung'],['bi','Bilanz'],['wi','Wissen']].map(([i,n])=>`<button class="${sub===i?'on':''}" onclick="setSubTab('${i}')">${n}</button>`).join('')}</div>`;
 if(sub==='up'){
  let g='';
  Object.entries(UPS).forEach(([id,u])=>{if(u.g!==g){g=u.g;h+=`<h2>${g}</h2>`;}const l=lvl(id),done=l>=u.max,c=done?0:u.c(l);
   h+=`<div class="card up"><div class="i"><b>${u.n} <span class="tag">${l}/${u.max}</span></b><small>${u.d}</small></div><button class="btn" ${done||S.money<c||(u.req&&!lvl(u.req))?'disabled':''} onclick="buyUp('${id}')">${done?'✔':eur(c)}</button></div>`;});
  h+=`<h2>Rezepte</h2>`;
  REC.forEach((r,i)=>{if(S.unlocked[i])return;h+=`<div class="card up"><div class="i"><b>${r.n}</b><small>${r.s}</small></div><button class="btn" ${S.money<r.rd?'disabled':''} onclick="buyRec(${i})">${eur(r.rd)}</button></div>`;});
 }else if(sub==='wa'){
  h+=MAINT.map(m=>`<div class="card up"><div class="i"><b>${m.n}</b><small>Zustand ${nf(S.cond[m.k])} % · ${m.d}</small>${bar(S.cond[m.k],S.cond[m.k]<35?'r':'g')}</div><button class="btn s" ${S.money<m.c||(m.k==='scale'&&lvl('waage'))?'disabled':''} onclick="doMaint('${m.k}')">${eur(m.c)}</button></div>`).join('');
 }else if(sub==='bi'){
  const t=S.today,d=S.stats.days.slice(-14),mx=Math.max(20000,...d.map(x=>Math.abs(x.p)));
  const bars=d.map((x,i)=>{const hgt=Math.abs(x.p)/mx*50;return `<rect x="${i*20+2}" y="${x.p>=0?55-hgt:55}" width="16" height="${Math.max(1,hgt)}" fill="${x.p>=0?'#5fcf7a':'#ea5a50'}"/>`;}).join('');
  h+=`<div class="card"><h3>Tagesergebnis (14 Tage)</h3><svg viewBox="0 0 280 110" width="100%"><line x1="0" y1="55" x2="280" y2="55" stroke="#2f5588"/>${bars}</svg></div>
  <div class="card"><h3>Heute bisher</h3>${row('Umsatz',eur(t.rev))}${row('Hackschnitzel',eur(-t.wood))}${row('Brennstoff',eur(-t.fuel))}${row('Leim, Verpackung',eur(-t.glue))}${row('Strom',eur(-t.el))}${row('Chemikalien',eur(-t.chem))}${row('Wasser/Abwasser',eur(-t.water))}${row('Löhne',eur(-t.wages))}${row('Wartung',eur(-t.maint))}${row('Strafen/Auflagen',eur(-t.fine))}${row('Gemeinkosten, Entsorgung',eur(-t.other))}</div>
  <div class="card"><h3>Gesamt</h3>${row('Platten gefertigt',nf(S.stats.m3)+' m³')}${row('Aufträge geliefert / verfallen',S.stats.deliv+' / '+S.stats.late)}${row('Kessel-Notabschaltungen',S.stats.trips)}${row('Pfropfenverluste Refiner',S.k.plugs)}${row('Ruf',nf(S.rep)+' / 100')}</div>
  <div class="btns"><button class="btn d" onclick="askReset()">Neustart</button></div>`;
 }else h+=viewWiki();
 return h;
}
function viewWiki(){return `<div class="hint">Alle Zahlen mit 📄 stammen aus euren Betriebsunterlagen; alles andere sind Spielwerte.</div>
<details open><summary>Prozesskette dieses Werks</summary><p>LKW → Abkippstelle (Walzensieb) → Hackschnitzel-Silos 1–3 → Vordämpfbehälter → Stopfschnecke → vertikaler Kocher → Austragseinheit/C-Feeder → Einscheibendruckrefiner → Fingerblasventil → Faserweiche → Filter/Zyklone (Funkenerkennung) → Trockner → Leimdosierung → Formstation → Vorpresse → Dampfpresse → Kühlzone → Diagonalsäge → Profilierer → Lager → LKW. Fehlschüttsilo: Brennstoff / Dump / Loosefill / EVOjet.</p></details>
<details><summary>📄 Druckzerfaserung (ANDRITZ)</summary><ul><li>Faserproduktion 3–10 t atro/h, ca. 228 t/Tag Holzbedarf (S. 47)</li><li>Verweilzeit: ca. 15 min atmosphärisches Vordämpfen, ca. 4 min unter Druck</li><li>Frischdampfbedarf ca. 395–460 kg/t Faser (max. 560), Dampf 16 bar(g) Übergabe, mittlerer Betriebsdruck 9,5 bar, max. 11 bar (S. 48)</li><li>Hauptmotor Refiner max. 1.600 kW, 3.300 V</li><li>Hackschnitzel: 20–26 mm lang, 3–8 mm dick, Rindenanteil &lt; 0,5 %, Schüttgewicht 140–160 kg/m³ atro, Nadelholz 80–100 % (S. 50)</li><li>Betriebszeit 3 Schichten, 7 Tage, effektiv ca. 95 %</li></ul></details>
<details><summary>📄 Energieanlage (Dieffenbacher Rostfeuerung)</summary><ul><li>Dampfkessel 31,7 t/h, 23,1 MW Feuerung, 20 bar / 217 °C Frischdampf, max. 26 bar / 240 °C, Wirkungsgrad ca. 85,6 % (S. 26)</li><li>Thermische Leistung: Trockner 10,3 MW, Prozessdampferzeuger 8,4 MW, Warmwasserkondensator 4,3 MW</li><li>Feuerleistungsdiagramm: 100 % = 23 MW, 81 %, 60 %, 40 % (9,2 MW), min. 30 % (6,9 MW); Brennstoffdurchsatz 1–12 t/h</li><li>Grenzwerte (mg/Nm³, 11 % O₂): Staub 10, CO 150, HCl 30, SOx 250, NOx 150, NH₃ 30 (S. 28)</li><li>Brennstoff: Hackschnitzel, Rinde, Altholz bis A3, Grünschnitt max. 25 %, Siebüberlauf max. 10 %, Konzentrat (max. 400 kg/h, 30 % TS), Holzfasern bis 5 MW; Referenz Hu 10,5 MJ/kg, 37,5 % Wasser (S. 169–170)</li><li>Erdgas nur zum Zünden; SNCR mit Harnstoff; Gewebefilter; Natriumbicarbonat; Aschesilo mit LKW-Verladung; Rußbläser; Nassentascher</li></ul></details>
<details><summary>📄 Eindampfanlage (GEA) & Wasser</summary><ul><li>Holzpresswasser (Vorlage B01 250 m³) → Dekanter → Verdampfer W01 mit Brüdenverdichter V01</li><li>Konzentrat ca. 350 kg/h, ca. 25 % TS → zur Verbrennung; Kondensat → Speisewassertank B07 (250 m³)</li><li>Frischdampf ca. 11,5 t/h (20 bar, 215 °C) → Prozessdampf ca. 10,7 t/h (16 bar, 204 °C)</li><li>CIP mit Säure/Lauge (IBC-Behälter)</li></ul></details>
<details><summary>📄 Leitsystem ProGuide</summary><p>Menüs Sägen, Formstrang, Formstation, Leimdosierung, Trockner, Materialanlieferung/-Lagerung, Absaugung, Rezept. Formstrang: Geschwindigkeit ca. 150 mm/s, Trennmittel 12 g/m², Latex 20 g/m², Pressenkraft 60 %. Not-Halt mit Neustart-Verriegelung („Neustart mit START“).</p></details>
<details><summary>Spielvereinfachungen</summary><p>Ein Tick = 30 Minuten. Preise, Löhne, Kapitaldienst, Plattenformat (2,4 m Breite), LKW-Größen, Qualitätskurven, Ereignisse und die Zielwerte der Regler sind erfunden bzw. grob geschätzt. Das Spiel ist keine Betriebsanleitung – echte Anlage nur nach Herstellervorgaben bedienen.</p></details>`;}
/* ---------- Render ---------- */
function render(){
 buildNav();updTop();
 const m=$('main'),y=m.scrollTop;
 m.innerHTML={ov:viewOv,fa:viewFa,pr:viewPr,en:viewEn,wa:viewWa,mk:viewMk,mx:viewMx}[tab]();
 m.scrollTop=y;
}
window.render=render;
function updTop(){
 $('hMoney').textContent=eur(S.money);$('hMoney').style.color=S.money<0?'var(--bad)':'';
 $('hTime').textContent=`Tag ${day()} · ${clock()} · ${S.estop?'⛔ NOT-HALT':'🟢 3-Schicht'}`;
 $('hInfo').innerHTML=`Ruf ${nf(S.rep)}<br>${nf(S.stats.m3)} m³`;
 document.querySelectorAll('header .sp button').forEach(b=>b.classList.toggle('on',+b.dataset.s===S.speed));
}
$('nav').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.t;$('main').scrollTop=0;render();});
document.querySelector('header .sp').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(S.ev)return;S.speed=+b.dataset.s;updTop();});
let pointerDown=false;addEventListener('pointerdown',()=>pointerDown=true);addEventListener('pointerup',()=>setTimeout(()=>pointerDown=false,80));addEventListener('pointercancel',()=>pointerDown=false);
/* ---------- Start / Speichern / Loop ---------- */
const SAVE='lignatherm_tycoon_v5';
function save(){if(!S)return;S.saved=Date.now();try{localStorage.setItem(SAVE,JSON.stringify(S));}catch(e){}}
function load(){try{const s=JSON.parse(localStorage.getItem(SAVE));if(s&&s.v===5)return s;}catch(e){}return null;}
window.wipe=function(){try{localStorage.removeItem(SAVE);}catch(e){}S=newState();genOrders(3);$('modal').innerHTML='';render();};
window.askReset=function(){showModal(`<h1>Neustart?</h1><p>Der Spielstand wird gelöscht.</p><div class="btns"><button class="btn d" onclick="wipe()">Ja, neu starten</button><button class="btn s" onclick="$('modal').innerHTML=''">Abbrechen</button></div>`);};
let acc=0,last=0,lastRender=0,booted=false;
function boot(){render();if(booted)return;booted=true;last=performance.now();requestAnimationFrame(loop);setInterval(save,5000);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save();else last=performance.now();});}
function loop(t){
 if(!S){requestAnimationFrame(loop);return;}
 const dt=Math.min(t-last,2000);last=t;
 if(S.speed>0){acc+=dt*S.speed;let n=0;while(acc>=1000&&n<48){tick();acc-=1000;n++;}
  if(n&&t-lastRender>250&&!pointerDown&&!$('modal').innerHTML){lastRender=t;render();}else if(n)updTop();}
 requestAnimationFrame(loop);
}
window.addEventListener('DOMContentLoaded',()=>{
 const s=load();
 if(s){S=s;const el=Math.min(Math.floor((Date.now()-S.saved)/1000),300);if(el>5){silent=true;const sp=S.speed;for(let i=0;i<el;i++)tick();silent=false;S.speed=sp;S.ev=null;setTimeout(()=>alarm('⏱️ Während deiner Abwesenheit liefen '+nf(el/2,0)+' Betriebsstunden.','good'),400);}}
 else{S=newState();genOrders(3);}
 boot();
});
window.G={get S(){return S},tick,newState,render};
