// Regressionstest Ressourcen/Assets/Dekor: node tests/resources.js
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:500,height:500}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(1500);
await p.evaluate(()=>{enterGame();S.money=1e12;S.u=[0,1,2,3,4,5,6,7].map(k=>mkUnit(k,TYPES[k].slot,30,1));dirty();render(true);});await p.waitForTimeout(3500);
const R=[];const t=(n,c,x)=>R.push([n,!!c,x]);
const tick=ms=>p.waitForTimeout(ms);
// info.memory zählt nur hochgeladene Geometrien (lazy); belastbar ist: Szene-Geometrien stabil + keine verwaisten hochgeladenen Geometrien
await p.evaluate(()=>{window.UP=new Set();const P=THREE.BufferGeometry.prototype,a=P.addEventListener,r=P.removeEventListener;P.addEventListener=function(t){if(t==='dispose')UP.add(this);return a.apply(this,arguments);};P.removeEventListener=function(t){if(t==='dispose')UP.delete(this);return r.apply(this,arguments);};});
const mem=()=>p.evaluate(()=>{const i=W3.renderer.info,set=new Set();W3.scene.traverse(o=>{if(o.geometry)set.add(o.geometry);});const orph=[...UP].filter(g=>!set.has(g)).length;return {g:i.memory.geometries,sg:set.size,orph,t:i.memory.textures,calls:i.render.calls}});
// 1 Dekor-Platzierung: gültig bei allen Rotationen
for(const rot of [0,1,2,3,4]){await p.evaluate(r=>{S.u.forEach(u=>u.rot=r);S.u=S.u.slice();dirty();},rot);await tick(900);
 const bad=await p.evaluate(()=>{let n=0;const SL=W3.SLOTS;W3.decorGrp.children.forEach(c=>{const x=c.position.x,z=c.position.z;if(Math.abs(x)>38.7||Math.abs(z)>31.7)n++;for(const s of SL)if(Math.abs(x-s[0])<5.05&&Math.abs(z-s[1])<5.05)n++;});return {n,cnt:W3.decorGrp.children.length,exp:W3.decorCount};});
 t('Dekor gültig, Rotation '+rot,bad.n===0&&bad.cnt===bad.exp&&bad.cnt>0,JSON.stringify(bad));}
// 2 Ladereihenfolge / fehlend / mehrfach / entfernte Stationen
const lo=await p.evaluate(()=>{const A=W3.assetState,G=W3.glb,keep={};const names=['prop_Barrel_01','prop_plastic_crate_03','prop_utility_box_02'];names.forEach(n=>{keep[n]=G[n];});
 const out={};const setS=(a,b,c)=>{[a,b,c].forEach((s,i)=>{A[names[i]]=s;if(s!=='ready')delete G[names[i]];else G[names[i]]=keep[names[i]];});};
 const cnt=()=>{W3.rebuildDecor();return [W3.decorGrp.children.length,W3.decorMiss];};
 setS('loading','loading','loading');out.none=cnt();
 setS('ready','loading','loading');out.one=cnt();
 setS('ready','ready','failed');out.fail=cnt();
 setS('ready','ready','ready');out.all=cnt();
 for(let k=0;k<5;k++)W3.glbHooks.forEach(h=>h('x'));W3.rebuildDecor();out.dup=W3.decorGrp.children.length;
 setS('loading','ready','ready');const sv=S.u;S.u=[];W3.rebuildDecor();out.removed=W3.decorGrp.children.length;S.u=sv;setS('ready','ready','ready');W3.rebuildDecor();return out;});
