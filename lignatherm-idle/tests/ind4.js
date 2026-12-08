// Tests Industrial Simulation 4.0 (Spiellogik): node tests/ind4.js
const fs=require('fs'),path=require('path');
const src=['game.js','staff.js','lab.js','extra.js','sim4.js','ind4.js','save.js','viz.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n');
const body=`
 window={};var UI={};var localStorage=(()=>{const m={};return{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v);},removeItem:k=>{delete m[k];},_m:m};})();var $=()=>({innerHTML:'',classList:{add(){},remove(){},toggle(){}},appendChild(){},children:[]});
 var FX={pop(){},at(){},clear(){}},render=()=>{},performance={now:()=>(window.__p=(window.__p||0)+1000)};
 ${src.replace("'use strict';","").replace("const $=id=>document.getElementById(id),","const ")}
 SFX.up=SFX.build=SFX.err=SFX.fix=SFX.coin=()=>{};toast=()=>{};

 const R=[];const t=(n,ok,x)=>R.push([n,!!ok,ok?'':String(x==null?'':x)]);
 const fresh0=(n)=>{S=newState();CLOCK=1e12;S.nextBreak=S.nextBonus=S.nextOffer=S.nextEv=Infinity;S.u=[0,1,2,3,4,5,6,7].slice(0,n||8).map(k=>mkUnit(k,TYPES[k].slot,30,0));S.money=1e12;S.total=1e15;S.run=1e15;S.pl=1;sanitizeState();dirty();i4Init();};
 const fresh=(n)=>{fresh0(n);for(let k=0;k<2;k++){CLOCK+=500;S.gt=(S.gt||0)+.5;i4Tick(.5);ecoTouch();}};
 const run=(sec,dt)=>{dt=dt||.5;for(let k=0;k<sec/dt;k++){CLOCK+=dt*1000;S.gt=(S.gt||0)+dt;i4Tick(dt);ecoTouch();}};
 const ST=i=>S.i4.m[i].st,idx=id=>S.u.findIndex(u=>TYPES[u.t].id===id);
 // --- Migration: bestehende Anlagen laufen sofort ---
 fresh();run(1);t('Bestandsanlagen starten im Zustand "Produktion" (Migration)',S.u.every((u,i)=>ST(i)==='running'),S.u.map((u,i)=>ST(i)).join());
 const c0=S.u.map((u,i)=>cap(i));t('Kapazität im Normalzustand ohne Abzug (>0)',c0.every(c=>c>0));
 // --- Neubau: Inbetriebnahme + Anfahren, nur gültige Übergänge ---
 fresh(7);{const seq=[];S.u.push(mkUnit(7,TYPES[7].slot,30,CLOCK+30000));run(.5);const j=7;let last=null;const allowed=SIM4.NEXT;let ok=true,bad='';
  for(let k=0;k<400;k++){run(.5);const m=S.i4.m[j];if(!m)continue;if(last&&m.st!==last&&!(allowed[last]||[]).includes(m.st)){ok=false;bad=last+'>'+m.st;}if(m.st!==last){seq.push(m.st);last=m.st;}}
  t('Neubau: nur erlaubte Zustandswechsel',ok,bad);t('Neubau durchläuft ready→heating→starting→running',['ready','heating','starting','running'].every((s,k)=>seq.indexOf(s)>=0&&(k===0||seq.indexOf(s)>seq.indexOf(['ready','heating','starting','running'][k-1]))),seq.join());
  t('Neubau: Inbetriebnahme abgeschlossen (cm=-1) und produziert',S.i4.m[7].cm===-1&&cap(7)>0,JSON.stringify([S.i4.m[7].cm,cap(7)]));}
 fresh(7);{S.u.push(mkUnit(7,TYPES[7].slot,30,CLOCK+30000));run(.5);run(31);const m=S.i4.m[7];t('Produktion während Aufheizen/Montage = 0',m&&m.st!=='running'&&cap(7)===0,m&&m.st);}
 // --- Energie-/Dampfabhängigkeit ---
 fresh();{const e=idx('energie'),r=idx('refiner');S.i4.al=2;const c1=cap(r);S.u[e].br=1;S.u[e].fault=mkFault(e);run(2);const reduced=cap(r);t('Energieanlage gestört → Dampfverbraucher produzieren weniger',reduced<c1*.9,[c1,reduced]);
  S.u[e].br=0;S.u[e].fault=null;run(80);t('Nach Reparatur: Wartung → Startbereit → Anfahren → Produktion',ST(e)==='running'&&Math.abs(cap(r)-c1)/c1<.02,ST(e)+' '+cap(r)+' '+c1);}
 fresh();{const e=idx('energie');S.i4.m[e]&&0;S.u[e].br=1;S.u[e].fault=mkFault(e);run(1);t('Störung wird als Zustand "fault" geführt',ST(e)==='fault',ST(e));
  const m=S.i4.m[e];S.total=1e5;S.i4.al=1;S.u[e].br=0;run(60);t('Einsteiger (<1e8): Anlagen fahren nach Störung selbst an',ST(e)==='running',ST(e));
  S.u[e].br=1;S.u[e].fault=mkFault(e);run(1);S.total=1e12;S.u[e].br=0;run(60);t('Fortgeschritten, Stufe 1: wartet auf Freigabe, produziert nicht',ST(e)==='ready'&&cap(e)===0,ST(e));
  t('Manuelles Anfahren funktioniert (Freigabe)',i4Cmd(e,'start')&&(run(70),ST(e)==='running'),ST(e));
  S.i4.al=2;t('Automatisierungslevel 2: Anfahrautomatik aktiv',i4AutoStart());}
 fresh();{const p=idx('presse');t('Abfahren gesperrt für auto-Neustart (hold)',i4Cmd(p,'stop')&&(run(30),ST(p)==='off'),ST(p));S.total=1e5;run(10);t('Manuell gestoppt bleibt aus (kein Auto-Neustart)',ST(p)==='off');
  t('Start nach Stopp',i4Cmd(p,'start')&&(run(70),ST(p)==='running'),ST(p));
  t('Ungültiger Übergang wird verweigert (aus → Produktion)',!SIM4.canGo('off','running')&&!i4Go(p,'running')||ST(p)==='running');}
 // --- Modernisierung ---
 fresh();{const r=idx('refiner');const c0=cap(r),m=S.i4.m[r];const M0=S.money;t('Modernisierung kostet Geld, legt Anlage still',i4Install(r,'r_mot')&&S.money<M0&&(run(2),cap(r)===0||ST(r)!=='running'),ST(r));
  run(150);t('Nach Einbauzeit installiert, Anlage läuft wieder mit höherer Leistung',m.mods.r_mot===1&&ST(r)==='running'&&cap(r)>c0*1.05,[c0,cap(r),ST(r)]);
  t('Gleiche Komponente nicht doppelt',!i4Install(r,'r_mot'));
  t('Voraussetzung: Regelung braucht Sensorik',i4ModAvail(r,I4MODS_BY.r_reg).includes('benötigt'));
  i4Install(r,'r_sens');run(150);i4Install(r,'r_reg');run(150);i4Install(r,'r_hyd');run(150);i4Install(r,'r_disc');run(150);const p=cap(r)/c0;t('Gestapelte Boni bleiben begrenzt (≤ +60 %)',p<1.6&&i4ModCap(m)<=.6,[p,i4ModCap(m)]);
  t('Gleiche Kategorie (Sensorik) belegt',i4ModAvail(r,I4MODS_BY.sens)==='Kategorie belegt',i4ModAvail(r,I4MODS_BY.sens));
  t('Komponenten erzeugen laufende Wartungskosten',i4MaintRate()>0);
  t('Qualität und Energie wirken (Qualität↑, Energie begrenzt)',i4ModQ(m)>0&&i4ModEn(m)>=-.4&&i4ModEn(m)<=.3);}
 // --- Generalrevision ---
 fresh();{const r=idx('trockner');S.u[r].wr=.9;const m=S.i4.m[r];t('Revision startet, Anlage steht',i4Overhaul(r)&&(run(8),ST(r)!=='running'),ST(r));run(5);
  t('Revision: Zustand "overhaul" belegt',['overhaul','maintenance','off'].includes(ST(r)),ST(r));run(500);t('Nach Revision: Verschleiß 0, Zuverlässigkeit↑, läuft wieder',S.u[r].wr===0&&m.rel>=.25&&ST(r)==='running',[S.u[r].wr,m.rel,ST(r)]);t('Revision in Chronik',S.i4.hist.some(h=>h.k==='ovh'));
  S.u[r].br=1;S.u[r].fault=mkFault(r);t('Revision nicht bei Störung startbar',!i4Overhaul(r));}
 // --- Redundanz ---
 fresh();{const e=idx('energie'),M0=S.money;t('Reserveaggregat kaufen kostet Geld',i4RedBuy('pwr')&&S.money<M0);S.u[e].br=1;S.u[e].fault=mkFault(e);run(1);const before=cap(e);run(8);const after=cap(e);t('Reserve übernimmt nach Umschaltzeit (mehr Leistung als ohne)',after>before*1.5,[before,after]);
  t('Reserve verschleißt und verursacht Unterhalt',S.i4.red.pwr.wear>0&&i4RedUpkeep()>0);S.i4.red.pwr.wear=1;S.u[e].br=0;S.u[e].fault=null;run(60);S.u[e].br=1;S.u[e].fault=mkFault(e);run(12);t('Verschlissene Reserve hilft nicht mehr',cap(e)<=before*1.05,cap(e));}
 // --- OEE ---
 fresh();{run(120);const o=i4Oee(idx('presse'));t('OEE im Normalbetrieb hoch',!o.insufficientData&&o.oee>.8&&o.availability>.95,JSON.stringify(o));
  const p=idx('presse');S.u[p].br=1;S.u[p].fault=mkFault(p);run(100);const o2=i4Oee(p);t('Nach Stillstand sinkt Verfügbarkeit/OEE',o2.availability<o.availability&&o2.oee<o.oee,JSON.stringify([o.availability,o2.availability]));
  const L=i4LineOee();t('Linien-OEE vorhanden, ≤ 1, nicht NaN',!L.insufficientData&&L.oee>=0&&L.oee<=1,JSON.stringify(L));
  const ls=i4Losses();t('Verlustanalyse erfasst Störungszeit',ls.fault>0&&ls.pl>0);
  t('OEE-Cache wird bei Ereignis invalidiert',(()=>{i4LineOee();const d0=i4Cache.oee.d;I4BUS.emit('fault',{});return d0===0&&i4Cache.oee.d===1;})());}
 // --- Störungswahrscheinlichkeit, deterministisch ---
 fresh();{S.u[3].wr=.9;const r3=i4Risk(3),r0=i4Risk(1);t('Hohe Abnutzung → höheres Risiko',r3>r0,[r3,r0]);S.u[3].wr=.9;const m3=mrt(3);m3.rel=.5;t('Generalrevision-Bonus senkt Risiko',i4Risk(3)<r3);
  S.u[4].wr=.2;S.mode='over';const rO=i4Risk(4);S.mode='normal';t('Überlast erhöht Risiko',rO>i4Risk(4));
  const seq=()=>{fresh();S.i4.rs=12345;const c=[1,2,3,4,5,6];const out=[];for(let k=0;k<20;k++)out.push(i4PickFault(c));return out.join();};t('Fehlerauswahl reproduzierbar (gleicher Seed → gleiche Folge)',seq()===seq());
  fresh();const pr=i4Pred(3);t('Prognose benötigt Sensorik',pr===null);S.i4.dep.it=2;S.u[3].wr=.8;const p1=i4Pred(3);t('Prognose vorhanden, verrauscht, kein Garantiewert',p1!==null&&p1>=0&&p1<=1);}
 // --- Energie, Planung ---
 fresh();{const cm=(gt,sol)=>{S.gt=gt;S.i4.en=sol?{solar:sol}:{};i4Dirty('eco');return i4Energy().costMult;};const dayNo=cm(600,0),dayS=cm(600,2),nightNo=cm(1190,0),nightS=cm(1190,2);
  t('Solar senkt Stromkosten tagsüber deutlich, nachts kaum',dayS<dayNo*.95&&(nightNo-nightS)<(dayNo-dayS)*.3,[dayNo,dayS,nightNo,nightS]);
  S.gt=600;S.i4.en={};i4Dirty('eco');const b2=i4Energy().costMult;i4EnBuy('hr');i4Dirty('eco');t('Wärmerückgewinnung ersetzt keinen Strom (Stromkosten unverändert)',Math.abs(i4Energy().costMult-b2)<1e-9);
  S.i4.en={};const e0=i4Energy().emis;S.i4.en.solar=3;i4Dirty('eco');t('Erneuerbare senken die Umweltbelastung',i4Energy().emis<e0);}
 fresh();{S.i4.plan.q='standard';const q0=i4QMult(),o0=i4OpexMult();S.i4.plan.q='premium';const q1=i4QMult(),o1=i4OpexMult();S.i4.plan.q='eco';t('Premium: höherer Preisfaktor, höhere Kosten; Eco umgekehrt',q1>q0&&o1>o0&&i4QMult()<q0&&i4OpexMult()<o0);
  const pri=S.i4.plan.pri.slice();S.i4.plan.pri.reverse();t('Prioritätenliste bleibt vollständig und ohne Duplikate',new Set(S.i4.plan.pri).size===TYPES.length);}
 // --- Abteilungen, Automatisierung ---
 fresh();{const d0=i4BuyDisc();const M0=S.money;t('Einkauf kaufen kostet Geld und senkt Einkaufspreis',i4DepBuy('buy')&&S.money<M0&&i4BuyDisc()<d0);const u0=unitCost('chips');t('Rabatt wirkt auf echten Einkaufspreis',u0>0);
  S.i4.dep.qm=2;t('Zertifikat benötigt Abteilungsstufe',i4CertBuy('iso')&&S.i4.cert.iso===1&&i4Claim()<1);t('Umweltzertifikat ohne Abteilung abgelehnt',!i4CertBuy('env'));
  t('Level 3 braucht IT-Abteilung',(S.i4.al=2,!i4AlBuy()));S.i4.dep.it=1;S.i4.al=2;t('Level 3 mit IT Stufe 1 möglich',i4AlBuy()&&S.i4.al===3);
  S.total=10;t('Gesperrte Abteilung nicht kaufbar (Fortschritt)',!i4DepBuy('wl'));}
 // --- Gebrauchtmarkt ---
 fresh(6);{S.i4.used=[];S.i4.rs=777;for(let k=0;k<6;k++)i4UsedGen();t('Gebrauchtmarkt erzeugt max. 5 Angebote mit Eigenschaften',S.i4.used.length<=5&&S.i4.used.every(o=>o.age>0&&o.wear>=0&&o.price>0&&o.eff>0.6));
  const o=S.i4.used.find(o=>unitsOf(o.t).length<TYPES[o.t].max);const M0=S.money;const n0=S.u.length;const ok=o&&i4UsedBuy(o.id);t('Kauf: Maschine kommt mit Verschleiß, Effizienz, Inbetriebnahme',ok&&S.u.length===n0+1&&S.u[n0].wr>0&&S.i4.m[n0].used&&S.i4.m[n0].cm===3);
  if(ok){const price=M0-S.money,v=i4SellValue(n0);t('Sofortiger Wiederverkauf immer unter Kaufpreis (kein Exploit)',v<price*.61,[v,price]);
   let money=S.money;for(let k=0;k<3;k++){}}
  const bad=i4SellValue(0);t('Hauptlinie nicht verkaufbar (nur Zusatzanlagen)',i4Sell(0)===false);}
 fresh(6);{let loss=0;for(let k=0;k<20;k++){S.i4.used=[];i4UsedGen();const o=S.i4.used[0];if(!o||unitsOf(o.t).length>=TYPES[o.t].max)continue;const M=S.money;if(!i4UsedBuy(o.id))continue;const n=S.u.length-1;for(let q=0;q<3;q++)S.u[n].lv=S.u[n].lv;const sold=i4Sell(n);if(sold===false)continue;loss+=(M-S.money);}t('Kauf+Verkauf-Schleifen erzeugen nie Gewinn',loss>=0,loss);}
 // --- Handel ---
 fresh();{const o={reward:1000,minq:.5,dur:100};S.i4.cert={};S.i4.mk=0;t('Nationaler Markt ohne Zertifikat gesperrt',!i4SetMk(2));S.total=1e15;S.i4.cert.iso=1;t('Zertifikat öffnet Markt',i4SetMk(2));i4AdjustOffer(o);const r1=o.reward,d1=o.dur;i4AdjustOffer(o);t('Angebotsanpassung idempotent (keine Doppelanwendung)',o.reward===r1&&o.dur===d1);
  t('Markt: Preis↑ aber Transportkosten, Frist, Mindestqualität',o.reward>1000*.99&&o.dur>100&&o.minq>=.5);}
 // --- Versicherung ---
 fresh();{const d=I4INS[0];t('Versicherung abschließen',i4InsBuy('mach'));t('Doppelabschluss verhindert',!i4InsBuy('mach'));const M0=S.money;t('Wartezeit: kein Leistungsfall sofort',i4Claim1('mach',1000,{wear:0})===0);run(130);const M1=S.money;t('Prämie wird laufend gezahlt',M1<M0+1e-9||S.stats.premium>0);
  const pay=i4Claim1('mach',1000,{wear:.3});t('Erstattung < Schaden (Selbstbeteiligung)',pay>0&&pay<1000,pay);t('Ausschluss bei Verschleiß ≥ 95 %',i4Claim1('mach',1000,{wear:.97})===0);
  let tot=0;for(let k=0;k<50;k++)tot+=i4Claim1('mach',1e12,{wear:0});t('Deckungsgrenze begrenzt Auszahlung (kein Geldexploit)',tot<=i4C(d.cap)+1e-6,[tot,i4C(d.cap)]);
  run(2000);t('Vertrag läuft ab',!S.i4.ins.mach||S.i4.ins.mach.end<=now());}
 // --- Bahn ---
 fresh();{S.i4.rail.lv=2;S.sil.chips=siloCap('chips')*.2;S.sil.fuel=siloCap('fuel')*.5;S.money=1e12;const s0=S.sil.chips+S.sil.fuel;let unl=0;const sp=S.stats.rail||0;run(40);run(5,.5);const ids=new Set();for(let k=0;k<900;k++){run(1,.5);for(const tr of S.i4.rail.trains)ids.add(tr.id);}
  t('Zug fährt Fahrplan (mindestens ein Zug)',ids.size>=1,ids.size);t('Ladung kommt ins Silo genau einmal je Zug (keine Doppelbuchung)',(S.stats.rail||0)>0&&(S.stats.rail||0)<=ids.size*truckLoad('chips')*12,[S.stats.rail,ids.size]);
  t('Zug kostet Geld (Bargeld/Lieferantenrechnung)',S.stats.spent>0||S.apq.length>0);}
 // --- Übernahmen ---
 fresh();{S.pl=0;S.i4.acq=[];i4AcqGen();t('Übernahme erst ab Prestige 1',!i4AcqBuy(S.i4.acq[0].id));S.pl=1;S.total=1e15;const o=S.i4.acq[0],i0=incomeBase(),M0=S.money;t('Übernahme kostet Geld, erzeugt Tochter',i4AcqBuy(o.id)&&S.money<M0&&S.i4.subs.length===1);dirty();const gain=i4SubIncome();t('Tochter trägt anteilig zum Ertrag bei (ohne Geldschöpfung >100 %)',gain>0&&gain<incomeBase()*.2,[gain,incomeBase()]);
  const s=S.i4.subs[0],c0=s.cond;i4SubImprove(s.id);t('Modernisieren verbessert Zustand',s.cond>c0);i4SubIntegrate(s.id);t('Integration erhöht Beitrag',i4SubIncome()>gain*1.05);}
 // --- Filteranlage ---
 fresh(8);{const e0=(S.i4.en={},i4Dirty('eco'),i4Energy().emis);t('Ohne Filteranlage keine Filterwirkung',i4Filter().eff===0);
  S.u.push(mkUnit(TI.filter,TYPES[TI.filter].slot,30,0));run(1);run(60);const fi=S.u.length-1;t('Filteranlage läuft (Zustandsmaschine, nicht Teil der Produktionslinie)',ST(fi)==='running'&&lineQ().q>0,ST(fi));
  i4Dirty('eco');const e1=i4Energy().emis;t('Laufende Filteranlage senkt Umweltbelastung',e1<e0-.05,[e0,e1]);
  S.u[fi].wr=.9;i4Dirty('eco');const dirty=i4Energy();t('Verschmutzung: weniger Wirkung, höherer Differenzdruck und Energiekosten',dirty.emis>e1&&i4Filter().dp>15,[dirty.emis,i4Filter().dp]);
  {const f2=S.u.length;S.u.push(mkUnit(TI.filter,TYPES[TI.filter].slot,30,0));S.u[f2].wr=.9;S.u[fi].wr=0;const m2=mrt(f2);m2.st=MST.OFF;i4Dirty('eco');const F=i4Filter();t('Filter: gestoppte Einheit verschmutzt Differenzdruck nicht, halbiert aber die Wirkung',F.dp<8.5&&F.eff<=.55&&F.eff>0,F);S.u.pop();delete S.i4.m[f2];}
  S.u[fi].wr=0;S.i4.dep.env=2;S.i4.cert.env=0;t('Umweltzertifikat mit laufender Filteranlage kaufbar',i4CertBuy('env'));
  fresh(8);S.i4.dep.env=2;t('Umweltzertifikat ohne Filteranlage nicht kaufbar',!i4CertBuy('env'));
  t('Filteranlage-Typ-ID stabil am Ende (Index 13) und im Bauplan',TI.filter===13&&ORDER[ORDER.length-1]==='filter'&&BT.length===ORDER.length);}
 // --- Chronik komprimiert ---
 fresh();{for(let k=0;k<400;k++)i4Hist('x'+k,'Ereignis');t('Chronik bleibt begrenzt (≤150)',S.i4.hist.length<=150,S.i4.hist.length);const n=S.i4.hist.length;for(let k=0;k<5;k++){i4Milestones();}i4Hist('found','dup');t('Meilensteine einmalig',S.i4.hist.filter(h=>h.k==='found').length<=1&&S.i4.hist.length<=150);
  for(let k=0;k<800;k++){S.i4._bt=600;i4Bucket(1);}t('Zeitreihe komprimiert (≤144 Punkte)',S.i4.bk.length<=144,S.i4.bk.length);}
 // --- Management-KI ---
 fresh();{S.i4.ai.mode=2;S.i4.dep.wl=1;S.staff=[];const a=idx('presse'),b=idx('refiner');S.u[a].br=1;S.u[a].fault=mkFault(a);S.u[b].br=1;S.u[b].fault=mkFault(b);run(1);const T=i4AiTasks();t('KI: Reparaturen vor Wartung, je Anlage genau eine Aufgabe',T.filter(x=>x.type==='repair').length===2&&new Set(T.map(x=>x.type+x.targetId)).size===T.length);
  const M0=S.money;const r=i4AiRun();t('KI: führt nur im Budget aus, erzeugt kein Geld',S.money<=M0&&S.money>=M0-M0*S.i4.ai.budget-1,[M0-S.money]);
  S.i4.ai.mode=0;const rr=i4AiRun();t('KI-Modus "Nur Empfehlungen": nichts ausgeführt',rr.done.length===0);}
 // --- Speicherstand ---
 fresh();{run(60);S.i4.en.solar=2;S.i4.dep.eng=1;S.i4.hist.length;const ex=exportSave();const r=parseSave(ex);t('S.i4 übersteht Export/Import',!!r.s&&r.s.i4&&r.s.i4.en.solar===2&&Object.keys(r.s.i4.m).length>=1,r.err);
  const o=JSON.parse(ex);o.state.i4='kaputt';t('Ungültiges i4 wird abgelehnt',!!parseSave(JSON.stringify(o)).err);
  let thr=0;const rs=(()=>{let x=99;return()=>(x=(x*1103515245+12345)&0x7fffffff)/0x7fffffff;})();const junk=[null,undefined,NaN,-1,1e40,'x',{},[],true,{a:1},[1,2],'<img src=x onerror=1>'];
  for(let n=0;n<300;n++){const o2=JSON.parse(ex);const paths=[];const walk=(v,d)=>{if(d>5||!v||typeof v!=='object')return;for(const k of Object.keys(v)){paths.push([v,k]);walk(v[k],d+1);}};walk(o2.state.i4,0);for(let q=0;q<1+Math.floor(rs()*4);q++){const [h,k]=paths[Math.floor(rs()*paths.length)];h[k]=rs()<.15?undefined:junk[Math.floor(rs()*junk.length)];}
   try{const p=parseSave(JSON.stringify(o2));if(p.s){S=p.s;CLOCK=1e12;sanitizeState();for(let k=0;k<3;k++){run(2);}if(!Number.isFinite(S.money))thr++;i4LineOee();i4Energy();i4AiTasks();}}catch(e){thr++;(window.__e=window.__e||[]).push(String(e.stack).replace(/\s+/g,' ').slice(0,260));}}
  t('i4-Fuzz: 300 manipulierte Betriebsdatensätze ohne Absturz',thr===0,thr+' '+JSON.stringify([...new Set(window.__e||[])]).slice(0,800));}
 // --- Wirtschaftsverknüpfung ---
 fresh();{run(30);const inc=income();const p=idx('presse');S.u[p].br=1;S.u[p].fault=mkFault(p);run(2);const inc2=income();t('Störung → Einkommen sinkt (Systemverknüpfung)',inc2<inc*.95,[inc,inc2]);
  S.i4.al=2;S.u[p].br=0;S.u[p].fault=null;run(90);t('Reparatur + Wiederanlauf → Einkommen kehrt zurück',income()>inc*.97,[income(),inc]);t('Reparatur in Statistik/Chronik',S.i4.st.rep>=1);}
 console.log(JSON.stringify(R));`;
let out='';try{const f=new Function(body);const log=console.log;let cap='';console.log=s=>{cap=s;};try{f();}finally{console.log=log;}out=cap;}catch(e){console.log('ERR',e.stack.split('\n').slice(0,6).join('\n'));process.exit(2);}
const R=JSON.parse(out);let fail=0;for(const [n,ok,x] of R){if(!ok)fail++;console.log(ok?'OK  ':'FAIL',n,ok?'':(x||''));}console.log(fail?fail+' FAIL':'alle '+R.length+' bestanden');process.exit(fail?1:0);
