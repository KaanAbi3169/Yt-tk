/* ===== Erweiterungen: Jahreszeiten/Wetter, Schichten, Ersatzteile, Rezepte, Lieferanten,
   Branchen, Rahmenverträge, Tagesaufgaben, Meldungszentrale, Prozessfenster ===== */
const SEASONS=['Frühling','Sommer','Herbst','Winter'],SEASON_LEN=1200;
const SEAS_M=[{o:1,p:1},{o:.95,p:1.03},{o:1.02,p:1},{o:1.12,p:.97}];
const season=()=>(Math.floor((S.gt||0)/SEASON_LEN)%4+4)%4||0;
function weather(){const b=Math.floor((S.gt||0)/300),h=Math.abs(Math.sin(b*12.9898+season()*78.233)*43758.5453)%1;const s=season();
 if(h<.5)return {n:'klar',o:1,p:1};if(h<.8)return s===3?{n:'Schnee',o:1.05,p:.99}:{n:'Regen',o:1.02,p:1};return {n:'Sturm',o:1.04,p:.97};}
const SHIFT=[{n:'1 Schicht',q:.85,w:.7},{n:'2 Schichten',q:1,w:1},{n:'3 Schichten',q:1.12,w:1.6}];
const REC=[{n:'Leicht (110 kg/m³)',o:.9,p:1},{n:'Standard (160 kg/m³)',o:1,p:1},{n:'Dicht (230 kg/m³)',o:1.15,p:1.04}];
const SUP=[{n:'Günstig',c:.8,q:-.04},{n:'Standard',c:1,q:0},{n:'Premium',c:1.25,q:.05}];
const WORLDS=[{n:'Holzfaser-Dämmplatten',val:1,opex:1,pl:0},{n:'MDF-Platten',val:1.3,opex:1.25,pl:1},{n:'Holzpellets',val:.8,opex:.65,pl:3}];
const BRK=[0,1,2,3],brkCost=l=>income()*1800*Math.pow(3,l)+500;
const sM=()=>SHIFT[S.shift==null?1:S.shift];
function ctrM(){const c=S.ctr;return c&&now()<c.end&&quality()>=c.minq?c.m:1;}
const wd=()=>WORLDS[S.world||0];
const dens=()=>S.dens||160,thk=()=>S.thk||100;
const recO=()=>.6+.4*dens()/160+.0015*(thk()-100);
const recP=()=>1+.0006*(dens()-160)+.0008*(thk()-100);
const xM=()=>SEAS_M[season()].p*weather().p*recP()*wd().val*sM().q*coverageM()*ctrM()*procM();
const opexX=()=>SEAS_M[season()].o*weather().o*recO()*wd().opex;
/* Schichtzuteilung */
const SHN=['Früh','Spät','Nacht'];
const nShifts=()=>(S.shift==null?1:S.shift)+1;
const SHIFT_LEN=480;                                    // Spielsekunden je Schicht
const curShift=()=>Math.floor((S.gt||0)/SHIFT_LEN)%nShifts();
const shiftOf=e=>{const i=S.staff.indexOf(e);return e.sh!=null?e.sh%3:Math.max(0,i)%nShifts();};
function cycleShift(i){const e=S.staff[i];if(!e)return;e.sh=(shiftOf(e)+1)%3;dirty();SFX.up();render(true);}
function coverage(){if(!S.staff.length)return 1;const n=nShifts(),cov=new Set();for(const e of S.staff){const s=shiftOf(e);if(s<n)cov.add(s);}return cov.size/n;}
const coverageM=()=>1;
/* Wartung je Anlage */
const wearOf=i=>S.u[i].wr||0;
function maintain(i){const u=S.u[i];if(!built(i)||u.br)return SFX.err();ppInit();if(!usePart('v')){const c=partCost('v')*2;if(S.money<c)return SFX.err();S.money-=c;S.stats.maint=(S.stats.maint||0)+c;}u.wr=0;SFX.fix();FX.pop(i,'gewartet','#9dffb0');render(true);}
function wearCard(i){if(!built(i)||S.u[i].t===0)return '';const w=wearOf(i);return `<div class="kv" style="margin-top:6px">Verschleiß <b style="color:${w>.8?'#c1281d':w>.5?'#b86b00':'inherit'}">${nf0(w*100)} %</b></div><div class="pb ${w>.8?'r':w>.5?'y':'g'}"><i style="width:${w*100}%"></i></div><div class="btnrow"><button class="btn" ${S.u[i].br||w<.05?'disabled':''} onclick="maintain(${i})">Warten<small>${(S.pp&&S.pp.v>0)?'1 Verschleißteil':eur(partCost('v')*2)}</small></button></div>`;}
/* Rohstoffqualität (Charge) */
const chipQ=()=>Math.max(.8,Math.min(1.12,1+.07*Math.sin((S.gt||0)/420)+.05*Math.sin((S.gt||0)/97)));
const supQ=()=>SUP[S.sup==null?1:S.sup].q,supC=()=>SUP[S.sup==null?1:S.sup].c;
function setShift(k){S.shift=k;dirty();SFX.up();render(true);}
function setRec(k){S.rec=k;S.dens=[110,160,230][k];dirty();SFX.up();render(true);}
function setDens(v){S.dens=+v;S.rec=null;dirty();render(true);}
function setThk(v){S.thk=+v;dirty();render(true);}
function setSup(k){S.sup=k;dirty();SFX.up();render(true);}
function buyBrk(){const l=S.brk||0;if(l>=3||S.money<brkCost(l))return SFX.err();S.money-=brkCost(l);S.brk=l+1;SFX.build();render(true);}
function pickWorld(k){if(WORLDS[k].pl>(S.pl||0))return SFX.err();S.nw=k;SFX.up();prestige();}
function acceptContract(){if(S.ctr&&now()<S.ctr.end||now()<(S.ctrCd||0))return SFX.err();S.ctr={m:1.12+.02*(S.pl||0),minq:.9,end:now()+30*60000};S.ctrCd=now()+45*60000;dirty();toast('Rahmenvertrag: +'+nf0((S.ctr.m-1)*100)+' % solange Qualität ≥ 90 %');render(true);}
/* Tagesaufgaben */
const CHT=[
 {k:'collects',d:n=>'Kasse '+n+'× auszahlen',tg:()=>3+Math.floor(Math.random()*4),cur:()=>S.stats.collects||0},
 {k:'orders',d:n=>n+' Kundenaufträge erfüllen',tg:()=>1+Math.floor(Math.random()*3),cur:()=>S.stats.orders||0},
 {k:'earn',d:n=>'Einnahmen von '+eur(n)+' erwirtschaften',tg:()=>Math.max(100,income()*(300+Math.random()*600)),cur:()=>S.run}];