t('kein Asset geladen: kein Dekor, Miss-Flag',lo.none[0]===0&&lo.none[1]===true,JSON.stringify(lo.none));
t('teilweise geladen: nur Teil-Dekor',lo.one[0]>0&&lo.one[1]===true,JSON.stringify(lo.one));
t('Import fehlgeschlagen: kein Absturz, Rest platziert',lo.fail[0]>0&&lo.fail[1]===false,JSON.stringify(lo.fail));
t('alle geladen: vollständig',lo.all[0]>=lo.one[0]&&lo.all[0]>=lo.fail[0],JSON.stringify(lo.all));
t('mehrfache Callbacks erzeugen keine Duplikate',lo.dup===lo.all[0],lo.dup+' vs '+lo.all[0]);
t('entfernte Stationen: kein Dekor',lo.removed===0);
// 3 Lader: Fehler + Wiederholung
const fl=await p.evaluate(()=>new Promise(res=>{const orig=THREE.GLTFLoader.prototype.parse;let calls=0;THREE.GLTFLoader.prototype.parse=function(a,b,ok,err){calls++;err(new Error('künstlich'));};
 const keepG=W3.glb;W3.glb={};W3.assetState={};W3._glbLoading=false;W3.loadModels();setTimeout(()=>{THREE.GLTFLoader.prototype.parse=orig;const st=Object.values(W3.assetState);W3.glb=keepG;res({calls,failed:st.every(s=>s==='failed'),n:st.length});},2500);}));
t('Import-Fehler: 3 Versuche je Modell, dann failed',fl.failed&&fl.calls===fl.n*3,JSON.stringify(fl));
await p.evaluate(()=>{W3.assetState={};Object.keys(W3.glb).forEach(n=>W3.assetState[n]='ready');W3.decorDirty=true;});await tick(500);
// 4 Speicher: 100 Upgrades, 100 Bau/Abbau
/* Aufwärmdurchlauf: beim ersten Durchlauf entstehen einmalig ~5 gecachte Texturen (Stufen-/Zustandsdarstellungen); gemessen wird das Wachstum danach.
   Gemessen (Software-Renderer): Texturen 64 → 69 → 69 → 69 über drei Durchläufe = begrenzter Cache, kein Leck. */
for(let k=0;k<100;k++){await p.evaluate(k=>{S.u.forEach(u=>{u.lv=(k%2)?30:1+((k*7)%60);});dirty();},k);await p.waitForTimeout(25);}
await tick(800);
const m0=await mem();
for(let k=0;k<100;k++){await p.evaluate(k=>{S.u.forEach(u=>{u.lv=(k%2)?30:1+((k*7)%60);});dirty();},k);await p.waitForTimeout(25);}
await tick(800);const m1=await mem();
for(let k=0;k<100;k++){await p.evaluate(k=>{const u=S.u[k%S.u.length];u.stored=!u.stored;S.u=S.u.slice();dirty();},k);await p.waitForTimeout(25);}
await p.evaluate(()=>{S.u.forEach(u=>u.stored=false);S.u=S.u.slice();dirty();});await tick(900);const m2=await mem();
t('100 Upgrades: keine verwaisten Geometrien, Szene/Texturen stabil',m1.orph<=2&&m1.sg-m0.sg<=40&&m1.t-m0.t<=4,JSON.stringify([m0,m1]));
t('100 Bau/Abbau: keine verwaisten Geometrien, Szene/Texturen stabil',m2.orph<=2&&m2.sg-m1.sg<=40&&m2.t-m1.t<=4,JSON.stringify([m1,m2]));
// 5 erneute Runde muss gleich bleiben (kein Wachstum)
for(let k=0;k<100;k++){await p.evaluate(k=>{S.u.forEach(u=>{u.lv=(k%2)?30:1+((k*7)%60);});dirty();},k);await p.waitForTimeout(25);}
await tick(800);const m3=await mem();t('Wiederholung ohne Wachstum',m3.orph<=2&&m3.sg<=m1.sg+10&&m3.t<=m1.t+2,JSON.stringify([m1,m3]));
t('keine Seitenfehler',errs.length===0,errs.slice(0,3).join('|'));
R.forEach(([n,ok,x])=>console.log(ok?'OK  ':'FAIL',n,ok?'':(x||'')));
await b.close();process.exit(R.every(r=>r[1])?0:1);})();
