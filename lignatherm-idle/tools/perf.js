#!/usr/bin/env node
/* Render-Messung (Software-Rendering SwiftShader – NUR relative Vergleiche, keine iPhone-Werte).
   Aufruf: NODE_PATH=$(npm root -g) node tools/perf.js <html> [label] > ergebnis.json
   Hardware-unabhängig: Draw-Calls, Dreiecke, Geometrien, Texturen, Szene-Objekte. Hardware-abhängig (nur Vergleich): ms/Frame. */
const {chromium}=require('playwright');const path=require('path');
(async()=>{const file=path.resolve(process.argv[2]);const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:430,height:900},deviceScaleFactor:1});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+file);await p.waitForTimeout(1500);
const out={file:path.basename(file),scen:{}};
const scen={frueh:n=>3,mittel:n=>8,voll:n=>n};
for(const [sn,cnt] of Object.entries({frueh:3,mittel:8,voll:99})){
 await p.evaluate(c=>{enterGame();S.money=1e15;S.total=1e15;const n=Math.min(c,TYPES.length);S.u=[];for(let k=0;k<n;k++)S.u.push(mkUnit(k,TYPES[k].slot,c>50?40:10,0));S.land=2;dirty();if(window.i4Init)i4Init();render(true);W3.lockQ=true;},cnt);
 await p.waitForTimeout(2500);out.scen[sn]={};
 for(const q of [1,2,3,4]){
  await p.evaluate(q=>{W3.lockQ=true;W3.setQuality(q);},q);await p.waitForTimeout(1200);
  const r=await p.evaluate(()=>new Promise(res=>{const R=W3.renderer,ds=[];let last=performance.now(),k=0;
   const f=t=>{ds.push(t-last);last=t;if(++k<50)requestAnimationFrame(f);else{ds.shift();ds.sort((a,b)=>a-b);const i=R.info;
     let objs=0,vis=0;W3.scene.traverse(o=>{objs++;if(o.visible)vis++;});
     res({median:ds[ds.length>>1],p95:ds[Math.floor(ds.length*.95)],calls:i.render.calls,tris:i.render.triangles,geo:i.memory.geometries,tex:i.memory.textures,objs,vis,pr:R.getPixelRatio(),decor:(W3.decorGrp&&W3.decorGrp.children.length)||0});}};requestAnimationFrame(f);}));
  out.scen[sn]['q'+q]=r;}
}
out.errs=errs;console.log(JSON.stringify(out,null,1));await b.close();})();