function chGen(){const t=CHT[Math.floor(Math.random()*CHT.length)];const n=t.tg();return {k:t.k,n,base:t.cur(),rw:Math.max(200,income()*420)};}
function chTick(){if(!S.ch)S.ch=[];while(S.ch.length<3)S.ch.push(chGen());
 for(let i=0;i<S.ch.length;i++){const c=S.ch[i],t=CHT.find(x=>x.k===c.k);if(t.cur()-c.base>=c.n){S.money+=c.rw;toast('Aufgabe erledigt: +'+eur(c.rw));SFX.up();S.ch[i]=chGen();}}}
function chText(c){const t=CHT.find(x=>x.k===c.k);return t.d(c.k==='earn'?c.n:Math.round(c.n));}
function exTick(dt){
 partsTick(dt);vacTick(dt);
 procTick(dt);if(exTick.lwd!==(S.world||0)){exTick.lwd=S.world||0;applyWorld();}
 if(dt>0)S.gt=(S.gt||0)+dt;
 const sk=season();if(exTick.ls!==sk){if(exTick.ls!=null)toast('Jahreszeit: '+SEASONS[sk]);exTick.ls=sk;}
 const w=weather().n;if(exTick.lw!==w){if(exTick.lw!=null&&w!=='klar')toast('Wetter: '+w);exTick.lw=w;}
 for(let i=0;i<S.u.length;i++)if(built(i)&&S.u[i].t!==0&&!S.u[i].br)S.u[i].wr=Math.min(1,(S.u[i].wr||0)+dt/2400*modeM().wear*(1-.4*Math.min(1,MECH/3))*(1+.8*procPenalty().over));
 if((S.brk||0)>0)for(const e of S.staff)if(e.morale<100)e.morale=Math.min(100,e.morale+.004*S.brk*dt);
 exTick.c=(exTick.c||0)+dt;if(exTick.c>3){exTick.c=0;chTick();}}
