// Tests der Industrial-Simulation-4.0-Bausteine: node tests/sim4.js
const fs=require('fs'),path=require('path');
const SIM4=new Function(fs.readFileSync(path.join(__dirname,'..','src','sim4.js'),'utf8')+';return SIM4;')();
const R=[];const t=(n,c,x)=>R.push([n,!!c,x]);const A=SIM4;
// Zustände: alle erlaubten und alle verbotenen Übergänge
let ok=true,bad=[];const all=Object.values(A.MS);
for(const f of all)for(const to of all){const m={state:f};const exp=(A.NEXT[f]||[]).includes(to);const got=A.transition(m,to,{time:5});if(got!==exp||(got&&m.state!==to)||(!got&&m.state!==f)){ok=false;bad.push(f+'>'+to);}}
t('Zustandsmaschine: alle 100 Übergänge entsprechen der Tabelle',ok,bad.join());
t('ungültig: off→running, running→off, fault→running',!A.canGo('off','running')&&!A.canGo('running','off')&&!A.canGo('fault','running'));
{const m={state:'ready'};t('Kontextprüfung kann Übergang verhindern',!A.transition(m,'heating',{canTransition:()=>false})&&m.state==='ready');
 t('Zeitstempel wird gesetzt',A.transition(m,'heating',{time:42})&&m.stateChangedAt===42);
 t('Anfahrbedingungen: fehlende Energie/Personal werden genannt',A.startPrereq({energyNeed:5,needsOperator:true,wear:.1},{energy:1,steam:0,operator:false}).join()==='Energie,Personal');}
// OEE
{const o=A.oee({plannedTime:100,runningTime:80,totalOutput:160,goodOutput:152,idealOutputRate:2.5});t('OEE: 0,8·0,8·0,95',Math.abs(o.availability-.8)<1e-9&&Math.abs(o.performance-.8)<1e-9&&Math.abs(o.quality-.95)<1e-9&&Math.abs(o.oee-.608)<1e-9,JSON.stringify(o));
 t('OEE: zu wenig Daten → insufficientData, kein NaN',A.oee({plannedTime:0}).insufficientData&&A.oee(null).oee===0);
 t('OEE: Werte >1 werden begrenzt',A.oee({plannedTime:10,runningTime:20,totalOutput:100,goodOutput:200,idealOutputRate:1}).oee<=1);
 const ms=[{runningTime:90,totalOutput:900,goodOutput:880,idealOutputRate:10},{runningTime:90,totalOutput:450,goodOutput:440,idealOutputRate:5.5}];
 const L=A.lineOee(ms,100),avg=(A.oee({plannedTime:100,...ms[0]}).oee+A.oee({plannedTime:100,...ms[1]}).oee)/2;
 t('Linien-OEE aus Linienproduktion (Engpass), nicht Mittelwert',L.oee>0&&L.oee<=1&&Math.abs(L.oee-avg)>1e-6,[L.oee,avg].join('/'));}
// Störung
{const m={wear:0,load:1,maintenanceQuality:1,baseFaultRate:.001};const p0=A.faultProb(m,10);
 t('Störrate: steigt mit Verschleiß, Überlast, schlechter Wartung',A.faultProb({...m,wear:1},10)>p0&&A.faultProb({...m,load:1.5},10)>p0&&A.faultProb({...m,maintenanceQuality:0},10)>p0);
 t('Störrate: dt=0 → 0, Wert in [0,1), ungültige Eingaben stabil',A.faultProb(m,0)===0&&A.faultProb({wear:5,load:9,maintenanceQuality:-3,baseFaultRate:1},1e6)<=1&&Number.isFinite(A.faultProb({},NaN)));
 // Zeitschritt-Unabhängigkeit: 1×100 s ≈ 1000×0,1 s (überlebenswahrscheinlichkeit multipliziert)
 let surv=1;for(let i=0;i<1000;i++)surv*=1-A.faultProb(m,.1);t('Hazard unabhängig vom Zeitschritt',Math.abs((1-surv)-A.faultProb(m,100))<1e-9);}
// RNG
{const a=A.rng(123),b=A.rng(123);let same=true;for(let i=0;i<1000;i++)if(a.next()!==b.next())same=false;t('RNG reproduzierbar',same);
 const c=A.rng(7);for(let i=0;i<10;i++)c.next();const st=c.getState(),x=c.next();const d=A.rng(1);d.setState(st);t('RNG-Zustand speicherbar/wiederherstellbar',d.next()===x);
 const z=A.rng(0);let inr=true,sum=0;for(let i=0;i<20000;i++){const v=z.next();if(!(v>=0&&v<1))inr=false;sum+=v;}t('RNG: Seed 0 ok, Werte in [0,1), Mittel≈0,5',inr&&Math.abs(sum/20000-.5)<.02);}
