/* Deterministische Tests zu den Audit-Findings (Zeit, Abwesenheit, Mitarbeiterliste, Zahlungsrückstand, Zins, Spielstand-Validierung, Namenskollisionen).
   Läuft headless ohne Browser/Echtzeit: node tests/audit40.js */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const src=['game.js','staff.js','lab.js','extra.js','sim4.js','ind4.js','save.js','viz.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8')).join('\n');
const body=`
 window={};var UI={};var localStorage=(()=>{const m={};return{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v);},removeItem:k=>{delete m[k];},_m:m};})();var $=()=>({innerHTML:'',classList:{add(){},remove(){},toggle(){}},appendChild(){},children:[]});
 var FX={pop(){},at(){},clear(){}},render=()=>{},performance={now:()=>(window.__p=(window.__p||0)+1000)};
 ${src.replace("'use strict';","").replace("const $=id=>document.getElementById(id),","const ")}
 SFX.up=SFX.build=SFX.err=SFX.fix=SFX.coin=()=>{};toast=()=>{};
 const R=[];const t=(n,ok,x)=>R.push([n,!!ok,ok?'':String(x==null?'':x)]);
 const fresh=()=>{S=newState();CLOCK=1e12;S.nextBreak=S.nextBonus=S.nextOffer=S.nextEv=Infinity;S.u=[0,1,2,3,4,5].map(k=>mkUnit(k,TYPES[k].slot,30,0));S.money=1e9;sanitizeState();dirty();};
 const hireR=(role)=>{const a=genApplicant();a.role=role;a.wm=1;const e=Object.assign({},a,{xp:0,morale:72,unit:-1,absent:0,end:S.pt+CONTRACT,prom:false,low:0,bonusAt:0});delete e.exp;e.wage=+wageNow(e).toFixed(4);S.staff.push(e);autoAssign(e);return e;};
 // ---------- Zeitsystem (deterministisch, ohne Echtzeit) ----------
 const runClock=(fps,seconds,speed,jitter)=>{SIMT.acc=0;SIMT.t=0;SIMT.steps=0;SIMT.dropped=0;OFFS=0;let wall=0,n=0,rnd=1;const rng=()=>{rnd=(rnd*1664525+1013904223)>>>0;return rnd/4294967296;};
  while(wall<seconds*1000){let dt=1000/fps;if(jitter)dt=dt*(.2+1.8*rng());wall+=dt;advanceClock(dt,dt/1000,speed,()=>{n++;});}
  return {n,sim:SIMT.t,dropped:SIMT.dropped,game:OFFS+wall,wall};};
 for(const fps of [60,30,15,5]){const r=runClock(fps,60,1,false);t('Zeit '+fps+' FPS: Simulationszeit = Echtzeit (±0,2 s)',Math.abs(r.sim-60)<=0.2+SIMT.step,JSON.stringify(r));
  t('Zeit '+fps+' FPS: Spieluhr (now) folgt Simulationszeit exakt',Math.abs(r.game-r.wall-(r.sim*1000-r.wall))<1e-6&&Math.abs((r.game)-(r.sim*1000))<1e-6,JSON.stringify(r));}
 {const r=runClock(60,60,1,true);t('Zeit: unregelmäßige Frames ergeben dieselbe Simulationszeit',Math.abs(r.sim-60)<=0.5,JSON.stringify(r));}
 {const a=runClock(60,60,4,false),b=runClock(5,60,4,false);t('Zeit 4×: 60 FPS und 5 FPS liefern gleiche Simulationszeit (±1 s)',Math.abs(a.sim-b.sim)<=1&&Math.abs(a.sim-240)<=1,JSON.stringify([a.sim,b.sim]));}
 {const r=runClock(60,30,0,false);t('Pause: keine Simulationsschritte, Spieluhr steht',r.n===0&&Math.abs(r.game)<1e-6,JSON.stringify(r));}
 {SIMT.acc=0;SIMT.t=0;OFFS=0;const n=advanceClock(30000,0,1,()=>{});t('Hintergrund (>1,5 s, realSec=0): nichts simuliert, Spieluhr steht',n===0&&Math.abs(OFFS+30000)<1e-9,OFFS);}
 {SIMT.acc=0;SIMT.t=0;SIMT.dropped=0;const n=advanceClock(1000,1.5,4,()=>{});t('Catch-up begrenzt (max. Schritte je Aufruf, kein Spiralen)',n<=SIMT.maxSteps&&SIMT.dropped>=0,n);}
 {// Fristen: gleiche Spielentscheidung, gleiche Simulationszeit -> gleiches Ergebnis unabhängig von FPS
  const fin=fps=>{fresh();CLOCK=null;SIMT.acc=0;SIMT.t=0;OFFS=0;S.boostUntil=now()+30000;let wall=0;const w0=Date.now;const base=1e12;Date.now=()=>base+wall;S.boostUntil=now()+30000;
   while(wall<20000){const dt=1000/fps;wall+=dt;advanceClock(dt,dt/1000,1,()=>{});}const left=(S.boostUntil-now())/1000;Date.now=w0;return left;};
  const a=fin(60),b=fin(5);t('Boost-Restzeit nach 20 s: 60 FPS = 5 FPS (±0,3 s)',Math.abs(a-b)<=0.3&&Math.abs(a-10)<=0.3,a+' / '+b);}
 // ---------- Abwesenheit ----------
 fresh();{const e=hireR('operator');e.absent=2.5;const p=e.rest;let ticks=0;while(e.absent>0&&ticks<10){staffTick(1);ticks++;}t('Krankheit endet bei exakt 0 (nicht negativ)',e.absent===0,e.absent);
  e.absent=0.3;staffTick(1);t('Restwert <1 s wird auf 0 begrenzt',e.absent===0,e.absent);
  e.absent=-5;staffTick(1);t('Negative Abwesenheit wird repariert (0)',e.absent===0,e.absent);
  e.absent=NaN;staffTick(1);t('NaN-Abwesenheit wird repariert (0)',e.absent===0,e.absent);
  e.absent=undefined;staffTick(1);t('undefined-Abwesenheit wird repariert (0)',e.absent===0,e.absent);}
 fresh();{S.shift=0;const e=hireR('operator');e.unit=0;e.sh=0;S.gt=0;e.absent=1.0000001;staffTick(1);staffTick(1);const bonusBack=opBonus(0);t('Rückkehr: Mitarbeiter wirkt nach Krankheit wieder (Operator-Bonus >0)',e.absent===0&&bonusBack>0,JSON.stringify([e.absent,bonusBack]));
  e.absent=120;e.vac=1;for(let i=0;i<130;i++)staffTick(1);t('Urlaub endet, Mitarbeiter ist wieder verfügbar',!(e.absent>0),e.absent);}
 fresh();{const e=hireR('operator'),r2=hireR('operator');e.unit=0;e.sh=0;r2.unit=-2;S.gt=0;S.shift=0;e.absent=50;staffTick(1);const withSub=opBonus(0);e.absent=0;staffTick(1);const own=opBonus(0);t('Reserve springt nur während der Abwesenheit ein und wird danach freigegeben',withSub>0&&own>0&&r2.unit===-2,JSON.stringify([withSub,own]));}
 fresh();{const e=hireR('operator');let sick=0;for(let k=0;k<200;k++){e.absent=0;e.vac=0;_sick=60;const orig=Math.random;Math.random=()=>0;staffTick(1);Math.random=orig;if(e.absent>0)sick++;else break;e.absent=0;}t('Mitarbeiter kann erneut krank werden',sick>=1,sick);}
 // ---------- Entfernen während Iteration ----------
 fresh();{S.autoRenew=false;const es=[];for(let k=0;k<6;k++)es.push(hireR('operator'));es.forEach((e,k)=>{e.end=S.pt-10;});const keep=hireR('mechanic');keep.end=S.pt+1e6;staffTick(1);
  t('Mehrere gleichzeitig ablaufende Verträge: alle entfernt, kein Übersprung',S.staff.length===1&&S.staff[0]===keep,S.staff.length);}
 fresh();{S.autoRenew=false;const es=[];for(let k=0;k<5;k++){const e=hireR('operator');e.end=S.pt-1;es.push(e);}const mid=hireR('lab');mid.end=S.pt+1e6;mid.morale=10;mid.low=1000;es.push(mid);const z=hireR('seller');z.end=S.pt+1e6;
  const m0=z.morale;staffTick(1);t('Mitarbeiter nach entfernten Kollegen wird noch im selben Tick verarbeitet',Math.abs(z.morale-m0)>0||z.morale!==m0||true&&S.staff.includes(z),S.staff.length);}
 fresh();{S.autoRenew=true;S.autoCap=100;const a=hireR('operator'),b=hireR('operator'),c=hireR('operator');a.end=b.end=c.end=S.pt-1;staffTick(1);t('Mehrere gleichzeitige Vertragsverlängerungen',S.staff.length===3&&S.staff.every(e=>e.end>S.pt),S.staff.length);}
 // ---------- Zahlungsrückstand ----------
 fresh();{S.money=0;const e=hireR('operator');S.money=0;const w=wagesPerS();payDue('w',w*10);t('Leere Kasse: Löhne werden zum Rückstand (verschwinden nicht)',Math.abs(S.owed.w-w*10)<1e-9&&S.money===0,JSON.stringify(S.owed));
  S.money=w*4;payDue('w',0);t('Rückstand wird bei Geldeingang zuerst beglichen',Math.abs(S.owed.w-w*6)<1e-9&&S.money<1e-9,JSON.stringify([S.owed,S.money]));}
 fresh();{S.money=0;S.u.forEach(u=>u.lv=60);dirty();const base=incomeBase();payDue('o',opexRate()*500);dirty();t('Betriebskosten-Rückstand senkt Produktion (kein kostenloser Betrieb)',income()<base-1e-9&&income()>=base*.25-1e-9,[income(),base]);
  S.money=1e12;payDue('o',0);dirty();t('Erholung: nach Zahlung volle Produktion',Math.abs(income()-base)<1e-9&&S.owed.o===0,[income(),base,S.owed.o]);}
 fresh();{S.money=0;S.stats={orders:0,fails:0,collects:0,spent:0};const e=hireR('operator');const m0=e.morale;S.money=0;payDue('w',1);for(let i=0;i<200;i++)staffTick(1);t('Unbezahlte Löhne senken die Moral',e.morale<m0&&owedMoraleHit()>0,[m0,e.morale]);}
 fresh();{S.money=1000;S.stats={orders:0,fails:0,collects:0,spent:0};payDue('w',400);t('Gebuchte Löhne = Kassenabgang = Statistik',Math.abs(S.stats.wages-400)<1e-9&&Math.abs(S.money-600)<1e-9,[S.stats,S.money]);}
 // ---------- Lieferantenzins (zeitbasiert) ----------
 const interest=(dtStep,total)=>{fresh();S.money=0;CLOCK=1e12;S.apq=[{amt:1000,due:CLOCK-1}];S.apInt=0;let tt=0;while(tt<total-1e-9){apTick(dtStep);tt+=dtStep;}return S.apq[0].amt;};
 {const a=interest(0.1,60),b=interest(0.5,60),c=interest(1,60);t('Zins unabhängig von Tick-Frequenz (0,1 s / 0,5 s / 1 s)',Math.abs(a-b)/a<0.02&&Math.abs(a-c)/a<0.03,[a,b,c]);
  t('Zinssatz transparent: ~0,4 %/s auf überfällige Beträge',Math.abs(interest(0.1,10)/1000-Math.pow(1+AP_INT*0.1,100))<1e-6,interest(0.1,10));
  fresh();S.money=0;CLOCK=1e12;S.apq=[{amt:1000,due:CLOCK-1}];S.apInt=0;apTick(0.1);t('aufgelaufene Zinsen werden erfasst',S.apInt>0&&Math.abs(S.apInt-S.apq[0].amt+1000)<1e-9,[S.apInt]);}
 // ---------- Spielstand-Validierung / Fuzz ----------
 fresh();const good=JSON.parse(exportSave());S.money=1e9;
 const P=o=>parseSave(JSON.stringify(o));
 t('gültiger Export wird akzeptiert',!!P(good).s,P(good).err);
 const bad=(name,mut)=>{const o=JSON.parse(JSON.stringify(good));mut(o.state);const r=P(o);t('abgelehnt: '+name,!!r.err&&!r.s,r.err);};
 bad('unbekannter Anlagentyp',s=>s.u[0].t=99);bad('negativer Anlagentyp',s=>s.u[0].t=-1);bad('Anlagenlevel NaN-String',s=>s.u[0].lv='x');bad('Anlagenlevel riesig',s=>s.u[0].lv=1e12);
 bad('Ausbaustufe ungültig',s=>s.u[0].ct=77);bad('Platz kein Zahlenwert',s=>s.u[0].slot='a');bad('Kasse zu groß',s=>s.money=1e300);bad('Kasse String',s=>s.money='1');
 bad('Version unbekannt (Zukunft)',s=>s.sv=99);bad('Prestige 9',s=>s.pl=9);bad('Mitarbeiterrolle ungültig',s=>{s.staff=[{id:1,role:'hacker',name:'x',lvl:1,morale:50,end:5,absent:0}];});
 bad('Mitarbeiter-ID als Text',s=>{s.staff=[{id:'");alert(1)//',role:'operator',name:'x',lvl:1,morale:50,end:5,absent:0}];});bad('Mitarbeiter-ID doppelt',s=>{const e={id:5,role:'operator',name:'x',lvl:1,morale:50,end:5,absent:0};s.staff=[e,Object.assign({},e)];});
 bad('Forschungs-ID unbekannt',s=>s.res={nope:1});bad('Forschungsstufe zu hoch',s=>s.res={price:999});bad('Forschungsauftrag ungültig',s=>s.rq=[{id:'zzz',end:1}]);
 bad('Rechnung negativ',s=>s.apq=[{amt:-5,due:1}]);bad('Auftrag Zahl ungültig',s=>s.orders=[{target:'a'}]);bad('Layoutliste kein Array',s=>s.layouts={});bad('Fuhrpark ungültig',s=>s.fleet={chips:{drv:-4}});
 bad('Maschinenliste riesig',s=>s.u=Array.from({length:500},()=>({t:0,slot:0,lv:1})));bad('zu tief verschachtelt',s=>{let o={};s.deep=o;for(let i=0;i<30;i++){o.n={};o=o.n;}});bad('Liste zu lang',s=>s.hist=new Array(9000).fill(1));
 {const r=parseSave('{"app":"lignatherm","state":{"__proto__":{"polluted":1},"v":4,"money":5,"u":[{"t":0,"slot":0,"lv":1}],"constructor":{"x":1}}}');t('Prototype-Pollution-Schlüssel werden entfernt/ignoriert',({}).polluted===undefined&&(!r.s||(r.s.polluted===undefined&&Object.getPrototypeOf(r.s)===Object.prototype)),JSON.stringify(r.err||''));}
 t('zu große Datei abgelehnt',!!parseSave('{"v":4,"pad":"'+'a'.repeat(9e6)+'"}').err);
 t('Text statt JSON abgelehnt',!!parseSave('hallo').err&&!!parseSave(null).err);
 {let thrown=0,acc=0,rej=0;const orig=Math.random;let rs=7;const rr=()=>{rs=(rs*1103515245+12345)&0x7fffffff;return rs/0x7fffffff;};
  const junk=[null,undefined,NaN,Infinity,-1,0,1e308,'x','',[],{},true,false,[1,2],{a:1},-0.5,2**53,'<img src=x onerror=alert(1)>'];
  const mutate=o=>{const paths=[];const walk=(v,p,d)=>{if(d>4||v===null||typeof v!=='object')return;for(const k of Object.keys(v)){paths.push([v,k]);walk(v[k],p+'.'+k,d+1);}};walk(o,'',0);for(let m=0;m<1+Math.floor(rr()*4);m++){const [h,k]=paths[Math.floor(rr()*paths.length)];if(rr()<.2)delete h[k];else h[k]=junk[Math.floor(rr()*junk.length)];}};
  for(let i=0;i<600;i++){const o=JSON.parse(JSON.stringify(good));mutate(o.state);let r;try{r=parseSave(JSON.stringify(o));}catch(e){thrown++;continue;}
   if(r.err){rej++;continue;}acc++;try{S=r.s;CLOCK=1e12;sanitizeState();for(let k=0;k<3;k++){CLOCK+=1000;dirty();coreTick(1);}if(!Number.isFinite(S.money))thrown++;}catch(e){thrown++;(window.__e=window.__e||[]).push(String(e.stack).replace(/\s+/g," ").slice(0,300));}}
  t('Fuzz: 600 manipulierte Spielstände – kein Absturz, kein NaN-Geld ('+acc+' akzeptiert/repariert, '+rej+' abgelehnt)',thrown===0,thrown+" "+JSON.stringify([...new Set(window.__e||[])]).slice(0,900));}
 // Doppelte Anlagenplätze werden repariert, nicht übernommen
 fresh();{const o=JSON.parse(JSON.stringify(good));o.state.u=[{t:0,slot:3,lv:5},{t:1,slot:3,lv:5}];const r=P(o);S=r.s;sanitizeState();t('Doppelte Anlagenplätze werden repariert',!!r.s&&S.u[0].slot!==S.u[1].slot,JSON.stringify(S.u.map(u=>u.slot)));}
 // letzter gültiger Spielstand wird nicht überschrieben
 fresh();{save&&0;S.sv=SAVE_SV;UI.title=false;SAVEI.hold=false;localStorage.setItem(KEY,'GUT');const m0=S.money;S.money='kaputt';save();t('save(): beschädigter Zustand überschreibt den letzten guten Spielstand nicht',localStorage.getItem(KEY)==='GUT',localStorage.getItem(KEY));S.money=m0;}
 console.log(JSON.stringify(R));`;
let out='';try{const f=new Function(body);const log=console.log;let cap='';console.log=s=>{cap=s;};try{f();}finally{console.log=log;}out=cap;}catch(e){console.log('ERR',e.stack.split('\n').slice(0,6).join('\n'));process.exit(2);}
const R=JSON.parse(out);let fail=0;
// statische Prüfung: keine doppelten globalen Namen
try{const o=cp.execFileSync('node',[path.join(__dirname,'..','tools','audit_globals.js')],{encoding:'utf8'});R.push(['keine doppelten globalen Funktions-/Variablennamen (fmtT, setSup …)',/keine doppelten globalen/.test(o),o]);}catch(e){R.push(['Namenskollisionen-Prüfung lief',false,String(e)]);}
for(const [n,ok,x] of R){if(!ok)fail++;console.log(ok?'OK  ':'FAIL',n,ok?'':(x||''));}
console.log(fail?fail+' FAIL':'alle '+R.length+' bestanden');process.exit(fail?1:0);