function extraTip(){
 if(S.ev&&S.ev.end>now())return null;
 {const w=S.u.find(u=>u.br&&u.waitPart);if(w)return 'Eine Reparatur wartet auf Ersatzteile ('+partName(w.fault&&w.fault.part)+') – bestelle sie in der Leitwarte.';}
 if(!S.rq.length&&S.stats.collects>5)return 'Ein Labor ist frei – starte eine Forschung im Tab „Forschung“.';
 if(!S.ctr&&now()>=(S.ctrCd||0)&&quality()>=.9&&S.stats.collects>8)return 'Ein Rahmenvertrag ist verfügbar (Finanzen): Bonus auf alle Einnahmen.';
 if(S.land===0&&S.money>landCost()*1.5)return 'Du kannst Grundstück kaufen (Baumodus → Werk anpassen).';
 if(S.u.some((u,i)=>built(i)&&u.t!==0&&(u.wr||0)>.8))return 'Eine Anlage ist stark verschlissen – warte sie, bevor sie ausfällt.';
 return null;}
/* Prozess-Simulation: Druck/Temperaturen folgen Sollwert, Betriebsmodus und Dampfversorgung (mit Trägheit) */
const PROC=[{id:'rp',n:'Refiner-Druck',u:'bar',b:8,k:3,lo:8,hi:11.6},{id:'rt',n:'Refiner-Temperatur',u:'°C',b:170,k:8,lo:165,hi:182},
 {id:'dt',n:'Trockner-Eintritt',u:'°C',b:140,k:10,lo:135,hi:158},{id:'pt',n:'Pressentemperatur',u:'°C',b:185,k:6,lo:180,hi:195}];
const SPN=['Schonend','Normal','Scharf'],SPO=[-.6,0,.4],SPF=[.97,1,1.035];
const spI=()=>S.spt==null?1:S.spt;
function steamRatio(){const en=typeCap(TI.energie),use=['refiner','trockner','presse'].reduce((a,id)=>a+(typeBuilt(TI[id])?typeCap(TI[id]):0),0)*.6;return en>0&&use>0?Math.min(1.2,en/use):1;}
function procTarget(p){const m=modeM().cap;const f=p.u==='bar'?1:1;return p.b+p.k*m+SPO[spI()]*p.k*(p.u==='bar'?.5:1.6);}
function procTick(dt){if(!S.pv)S.pv={};const sr=steamRatio(),sag=sr<1?(1-sr)*14:0;
 for(const p of PROC){const tg=procTarget(p)-sag*(p.u==='bar'?.1:1)-(S.u.some(u=>u.br)?1.2*(p.u==='bar'?.2:1):0)+Math.sin((S.gt||0)/13+p.k)*.25*(p.u==='bar'?.3:1);
  const cur=S.pv[p.id]==null?tg:S.pv[p.id];S.pv[p.id]=cur+(tg-cur)*Math.min(1,dt/18);}}