// Spatial Hash
{const h=new A.SpatialHash(10);const o1={},o2={},o3={};h.insert(o1,{minX:0,maxX:5,minZ:0,maxZ:5});h.insert(o2,{minX:8,maxX:25,minZ:0,maxZ:3});h.insert(o3,{minX:100,maxX:105,minZ:100,maxZ:105});
 const q=h.query({minX:4,maxX:9,minZ:1,maxZ:2});t('SpatialHash: Vorauswahl findet Nachbarn, nicht Fernes',q.includes(o1)&&q.includes(o2)&&!q.includes(o3)&&q.length===2);
 h.update(o1,{minX:200,maxX:205,minZ:200,maxZ:205});t('update verschiebt Objekt',!h.query({minX:0,maxX:5,minZ:0,maxZ:5}).includes(o1)&&h.query({minX:201,maxX:202,minZ:201,maxZ:202}).includes(o1));
 h.remove(o2);h.remove(o3);h.remove(o1);t('remove räumt Zellen vollständig auf (kein Leck)',h.cells.size===0&&h.size===0);
 // Gegenprobe vs. Brute Force
 const hh=new A.SpatialHash(7),objs=[],r=A.rng(5);for(let i=0;i<300;i++){const x=r.next()*200,z=r.next()*200,w=r.next()*6,d=r.next()*6;const o={b:{minX:x,maxX:x+w,minZ:z,maxZ:z+d}};objs.push(o);hh.insert(o,o.b);}
 let miss=0;for(let k=0;k<200;k++){const x=r.next()*200,z=r.next()*200,b={minX:x,maxX:x+9,minZ:z,maxZ:z+9};const ex=objs.filter(o=>o.b.minX<=b.maxX&&o.b.maxX>=b.minX&&o.b.minZ<=b.maxZ&&o.b.maxZ>=b.minZ),got=new Set(hh.query(b));for(const o of ex)if(!got.has(o))miss++;}
 t('SpatialHash: findet alle echten Überlappungen (200 Zufallsabfragen)',miss===0,miss);}
// EventBus
{const bus=new A.EventBus();let n=0;const f=()=>n++;const off=bus.on('x',f);bus.on('x',f);t('EventBus: gleicher Listener nur einmal',bus.count('x')===1);bus.emit('x');off();bus.emit('x');t('EventBus: Abmelden wirkt, Map wird bereinigt',n===1&&bus.count('x')===0&&bus.l.size===0);
 let depthHit=0;const b2=new A.EventBus(5);b2.on('a',()=>{depthHit++;b2.emit('a');});b2.emit('a');t('EventBus: Rekursion begrenzt',depthHit===5);
 const b3=new A.EventBus();let c=0;const off2=b3.on('e',()=>{off3();});const off3=b3.on('e',()=>c++);b3.emit('e');t('EventBus: im Emit entfernter Listener läuft nicht mehr',c===0);
 const b4=new A.EventBus();let ran=0;b4.on('e',()=>{throw new Error('x');});b4.on('e',()=>ran++);b4.emit('e');t('EventBus: Fehler eines Listeners stoppt andere nicht',ran===1);}
// Management-KI
{const st={machines:[{id:'a',state:'fault',wear:.9},{id:'b',state:'running',wear:.8},{id:'c',state:'maintenance',wear:.9},{id:'d',state:'running',wear:.1}],resources:[{id:'wood',stock:1,minimumStock:5},{id:'latex',stock:9,minimumStock:5}]};
 const T=A.prioritize(st);t('Aufgaben: Reparatur vor Wartung vor Nachschub, nur nötige',T.map(x=>x.type+':'+x.targetId).join()==='repair:a,maintenance:b,restock:wood');
 const dup=[...T,{type:'repair',targetId:'a',priority:100}];const r1=A.assign(dup,{budget:1000,staff:5});t('keine doppelte Aufgabenzuweisung',r1.assigned.length===3&&r1.skipped.length===1);
 const r2=A.assign(T.map(x=>({...x,cost:400})),{budget:900,staff:5});t('Budget wird nie überschritten, kein Geld erzeugt',r2.budgetLeft>=0&&r2.assigned.length===2&&r2.budgetLeft===100);
 const r3=A.assign(T,{budget:1e6,staff:1});t('Personalgrenze: nur 1 Arbeitsaufgabe, Nachschub braucht keins',r3.assigned.filter(x=>x.type!=='restock').length===1&&r3.assigned.some(x=>x.type==='restock'));
 const r4=A.assign(T,{budget:1e6,staff:9,allow:k=>k.type!=='repair'});t('Berechtigungsprüfung greift',!r4.assigned.some(x=>x.type==='repair'));}
// Adaptive Qualität
{const q=new A.AdaptiveQuality();let now=0,sc;for(let i=0;i<2000;i++){now+=40;sc=q.update(40,now);}t('Adaptiv: dauerhaft 25 FPS senkt Qualität schrittweise bis Minimum',sc===0.65,sc);
 for(let i=0;i<9000;i++){now+=8;sc=q.update(8,now);}t('Adaptiv: viel Reserve hebt wieder bis Maximum',sc===1,sc);
 const q2=new A.AdaptiveQuality();let s2=1,n2=0;for(let i=0;i<2000;i++){n2+=16.7;s2=q2.update(i%200===0?900:16.7,n2);}t('Adaptiv: einzelne Lastspitzen/Pausen verändern nichts',s2===1,s2);
 const q3=new A.AdaptiveQuality();let ch=0,p=1,n3=0;for(let i=0;i<5000;i++){n3+=18;const s=q3.update(i%2?14:20,n3);if(s!==p){ch++;p=s;}}t('Adaptiv: Totband – Mittelwert im Zielbereich bleibt stabil',ch===0,ch);}
let f=0;for(const [n,c,x] of R){if(!c)f++;console.log(c?'OK  ':'FAIL',n,c?'':(x||''));}console.log(f?f+' FAIL':'alle '+R.length+' bestanden');process.exit(f?1:0);
