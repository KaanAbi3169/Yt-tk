/* Headless-Logiktests (ohne Browser): node tests/logic.js */
const fs=require('fs'),path=require('path');
const src=['game.js','staff.js','lab.js','extra.js','sim4.js','ind4.js','save.js','viz.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n');
const body=`
 window={};var UI={};var localStorage=(()=>{const m={};return{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{if(localStorage.full)throw new Error('Quota');m[k]=String(v);},removeItem:k=>{delete m[k];},_m:m};})();var $=()=>({innerHTML:'',classList:{add(){},remove(){},toggle(){}},appendChild(){},children:[]});
 var FX={pop(){},at(){},clear(){}},render=()=>{},performance={now:()=>(window.__p=(window.__p||0)+1000)};
 ${src.replace("'use strict';","").replace("const $=id=>document.getElementById(id),","const ")}
 SFX.up=SFX.build=SFX.err=SFX.fix=SFX.coin=()=>{};toast=()=>{};
 const R=[];const t=(n,ok)=>R.push([n,!!ok]);
 const fresh=()=>{S=newState();CLOCK=1e12;S.nextBreak=S.nextBonus=S.nextOffer=S.nextEv=Infinity;S.u=[0,1,2,3,4,5].map(k=>mkUnit(k,TYPES[k].slot,30,0));S.money=1e9;sanitizeState();dirty();};
 const tick=(n)=>{for(let k=0;k<n;k++){CLOCK+=1000;dirty();coreTick(1);}};
 const hireR=(role)=>{const a=genApplicant();a.role=role;a.wm=1;S.apps.push(a);hireApp(a.id);return S.staff[S.staff.length-1];};
 // 1 Vertragslohn bleibt stabil
 fresh();let e=hireR('operator');const w0=wageOf(e);S.u.forEach(u=>u.lv=200);dirty();income();t('Vertragslohn unabhängig von Einnahmen',Math.abs(wageOf(e)-w0)<1e-9);
 // 2 ein Operator je Anlage und Schicht
 fresh();S.shift=1;const a1=hireR('operator'),a2=hireR('operator'),a3=hireR('operator');
 const cell=(i,s)=>S.staff.filter(x=>x.role==='operator'&&x.unit===i&&shiftOf(x)===s).length;
 let okc=true;for(let i=0;i<S.u.length;i++)for(let s=0;s<3;s++)if(cell(i,s)>1)okc=false;t('max. 1 Operator je Anlage und Schicht',okc);
 t('Operatorplätze = Anlagen × Schichten',slotsFor('operator')===S.u.filter((u,i)=>built(i)).length*2);
 // 3 Schichtkalender: Bonus nur in aktiver Schicht
 fresh();S.shift=1;const o1=hireR('operator');o1.unit=0;o1.sh=0;S.gt=0;tick(2);const b0=opBonus(0);S.gt=480;tick(2);const b1=opBonus(0);t('Operator wirkt nur in eigener Schicht',b0>0&&b1===0);
 // 4 Reparatur: ohne Mitarbeiter kein Fortschritt, mit Mitarbeiter + Teil verbraucht
 fresh();S.shift=0;S.u[2].br=1;S.u[2].fault=mkFault(2,'hydraulik');ppInit();S.pp.h=2;tick(30);t('ohne Instandhalter keine Reparatur',S.u[2].br===1&&S.u[2].rp===0);
 const m=hireR('mechanic');m.sh=0;S.gt=0;tick(5);t('Ersatzteil wird verbraucht',S.pp.h===1);
 tick(200);t('Reparatur endet mit Prüfung',S.u[2].br===0&&!S.u[2].fault);
 fresh();S.shift=0;S.u[3].br=1;S.u[3].fault=mkFault(3,'hydraulik');ppInit();S.pp.h=0;const m2=hireR('mechanic');m2.sh=0;S.gt=0;tick(60);t('ohne Teil wartet die Reparatur',S.u[3].br===1&&S.u[3].waitPart===1&&(S.u[3].rp||0)===0);
 // 5 eine Aufgabe je Mitarbeiter
 fresh();S.shift=0;ppInit();for(const c in S.pp)S.pp[c]=5;S.u[1].br=1;S.u[2].br=1;S.u[1].fault=mkFault(1,'hydraulik');S.u[2].fault=mkFault(2,'hydraulik');const m3=hireR('mechanic');m3.sh=0;S.gt=0;tick(3);t('Mitarbeiter bearbeitet nur eine Aufgabe',(S.u[1].rw===m3.id)!==(S.u[2].rw===m3.id));
 // 6 Aufträge teilen die Produktion
 fresh();const inc0=income();S.orders=[{prog:0,target:1e9,end:CLOCK+1e9,reward:1,cust:'x',cls:'s',minq:0}];dirty();const inc1=income();S.orders.push({prog:0,target:1e9,end:CLOCK+1e9,reward:1,cust:'y',cls:'s',minq:0});dirty();const inc2=income();
 t('Aufträge binden Durchsatz (Einnahmen sinken)',inc1<inc0&&inc2<inc1);
 fresh();S.orders=[{prog:0,target:1e9,end:CLOCK+1e9,reward:1,cust:'x'},{prog:0,target:1e9,end:CLOCK+1e9,reward:1,cust:'y'}];tick(10);const q=lineQ().q;t('Summe der Auftragsfortschritte <= Durchsatz',S.orders[0].prog+S.orders[1].prog<=q*10*orderDiv()+1e-6);
 // 7 Prestige-Bonus ohne Aktien-Multiplikator
 fresh();S.aktien=0;const p0=priceMult();S.aktien=42;const p1=priceMult();t('Aktien erhöhen Einnahmen nicht',Math.abs(p0-p1)<1e-12);
 // 8 Validierung
 fresh();S.money=NaN;S.u[0].lv=1e9;S.u[1].br=1;S.u[1].fault=null;sanitizeState();t('NaN bereinigt',Number.isFinite(S.money)&&S.u[0].lv<=LVCAP[S.u[0].ct]);t('Störung bleibt nach Laden erhalten',S.u[1].br===1&&!!S.u[1].fault);
 // 9 Prestige: Mitarbeiterübernahme begrenzt
 fresh();S.pl=1;S.run=9e12;S.rep=100;for(const x of TYPES)if(!typeBuilt(TI[x.id]))S.u.push(mkUnit(TI[x.id],defSlot(TI[x.id]),30,0));const st=[hireR('operator'),hireR('mechanic'),hireR('electrician')];S.carry=st.map(x=>x.id);
 labInit();for(const k in S.latex.stock)S.latex.stock[k]=1e6;dirty();S.aw={a_cash:5};const ready=pReady();if(ready){doPrestige();}t('Prestige 2 übernimmt max. 1 Mitarbeiter',ready&&S.pl===2&&S.staff.length===1);t('Meilensteine bleiben nach Prestige',S.aw&&S.aw.a_cash===5);
 // 10 Materialkosten bleiben in jeder Ausbaustufe unter 60 % der Einnahmen (statisch, nicht einkommensabhängig)
 for(const n of [1,2,3,4,6]){S=newState();CLOCK=1e12;S.u=[...Array(n).keys()].map(k=>mkUnit(k,TYPES[k].slot,Math.max(1,30-k*3),0));sanitizeState();dirty();const q=lineQ().q;let c=0;for(const k of KINDS)if(consumes(k))c+=demand(k,q)*unitCost(k);const rev=q*TYPES[TI[lastProd()]].val*priceMult()*xM()*INC_SCALE;t('Materialanteil Kette '+n+' <= 60 % ('+Math.round(c/rev*100)+' %)',c<=rev*.6);}
 // 10b
 fresh();{const q=lineQ().q;let c=0;for(const k of KINDS)if(consumes(k))c+=demand(k,q)*unitCost(k);t('Materialkosten > 0',c>0);}
 // 11 Speicherarchitektur
 fresh();S.money=1234;save();t('Speichern/Laden Rundreise',load()&&load().money===1234&&load().sv===SAVE_SV);
 for(let i=0;i<3;i++)localStorage.removeItem(SK.bak(i));localStorage.setItem(KEY,'{kaputt');const lr=loadMain();t('defekter Stand wird gesichert, nicht gelöscht',lr.corrupt===true&&localStorage.getItem(SK.corrupt)==='{kaputt'&&localStorage.getItem(KEY)==='{kaputt');
 fresh();S.money=777;saveSlotBackup('t');localStorage.setItem(KEY,'x');const rec=loadMain();t('Wiederherstellung aus Backup',rec.s&&rec.s.money===777&&!!rec.recovered);
 t('Import verwirft ungültiges JSON',!!parseSave('{"v":3}').err&&!!parseSave('nein').err&&!!parseSave('{"v":4,"money":"x","u":[]}').err);
 fresh();const ex=exportSave();const pi=parseSave(ex);t('Export → Import identisch',pi.s&&pi.s.money===S.money&&pi.s.u.length===S.u.length);
 fresh();localStorage.full=true;const th=[];toast=x=>th.push(x);save();localStorage.full=false;t('Speicherfehler wird gemeldet',th.length===1&&!!SAVEI.err);
 for(let i=0;i<5;i++){fresh();S.money=100+i;saveSlotBackup('r'+i);}t('Backup-Rotation max. '+NBAK,[0,1,2].every(i=>localStorage.getItem(SK.bak(i)))&&!localStorage.getItem(SK.bak(3))&&parseSave(localStorage.getItem(SK.bak(0))).s.money===104);
 // 12 Zeitsystem
 {const run=(fps,sp,secs)=>{SIMT.acc=0;SIMT.t=0;let n=0;for(let i=0;i<fps*secs;i++)n+=simAdvance(1/fps,sp,()=>{});return SIMT.t;};
 t('Simulationszeit unabhängig von der Bildrate (30 vs 60 FPS)',Math.abs(run(60,1,10)-run(30,1,10))<0.25&&Math.abs(run(60,1,10)-10)<0.25);
 t('4× läuft viermal so schnell, Pause stoppt',Math.abs(run(60,4,10)-40)<0.5&&run(60,0,10)===0&&Math.abs(run(60,2,10)-20)<0.3);
 SIMT.acc=0;const big=simAdvance(60,1,()=>{});t('große Lücke erzeugt keinen Nachlauf (Cap)',big<=SIMT.maxSteps&&SIMT.acc<SIMT.step);}
 // 13 Fertigwarenlager / Abhol-LKW / Teillieferung
 {fresh();const q=lineQ().q;const tg=q*ORD_SH*250;S.orders=[{prog:0,ship:0,target:tg,end:CLOCK+1e10,reward:1e8,cust:'x',cls:'Standard',minq:0}];dirty();
 const m0=S.money;let partial=false,done=false,maxStock=0;for(let i=0;i<4000&&!done;i++){tick(1);maxStock=Math.max(maxStock,fgStock());const o=S.orders[0];if(o&&o.ship>0&&o.ship<o.target*.99&&S.money>m0+1e6)partial=true;if(!S.orders.length)done=true;}
 t('Auftrag wird per Abhol-LKW vollständig geliefert und bezahlt',done&&S.money>m0+9e7);t('Teillieferung vor Fertigstellung bezahlt',partial);t('Lagerbestand überschreitet Kapazität nicht',maxStock<=fgCap()+1e-6);
 fresh();S.fgLv=0;const q2=lineQ().q;S.orders=[{prog:0,ship:0,target:q2*1e4,end:CLOCK+1e12,reward:1,cust:'y',cls:'Standard',minq:0}];S.orders[0].truck={eta:CLOCK+1e15,amt:0,fin:false};dirty();tick(600);t('volles Lager blockiert Auftragsproduktion',S.orders[0].prog<=fgCap()+1e-6&&(S.stats.fgBlocked||0)>0);}
 // 14 Chargenqualität: Lieferqualität = Produktionsdurchschnitt, nicht Momentwert
 {fresh();if(!typeBuilt(TI.presse))S.u.push(mkUnit(TI.presse,defSlot(TI.presse),30,0));dirty();labInit();const q0=quality();S.orders=[{prog:0,ship:0,qs:0,bn:7,target:100,end:CLOCK+1e12,reward:1e6,cust:'z',cls:'Premium',minq:q0*0.99}];
 S.orders[0].prog=100;S.orders[0].qs=100*q0*0.8;const cl0=S.compl.length;const o=S.orders[0];const pay=shipPay(o,100);
 t('Charge unter Klasse → Rückerstattung auf Chargenschnitt',pay<1e6&&S.compl.length>cl0&&S.blog[0].bn===7&&S.blog[0].bad);
 fresh();if(!typeBuilt(TI.presse))S.u.push(mkUnit(TI.presse,defSlot(TI.presse),30,0));dirty();labInit();const qq=quality();const o2={prog:100,ship:0,qs:100*qq*1.2,bn:8,target:100,reward:1e6,cust:'y',cls:'Standard',minq:qq*1.1};const p2=shipPay(o2,100);t('gute Charge zahlt voll trotz schwachem Momentwert',p2===1e6&&!S.blog[0].bad);}
 // 15 Meilensteine
 {fresh();S.aw={};const r0=S.rep;S.stats.collects=1;awardTick();const r1=S.rep;awardTick();t('Meilenstein einmalig, +1 Ruf',S.aw.a_cash&&r1===r0+1&&S.rep===r1);
 S.total=2e9;awardTick();t('Gesamtverdienst-Meilensteine',!!S.aw.a_t6&&!!S.aw.a_t9&&!S.aw.a_t12);t('Meilensteine geben kein Geld',(()=>{const m=S.money;S.total=1e13;awardTick();return S.money===m;})());}
 // 16 Urlaub / Erholung / Sozial
 {fresh();S.shift=0;const a=hireR('operator'),b=hireR('operator'),c3=hireR('operator');
 for(let i=0;i<1000;i++){CLOCK+=1000;vacTick(1);}t('Erholungsbedarf steigt im Dienst',a.rest>=99);
 const m0=a.morale;vacation(a.id);t('Urlaub setzt Abwesenheit',a.absent>0&&a.vac===1);
 vacation(b.id);t('Urlaub je Rolle begrenzt (max. 1/3)',!(b.absent>0));
 for(let i=0;i<200;i++)vacTick(1);t('Urlaub senkt Erholungsbedarf',a.rest<5);
 fresh();const d=hireR('operator');d.rest=100;S.vacAuto=1;const e1=hireR('operator');e1.rest=0;vacTick(1);t('Auto-Planung schickt Erschöpfte in Urlaub',d.absent>0||e1.absent>0);
 fresh();S.money=1e12;const ms=S.med||0;buyMed();buyKant();t('Kantine/Betriebsarzt ausbaubar',S.med===ms+1&&S.cant===1);}
 // 17 Freie Lagerware, Abholzeit, Chargenreklamation
 {fresh();let acc=0;for(let i=0;i<40;i++){tick(1);acc+=FG_HOLD;}
  t('freie Lagerware bucht genau den einbehaltenen Wert',S.fgFree>1&&!S.fgTruck&&Math.abs((S.fgFreeVal||0)-acc)<1e-2&&FG_HOLD<=FG_INC+1e-6);
  const m=S.money,v=S.fgFreeVal,b0=(S.blog||[]).length;fgSellNow();
  t('Lagerverkauf zahlt den gebuchten Wert',Math.abs(S.money-m-v)<1e-2&&S.fgFree===0&&S.blog.length===b0+1&&S.blog[0].free===1);}
 {fresh();const q=lineQ().q;S.orders=[{prog:q,ship:0,target:q,end:CLOCK+1e12,reward:10,cust:'Sicht',cls:'Standard',minq:0,bn:3}];tick(1);
  t('Auftrags-LKW hat eine Abfahrtszeit',!!(S.orders[0]&&S.orders[0].truck&&S.orders[0].truck.t0===CLOCK));}
 {fresh();S.fgFree=fgFreeMax()*0.95;S.fgFreeVal=10;S.fgB={bn:2,qty:S.fgFree,qs:S.fgFree,why:''};tick(1);
  t('volle freie Ware bucht einen Abhol-LKW',!!(S.fgTruck&&S.fgTruck.eta>CLOCK&&S.fgTruck.t0));}
 {fresh();if(!typeBuilt(TI.presse))S.u.push(mkUnit(TI.presse,defSlot(TI.presse),30,0));dirty();labInit();
  S.fgFree=20;S.fgFreeVal=5000;S.fgB={bn:9,qty:20,qs:20*0.5,why:'Latex'};const c0=S.compl.length,m=S.money;fgSellNow();
  t('schlechte freie Charge wird reklamiert und gekürzt',S.compl.length===c0+1&&S.blog[0].bad&&S.blog[0].bn===9&&S.blog[0].free===1&&S.money-m<5000&&S.money-m>1500);
  S.fgFree=10;S.fgFreeVal=1000;S.fgB={bn:11,qty:10,qs:10*1.1,why:''};const m2=S.money;fgSellNow();
  t('gute freie Charge zahlt voll',Math.abs(S.money-m2-1000)<1e-2&&!S.blog[0].bad&&S.blog[0].bn===11);}
 {fresh();const raw=exportSave();const wrap=JSON.parse(raw);wrap.state.sv=6;delete wrap.state.fgFree;delete wrap.state.fgFreeVal;const p=parseSave(JSON.stringify(wrap));
  t('Spielstand v6 migriert auf Format 7',!!(p.s&&p.s.sv===7));}
 // 18 Vertrieb: Verkäufer verkürzen die Abholung, erhöhen den Lagererlös nicht
 {fresh();const d0=pickupDelay();S.trade.seller=10;const d1=pickupDelay();t('Verkäuferstufe verkürzt die Abholzeit',d1<d0*0.8);
  S.fgFree=10;S.fgFreeVal=4000;S.fgB={bn:3,qty:10,qs:10,why:''};const m=S.money;fgSellNow();t('Verkäufer erhöhen den Lagererlös nicht',Math.abs(S.money-m-4000)<1e-2);
  fresh();S.fgFree=fgFreeMax()*0.55;S.fgFreeVal=2;S.fgB={bn:4,qty:S.fgFree,qs:S.fgFree,why:''};S.trade.auto=0;tick(1);const booked=!S.fgTruck;S.trade.auto=1;tick(1);t('Auto-Verkauf bucht freie Ware früher',booked&&!!S.fgTruck);}
 {fresh();const svg=schemaCard();t('Schaltbild zeigt die Kette',svg.includes('Anlagen-Schaltbild')&&svg.includes('<svg')&&svg.includes('Hackschnitzel'));}
 // 19 Grundflächen: Energie 1×2, Kollision fällt auf ein Feld zurück
 {fresh();S.u=[0,1,2].map(k=>mkUnit(k,TYPES[k].slot,10,0));sanitizeState();dirty();
  const cs=cellsOf(S.u[2]);t('Energie belegt zwei Felder',cs.length===2&&cs.indexOf(10)>=0&&cs.indexOf(16)>=0&&!slotFree(16));
  t('Annahme bleibt ein Feld',cellsOf(S.u[0]).length===1);
  rotUnit(2);t('Drehen ohne Nachbarwechsel bleibt auf der Fläche',S.u[2].rot===1&&cellsOf(S.u[2]).indexOf(16)>=0);
  S.u.push(mkUnit(3,16,5,0));sanitizeState();t('Belegter Nachbar: Energie nur noch ein Feld',S.u[2].fit===0&&cellsOf(S.u[2]).length===1);}
 console.log(JSON.stringify(R));`;
try{new Function(body)();}catch(e){console.log('ERR',e.stack.split('\n').slice(0,5).join('\n'));}