function procWindow(){return PROC.map(p=>[p.n,S.pv&&S.pv[p.id]!=null?S.pv[p.id]:procTarget(p),p.u,p.hi,p.lo]);}
function procPenalty(){let over=0,under=0;for(const [n,v,u,hi,lo] of procWindow()){if(v>hi)over+=(v-hi)/(u==='bar'?.5:5);if(v<lo)under+=(lo-v)/(u==='bar'?.5:5);}return {over:Math.min(1,over),under:Math.min(1,under)};}
const procQ=()=>{const p=procPenalty();return -.05*p.over-.04*p.under;};
const procM=()=>SPF[spI()]*(1-.04*procPenalty().under);
function setSpt(k){S.spt=k;dirty();SFX.up();render(true);}
function opsCard(){ppInit();
 const sel=(arr,cur,fn)=>`<div class="seg">${arr.map((x,k)=>`<button class="${cur===k?'on':''}" onclick="${fn}(${k})">${x.n}</button>`).join('')}</div>`;
 let h=`<div class="card"><div class="nm" style="font-size:14px">Betrieb</div>
 <div class="kv">Schichtmodell <b>×${sM().q} Leistung · ×${sM().w} Lohn</b></div>${sel(SHIFT,S.shift==null?1:S.shift,'setShift')}
 <div class="kv" style="margin-top:6px">Produkt-Rezept <b>Dichte ${dens()} kg/m³ · ${thk()} mm</b></div>${sel(REC,S.rec==null?-1:S.rec,'setRec')}
 <div class="kv">Dichte <input type="range" min="100" max="260" step="10" value="${dens()}" style="flex:1" onchange="setDens(this.value)"></div><div class="kv">Stärke <input type="range" min="40" max="200" step="10" value="${thk()}" style="flex:1" onchange="setThk(this.value)"></div>
 <div class="ds">Energie ×${recO().toFixed(2).replace('.',',')} · Preis ×${recP().toFixed(2).replace('.',',')} (dichter und dicker = teurer in Herstellung und Verkauf)</div>
 <div class="kv">Rohstoffcharge <b>${nf0(chipQ()*100)} % Qualität</b></div>
 <div class="kv" style="margin-top:6px">Holz-Lieferant <b>${nf0(supC()*100)} % Preis · Qualität ${supQ()>=0?'+':''}${nf0(supQ()*100)} %</b></div>${sel(SUP,S.sup==null?1:S.sup,'setSup')}
 <div class="kv" style="margin-top:6px">Ersatzteillager <b>${partTotal()} Teile · Lieferzeit ${PDELIV} s</b></div>${PARTC.map(([c,n])=>`<div class="kv">${n}<b>${S.pp[c]||0}/${PCAP}${S.pq.some(o=>o.c===c)?' (+'+S.pq.filter(o=>o.c===c).reduce((a,o)=>a+o.n,0)+' unterwegs)':''}</b></div><div class="btnrow" style="margin:2px 0"><button class="btn" style="font-size:11px" onclick="buyPart('${c}',3)">+3<small>${eur(partCost(c)*3)}</small></button></div>`).join('')}<div class="btnrow"><button class="btn ${S.pauto?'gr':''}" onclick="S.pauto=S.pauto?0:1;render(true)">Auto-Nachbestellung: ${S.pauto?'AN (unter 2 Stück)':'AUS'}</button></div>
 <div class="kv" style="margin-top:6px">Pausenraum <b>Stufe ${S.brk||0}/3</b></div><div class="btnrow"><button class="btn" ${(S.brk||0)>=3||S.money<brkCost(S.brk||0)?'disabled':''} onclick="buyBrk()">${(S.brk||0)>=3?'Voll ausgebaut':'Ausbauen'}<small>${(S.brk||0)>=3?'':eur(brkCost(S.brk||0))}</small></button></div>
 <div class="kv" style="margin-top:6px">Kantine <b>Stufe ${S.cant||0}/3</b></div><div class="btnrow"><button class="btn" ${(S.cant||0)>=3||S.money<kantCost(S.cant||0)?'disabled':''} onclick="buyKant()">${(S.cant||0)>=3?'Voll ausgebaut':'Ausbauen'}<small>${(S.cant||0)>=3?'':eur(kantCost(S.cant||0))}</small></button></div><div class="kv" style="margin-top:6px">Betriebsarzt <b>Stufe ${S.med||0}/3 · −${25*(S.med||0)} % Krankmeldungen</b></div><div class="btnrow"><button class="btn" ${(S.med||0)>=3||S.money<medCost(S.med||0)?'disabled':''} onclick="buyMed()">${(S.med||0)>=3?'Voll ausgebaut':'Ausbauen'}<small>${(S.med||0)>=3?'':eur(medCost(S.med||0))}</small></button></div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Umwelt</div><div class="kv">Jahreszeit <b>${SEASONS[season()]}</b></div><div class="kv">Wetter <b>${weather().n}</b></div><div class="kv">Branche <b>${wd().n}</b></div></div>`;
 h+=`<div class="card"><div class="nm" style="font-size:14px">Prozessfenster</div><div class="seg">${SPN.map((n,k)=>`<button class="${spI()===k?'on':''}" onclick="setSpt(${k})">${n}</button>`).join('')}</div><div class="ds">Sollwert-Fahrweise: ×${SPF[spI()]} Leistung. Zu hohe Werte senken die Qualität und erhöhen den Verschleiß, zu niedrige (Dampfmangel) kosten Leistung.</div>`+procWindow().map(([n,v,u,hi,lo])=>`<div class="kv">${n}<b style="color:${v>hi||v<lo?'#c1281d':'inherit'}">${v.toFixed(1).replace('.',',')} ${u} <small>(${lo}–${hi})</small></b></div>`).join('')+`</div>`;
 return h;}
