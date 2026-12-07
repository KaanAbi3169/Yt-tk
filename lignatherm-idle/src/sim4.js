/* Industrial Simulation 4.0 – Kernbausteine (rein, ohne Spielzustand; testbar in tests/sim4.js).
   Stand: Bausteine + Tests vorhanden, NOCH NICHT in Produktion/UI verdrahtet (siehe docs/FEATURE_MATRIX). */
const SIM4=(()=>{
 const clamp01=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 /* ---- Maschinenzustände ---- */
 const MS=Object.freeze({OFF:'off',READY:'ready',HEATING:'heating',STARTING:'starting',RUNNING:'running',REDUCED:'reduced',STOPPING:'stopping',FAULT:'fault',MAINTENANCE:'maintenance',OVERHAUL:'overhaul'});
 const NEXT=Object.freeze({off:['ready','maintenance'],ready:['heating','starting','off','fault','maintenance'],heating:['starting','stopping','fault'],starting:['running','stopping','fault'],running:['reduced','stopping','fault'],reduced:['running','stopping','fault'],stopping:['off','fault'],fault:['maintenance','off'],maintenance:['off','ready','overhaul'],overhaul:['off','ready']});
 const canGo=(from,to)=>(NEXT[from]||[]).includes(to);
 function transition(m,to,ctx){if(!m||!canGo(m.state,to))return false;if(ctx&&ctx.canTransition&&!ctx.canTransition(m,to))return false;m.state=to;m.stateChangedAt=ctx&&Number.isFinite(ctx.time)?ctx.time:0;return true;}
 /* Anfahrbedingungen (Spielparameter, vereinfacht): Energie/Dampf, Material, Personal, Zustand */
 function startPrereq(m,env){const r=[];if(env.energy<(m.energyNeed||0))r.push('Energie');if(env.steam<(m.steamNeed||0))r.push('Dampf');if(m.wear>=0.98)r.push('Zustand');if(m.needsOperator&&!env.operator)r.push('Personal');if(m.needsDownstream&&!env.downstreamReady)r.push('Folgeanlage');return r;}
 /* ---- OEE ---- */
 function oee(d){const z={availability:0,performance:0,quality:0,oee:0,insufficientData:true};
  if(!d||!(d.plannedTime>0)||!(d.runningTime>0)||!(d.totalOutput>0)||!(d.idealOutputRate>0))return z;
  const availability=clamp01(d.runningTime/d.plannedTime),performance=clamp01(d.totalOutput/(d.runningTime*d.idealOutputRate)),quality=clamp01(d.goodOutput/d.totalOutput);
  return {availability,performance,quality,oee:availability*performance*quality};}
 /* Linien-OEE aus tatsächlichen Mengen/Zeiten (nicht Mittelwert der Maschinen-OEEs): Engpass bestimmt die Linie */
 function lineOee(ms,plannedTime){if(!ms||!ms.length)return oee(null);const bott=ms.reduce((a,b)=>(b.idealOutputRate*b.runningTime<a.idealOutputRate*a.runningTime?b:a));
  const out=Math.min(...ms.map(m=>m.totalOutput)),good=Math.min(...ms.map(m=>m.goodOutput));
  return oee({plannedTime,runningTime:bott.runningTime,totalOutput:out,goodOutput:Math.min(good,out),idealOutputRate:bott.idealOutputRate});}
 /* ---- Störungswahrscheinlichkeit (Hazard-Rate, zeitabhängig) ---- */
 function faultProb(m,dt){const wear=clamp01(m.wear),over=Math.max(0,(m.load||0)-1),mq=clamp01(m.maintenanceQuality),base=Math.max(0,m.baseFaultRate||0);
  const h=base*(1+wear*2+over*3+(1-mq));return 1-Math.exp(-h*Math.max(0,Number.isFinite(dt)?dt:0));}
 /* ---- Deterministischer RNG (xorshift32), getrennt von Grafik-Zufall ---- */
 function rng(seed){let s=seed>>>0;if(s===0)s=1;return {next(){s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;},getState(){return s>>>0;},setState(v){s=(v>>>0)||1;}};}
 /* ---- Spatial Hash (Vorauswahl; exakte Prüfung macht der Aufrufer) ---- */
 class SpatialHash{constructor(c=10){this.c=c>0?c:10;this.cells=new Map();this.items=new Map();}
  _r(b){const c=this.c;return [Math.floor(b.minX/c),Math.floor(b.maxX/c),Math.floor(b.minZ/c),Math.floor(b.maxZ/c)];}
  insert(o,b){if(this.items.has(o))this.remove(o);const [x0,x1,z0,z1]=this._r(b);for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+':'+z;let s=this.cells.get(k);if(!s)this.cells.set(k,s=new Set());s.add(o);}this.items.set(o,[x0,x1,z0,z1]);}
  remove(o){const r=this.items.get(o);if(!r)return false;for(let x=r[0];x<=r[1];x++)for(let z=r[2];z<=r[3];z++){const k=x+':'+z,s=this.cells.get(k);if(s){s.delete(o);if(!s.size)this.cells.delete(k);}}this.items.delete(o);return true;}
  update(o,b){this.insert(o,b);}
  query(b){const [x0,x1,z0,z1]=this._r(b),res=new Set();for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const s=this.cells.get(x+':'+z);if(s)for(const o of s)res.add(o);}return [...res];}
  clear(){this.cells.clear();this.items.clear();}get size(){return this.items.size;}}
 /* ---- EventBus: keine Doppel-Listener, Rekursionsschutz, Freigabe ---- */
 class EventBus{constructor(maxDepth=8){this.l=new Map();this.depth=0;this.maxDepth=maxDepth;}
  on(ev,cb){let s=this.l.get(ev);if(!s)this.l.set(ev,s=new Set());s.add(cb);return()=>{const q=this.l.get(ev);if(q){q.delete(cb);if(!q.size)this.l.delete(ev);}};}
  emit(ev,p){if(this.depth>=this.maxDepth)return false;const s=this.l.get(ev);if(!s)return true;this.depth++;try{for(const cb of [...s]){if(!s.has(cb))continue;try{cb(p);}catch(e){}}}finally{this.depth--;}return true;}
  count(ev){return (this.l.get(ev)||new Set()).size;}}
 /* ---- Management-Aufgaben: priorisieren, Doppelvergabe und Budget/Personal prüfen ---- */
 function prioritize(st){const t=[];for(const m of st.machines||[]){if(m.state==='fault')t.push({type:'repair',targetId:m.id,priority:100});else if(m.wear>0.75&&m.state!=='maintenance')t.push({type:'maintenance',targetId:m.id,priority:70});}
  for(const r of st.resources||[])if(r.stock<r.minimumStock)t.push({type:'restock',targetId:r.id,priority:60});
  return t.sort((a,b)=>b.priority-a.priority);}
 function assign(tasks,res){const out=[],skipped=[],busy=new Set(),claimed=new Set();let budget=res.budget,staff=res.staff;
  for(const k of tasks){const key=k.type+':'+k.targetId;if(claimed.has(key)||busy.has(k.targetId)&&k.type!=='restock'){skipped.push([k,'doppelt']);continue;}
   const cost=k.cost||0;if(cost>budget){skipped.push([k,'Budget']);continue;}if(k.type!=='restock'&&staff<=0){skipped.push([k,'Personal']);continue;}
   if(res.allow&&!res.allow(k)){skipped.push([k,'Berechtigung']);continue;}
   budget-=cost;if(k.type!=='restock')staff--;claimed.add(key);busy.add(k.targetId);out.push(k);}
  return {assigned:out,skipped,budgetLeft:budget};}
 /* ---- Adaptive Grafikqualität (Hysterese; berührt nie die Simulation) ---- */
 class AdaptiveQuality{constructor(o={}){this.min=o.minScale??.65;this.max=o.maxScale??1;this.fps=o.targetFps??60;this.scale=this.max;this.s=[];this.last=-1e9;this.n=o.window??120;}
  update(ms,now){if(!Number.isFinite(ms)||ms<=0||ms>1000)return this.scale;/* Pausen/Hintergrund-Ausreißer ignorieren */
   this.s.push(ms);if(this.s.length>this.n)this.s.shift();if(this.s.length<this.n||now-this.last<5000)return this.scale;
   const so=[...this.s].sort((x,y)=>x-y),a=so[so.length>>1],tg=1000/this.fps;/* Median statt Mittelwert: einzelne Lastspitzen verfälschen nichts, dauerhaft langsame Geräte schon */
   if(a>tg*1.2)this.scale=Math.max(this.min,+(this.scale-.05).toFixed(2));else if(a<tg*.8)this.scale=Math.min(this.max,+(this.scale+.05).toFixed(2));
   this.last=now;return this.scale;}}
 return {MS,NEXT,canGo,transition,startPrereq,oee,lineOee,faultProb,rng,SpatialHash,EventBus,prioritize,assign,AdaptiveQuality};
})();