function chCard(){return `<div class="card"><div class="nm" style="font-size:14px">Tagesaufgaben</div>`+(S.ch||[]).map(c=>{const t=CHT.find(x=>x.k===c.k),p=Math.min(1,(t.cur()-c.base)/c.n);return `<div class="kv">${chText(c)}<b>${eur(c.rw)}</b></div><div class="pb"><i style="width:${p*100}%"></i></div>`;}).join('')+`</div>`;}
function notesCard(){return `<div class="card"><div class="nm" style="font-size:14px">Meldungen</div>`+((S.notes||[]).length?S.notes.slice(0,12).map(n=>`<div class="ds" style="margin:3px 0">• ${esc(n.x)}</div>`).join(''):'<div class="ds">Keine Meldungen.</div>')+`</div>`;}
function ctrCard(){const c=S.ctr,act=c&&now()<c.end,cd=Math.max(0,((S.ctrCd||0)-now())/1000);return `<div class="card"><div class="nm" style="font-size:14px">Rahmenvertrag</div><div class="ds">30 Minuten Bonus auf alle Einnahmen, solange die Qualität mindestens 90 % beträgt.</div>${act?`<div class="kv">Läuft noch <b>${formatDuration((c.end-now())/1000)}</b></div>`:''}<div class="btnrow"><button class="btn gr" ${act||cd>0?'disabled':''} onclick="acceptContract()">${act?'Aktiv':cd>0?'Wieder in '+formatDuration(cd):'Annehmen'}</button></div></div>`;}

/* Geführtes Tutorial für die neueren Menüs */
function tut2(){const s=S.seen||(S.seen={});if(S.tut2Done)return null;
 if(S.stats.collects<4)return null;
 if(!s.warte)return 'Tipp: Öffne im Tab „Anlagen“ die Leitwarte. Dort stellst du Betriebsmodus, Schichten, Rezept und Ersatzteile ein.';
 if(!s.bm)return 'Tipp: Der Hammer-Knopf rechts öffnet den Baumodus – Anlagen verschieben, drehen, Anschlüsse wählen.';
 if(!s.plan)return 'Tipp: Im Baumodus findest du „Werk anpassen“: Grundstück, Layouts und Farben.';
 if(!s.res)return 'Tipp: Im Tab „Forschung“ schaltest du Boni und neue Technologien frei.';
 if(!s.fin)return 'Tipp: Im Tab „Werk“ gibt es Finanzen mit Kredit, Konkurrenz und Rahmenverträgen.';
 S.tut2Done=1;return null;}

/* Branchen: Produktbezeichnungen */
const WNAMES={0:null,1:['Hackschnitzel','Holzfasern','Trockenfasern','Beleimte Fasern','Fasermatte','MDF-Rohplatten','Zugeschnittene MDF','Geschliffene MDF','Verpackte MDF','MDF-Lager'],
 2:['Sägespäne','Späne','Trockenspäne','Pressgut','Pelletstrang','Rohpellets','Gebrochene Pellets','Gesiebte Pellets','Verpackte Pellets','Pelletlager']};
const PRODT=['annahme','refiner','trockner','evojet','form','presse','saege','profil','verpack','lager'];
let _origProd=null;
function applyWorld(){if(!_origProd)_origProd=PRODT.map(id=>TYPES[TI[id]].prod);const w=WNAMES[S.world||0];PRODT.forEach((id,k)=>{TYPES[TI[id]].prod=w?w[k]:_origProd[k];});}

/* ---------- Ersatzteile (9 Kategorien), Lieferzeit, Mindestbestand ---------- */
const PARTC=[['s','Sensoren'],['e','Elektrik'],['m','Motoren'],['l','Lager'],['h','Hydraulik'],['f','Filter'],['t','Fördertechnik'],['d','Dichtungen'],['v','Verschleißteile']];
const PCAP=12,PDELIV=45;
const partName=c=>(PARTC.find(x=>x[0]===c)||[0,'Teil'])[1];
function ppInit(){if(!S.pp){S.pp={};const base=Math.max(2,Math.floor((S.parts||0)/3)+1);for(const [c] of PARTC)S.pp[c]=Math.min(PCAP,base);}if(!S.pq)S.pq=[];if(S.pauto==null)S.pauto=0;}
const partCost=c=>Math.max(40,income()*30)*(c==='m'||c==='h'?1.6:c==='s'||c==='e'?1.2:1);
const partTotal=()=>PARTC.reduce((a,[c])=>a+(S.pp[c]||0),0);
function buyPart(c,n){ppInit();const have=(S.pp[c]||0)+S.pq.filter(o=>o.c===c).reduce((a,o)=>a+o.n,0);n=Math.min(n,PCAP-have);if(n<=0)return SFX.err();const cost=partCost(c)*n;if(S.money<cost)return SFX.err();S.money-=cost;S.stats.parts=(S.stats.parts||0)+cost;S.pq.push({c,n,t:PDELIV});SFX.up();render(true);}
function usePart(c){ppInit();if((S.pp[c]||0)>0){S.pp[c]--;return true;}return false;}
function partsTick(dt){ppInit();for(let k=S.pq.length-1;k>=0;k--){const o=S.pq[k];o.t-=dt;if(o.t<=0){S.pp[o.c]=Math.min(PCAP,(S.pp[o.c]||0)+o.n);S.pq.splice(k,1);}}
 if(S.pauto){for(const [c] of PARTC){const have=(S.pp[c]||0)+S.pq.filter(o=>o.c===c).reduce((a,o)=>a+o.n,0);if(have<2&&S.money>partCost(c)*6)buyPart(c,3);}}}
/* ---------- Störungsarten ---------- */
const FT={sensor:{n:'Sensorstörung',need:['electrician'],part:'s',dur:60},motor:{n:'Motorstörung',need:['electrician','mechanic'],part:'m',dur:100},
 hydraulik:{n:'Hydraulikstörung',need:['mechanic'],part:'h',dur:90},stau:{n:'Materialstau',need:['operator','mechanic'],part:'t',dur:50},
 qual:{n:'Qualitätsabweichung',need:['technologist','lab'],part:null,dur:70},filter:{n:'Filterverstopfung',need:['mechanic'],part:'f',dur:60},
 lager:{n:'Lagerschaden',need:['mechanic'],part:'l',dur:110},dicht:{n:'Dichtungsleck',need:['mechanic'],part:'d',dur:60}};
const FTK=Object.keys(FT);
let _fid=1;
function mkFault(i,type){const k=type||FTK[Math.floor(Math.random()*FTK.length)],d=FT[k],w=S.u[i].wr||0;
 return {id:(S.fid=(S.fid||0)+1),type:k,n:d.n,need:d.need,part:d.part,dur:d.dur*(1+.5*w),sev:w>.7?3:w>.4?2:1,why:w>.5?'Verschleiß '+Math.round(w*100)+' %':'Zufälliger Ausfall'};}

function faultCard(i){const u=S.u[i];if(!u.br||!u.fault)return '';const f=u.fault,w=S.staff.find(x=>x.id===u.rw);
 const st=u.chk>0?'Funktionsprüfung …':u.waitPart?'Wartet auf Ersatzteil: '+partName(f.part):u.waitWho?'Wartet auf '+f.need.map(r=>ROLES[r].n).join(' / ')+' (Schicht '+SHN[curShift()]+')':w?w.name+' repariert':'In Bearbeitung';
 return `<div class="card goal"><div class="nm" style="font-size:14px;color:#c1281d">${f.n} · Schweregrad ${f.sev}</div><div class="kv">Ursache<b>${f.why}</b></div><div class="kv">Benötigt<b>${f.need.map(r=>ROLES[r].n).join(' / ')}${f.part?' + '+partName(f.part):''}</b></div><div class="kv">Status<b>${st}</b></div><div class="pb y"><i style="width:${(u.rp||0)*100}%"></i></div></div>`;}

/* ---------- Buchhaltung ---------- */
function books(){const st=S.stats,rev=S.run;
 const varC=(st.spent||0)+(st.energy||0)+(st.latex||0)+(st.refunds||0);
 const fixC=(st.wages||0)+(st.parts||0)+(st.maint||0);
 const op=rev-varC-fixC,net=op-(st.interest||0);
 const lagerSilo=KINDS.reduce((a,k)=>a+(logActive(k)?Math.max(0,S.sil[k])*unitCost(k):0),0),lagerParts=PARTC.reduce((a,[c])=>a+(S.pp&&S.pp[c]||0)*partCost(c)*.6,0);
 const anl=S.u.reduce((a,u)=>a+(u.stored?0:TYPES[u.t].build*.5),0);
 const lager=lagerSilo+lagerParts+Math.max(0,S.fgFreeVal||0),debt=S.loan+apOpen();
 const known=varC+fixC+(st.interest||0);
 const resid=rev+(S.loan-((S.led&&S.led.intAcc)||0))+(st.credit||0)-apOpen()-(S.money-(S.mstart||0))-known;   // Investitionen/Sonstiges (Rest aus der Geldbilanz)
 return {rev,varC,fixC,op,net,lager,debt,anl,wert:S.money+S.pot+lager+anl-debt,inv:Math.max(0,resid),lost:st.lost||0};}
function bookCard(){const b=books(),st=S.stats;const r=(n,v,c)=>`<div class="kv">${n}<b style="${c?'color:'+c:''}">${eur(v)}</b></div>`;
 return `<div class="card"><div class="nm" style="font-size:14px">Gewinn- und Verlustrechnung (dieses Werk)</div>
 ${r('Umsatz (abgeholt + Aufträge + Handel)',b.rev)}${r('− Rohstoffe (bezahlt)',st.spent||0)}${r('− Energie / Betrieb',st.energy||0)}${r('− Latex',st.latex||0)}${r('− Rückerstattungen',st.refunds||0)}
 ${r('= Deckungsbeitrag',b.rev-b.varC)}${r('− Löhne',st.wages||0)}${r('− Ersatzteile',st.parts||0)}${r('− Reparatur / Wartung',st.maint||0)}
 ${r('= Betriebsergebnis',b.op,b.op<0?'#c1281d':'#2f8a46')}${r('− Zinsen',st.interest||0)}${r('= Nettogewinn',b.net,b.net<0?'#c1281d':'#2f8a46')}</div>
 <div class="card"><div class="nm" style="font-size:14px">Bilanz</div>${r('Verfügbares Geld',S.money)}${r('Noch nicht abgeholt (Kasse)',S.pot)}${r('Lagerwert (Silos, Ersatzteile, Fertigware)',b.lager)}${r('Anlagenwert (geschätzt)',b.anl)}${r('Schulden (Kredit)',S.loan)}${r('Offene Lieferantenrechnungen',apOpen())}${r('  davon aufgelaufene Zinsen (gesamt)',S.apInt||0)}${r('Offene Lohnforderungen',(S.owed&&S.owed.w)||0)}${r('Offene Betriebskosten',(S.owed&&S.owed.o)||0)}${r('Unternehmenswert',b.wert)}${r('Investitionen / sonstige Ausgaben (Rest)',b.inv)}${r('Einnahmen verloren (Kasse war voll)',b.lost)}</div>`;}

/* ---------- Zentrales Zeitsystem (V3 §30) ----------
   Echtzeit (now/CLOCK) · Simulationszeit (fester Schritt SIMT.step, unabhängig von Bildrate/Energiesparmodus)
   · Animationszeit (W3.update, nur Optik). Tempo 1×/2×/4×/Pause skaliert nur die Simulationszeit.
   Kein Offline-Verdienst: lange Lücken (Hintergrund) werden verworfen und nur Bau-/Vertragsuhren per shiftClocks angepasst. */
const SIMT={acc:0,step:0.1,maxSteps:60,t:0,steps:0,dropped:0,maxCatch:1.5};   // 60 Schritte = 1,5 s Nachholen × Tempo 4
/* simAdvance: führt feste Schritte aus. realSec = verstrichene Echtzeit seit dem letzten Aufruf (Ruckler bis maxCatch s werden vollständig nachgeholt);
   maxSteps begrenzt die Rechenzeit je Aufruf (Rest wird verworfen -> keine Spirale). Gibt die Anzahl ausgeführter Schritte zurück. */
function simAdvance(realSec,speed,fn){
 if(!(speed>0)||!(realSec>0))return 0;
 SIMT.acc+=Math.min(realSec,SIMT.maxCatch)*speed;let n=0;
 while(SIMT.acc>=SIMT.step-1e-9&&n<SIMT.maxSteps){fn(SIMT.step);SIMT.acc-=SIMT.step;SIMT.t+=SIMT.step;n++;}
 if(SIMT.acc>=SIMT.step-1e-9){SIMT.dropped+=SIMT.acc;SIMT.acc=0;}
 SIMT.steps+=n;return n;}
/* Zentrale Spielzeit: now() = Echtzeit + OFFS. advanceClock hält OFFS so, dass now() GENAU um die tatsächlich simulierte Zeit fortschreitet:
   - Pause/Hintergrund: now() steht (keine Fristen laufen ab), - Tempo k×: now() läuft k× schneller, - Ruckler: nachgeholt, verworfene Zeit zählt nicht.
   Damit laufen Aufträge, Bau, Forschung, Verträge, Kredit, Jahreszeit und Boost auf EINER Uhr (Spielzeit = Simulationszeit). */
function advanceClock(dWallMs,realSec,speed,fn){const t0=SIMT.t;const n=simAdvance(realSec,speed,fn);const dSim=(SIMT.t-t0)*1000;OFFS+=dSim-dWallMs;return n;}
/* ---------- Urlaub, Erholung, Sozialeinrichtungen (V3 §22–23) ----------
   Erholungsbedarf e.rest (0–100) steigt im Dienst (≈15 Min bis voll), senkt ab 70 die Moral. Urlaub (VAC_LEN s) setzt ihn zurück,
   die Schicht wird von Reserve/Vertretung abgedeckt (subFor). Auto-Planung genehmigt nur, wenn je Rolle höchstens ein Drittel fehlt. */
const VAC_LEN=180,REST_FULL=900;
const kantCost=l=>income()*2500*Math.pow(3,l)+800,medCost=l=>income()*3000*Math.pow(3,l)+1000;
function buyKant(){const l=S.cant||0;if(l>=3||S.money<kantCost(l))return SFX.err();S.money-=kantCost(l);S.cant=l+1;SFX.build();render(true);}
function buyMed(){const l=S.med||0;if(l>=3||S.money<medCost(l))return SFX.err();S.money-=medCost(l);S.med=l+1;SFX.build();render(true);}
const restOf=e=>e.rest||0;
function vacOk(e){if(e.absent>0||e.unit===-2)return false;const same=S.staff.filter(x=>x.role===e.role&&x.unit!==-2);return S.staff.filter(x=>x.role===e.role&&x.absent>0).length<Math.max(1,Math.floor(same.length/3));}
function vacation(id,auto){const e=S.staff.find(x=>x.id===id);if(!e||e.absent>0)return SFX.err();if(!vacOk(e)){if(!auto)toast('Zu viele Kollegen dieser Rolle fehlen bereits – Urlaub abgelehnt');return;}
 e.absent=VAC_LEN;e.vac=1;if(!auto)toast(e.name+' geht in den Urlaub ('+VAC_LEN+' s).');dirty();}
function vacTick(dt){for(const e of S.staff){
  if(e.absent>0&&e.vac){e.rest=Math.max(0,restOf(e)-dt*100/VAC_LEN);e.morale=Math.min(100,e.morale+dt*18/VAC_LEN);if(e.absent<=dt+.01)e.vac=0;}
  else if(!(e.absent>0)){e.rest=Math.min(100,restOf(e)+dt*100/REST_FULL);
   if(S.vacAuto&&e.rest>=85&&vacOk(e))vacation(e.id,true);}
  const r=restOf(e);if(r>70&&!(e.absent>0))e.morale=Math.max(0,e.morale-dt*(r-70)/30*.35);}
 if((S.cant||0)>0)for(const e of S.staff)if(e.morale<100)e.morale=Math.min(100,e.morale+.006*S.cant*dt);}
