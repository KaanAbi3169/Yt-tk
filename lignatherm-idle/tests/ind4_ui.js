// UI-Test Betriebsleitung/Digital Twin/Welt: node tests/ind4_ui.js [screenshotDir]
const {chromium}=require('playwright');const dir=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:430,height:900},deviceScaleFactor:1});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('DIALOG');d.dismiss();});
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(1500);
const R=[];const t=(n,c,x)=>R.push([n,!!c,x]);
await p.evaluate(()=>{enterGame();S.money=1e15;S.total=1e15;S.run=1e15;S.pl=1;S.u=[0,1,2,3,4,5,6,7].map(k=>mkUnit(k,TYPES[k].slot,40,0));dirty();i4Init();S.i4.al=3;S.i4.dep.it=2;S.i4.stage=5;S.i4.rail.lv=3;S.i4.en.solar=2;S.i4.rail.trains=[{id:1,k:'chips',ph:'in',p:.6,done:0}];W3.i4sync();render(true);});await p.waitForTimeout(2500);
const tabs=['leit','tech','plan','mgmt','markt','hist'];
for(const k of tabs){const r=await p.evaluate(k=>{UI.i4tab=k;UI.i4u=3;openSheet('i4');render(true);const h=document.getElementById('sbody').innerHTML;return {len:h.length,bad:/undefined|NaN|\[object/.test(h.replace(/<[^>]*>/g,' '))};},k);t('Tab '+k+' rendert ohne undefined/NaN',r.len>200&&!r.bad,JSON.stringify(r));
 if(dir){await p.waitForTimeout(300);await p.screenshot({path:dir+'/tab_'+k+'.png'});}}
await p.evaluate(()=>{closeSheet();});await p.waitForTimeout(500);
// Schaltflächen/Handler
const act=await p.evaluate(()=>{const out=[];const c=(n,f)=>{try{out.push([n,!!f()]);}catch(e){out.push([n,false,e.message]);}};
 c('Anfahren/Abfahren',()=>{i4do('stop',3);return true;});c('Slider',()=>{i4do('sp',3,110);return mrt(3).sp===1.1;});c('Modernisierung',()=>{i4do('mod',3,'r_sens');return true;});c('Qualitätsklasse',()=>{i4do('q','premium');return S.i4.plan.q==='premium';});
 c('Energie kaufen',()=>{i4do('en','bat');return S.i4.en.bat>=1;});c('Abteilung',()=>{i4do('dep','buy');return i4Lv('buy')>=1;});c('Versicherung',()=>{i4do('ins','mach');return !!S.i4.ins.mach;});c('Markt',()=>{i4do('mk',1);return S.i4.mk===1;});c('KI',()=>{i4do('aim',2);i4do('airun');return true;});return out;});
for(const a of act)t('Aktion: '+a[0],a[1],a[2]);
// Digital Twin
const tw=await p.evaluate(()=>{i4do('twin');return {on:S.i4.tw.on,disp:document.getElementById('twin').style.display};});await p.waitForTimeout(900);
const mk=await p.evaluate(()=>document.querySelectorAll('#twinmk > div').length);t('Digital Twin sichtbar mit Markern je Anlage',tw.on&&tw.disp==='block'&&mk>=6,JSON.stringify([tw,mk]));
if(dir)await p.screenshot({path:dir+'/twin_prod.png'});
for(const [l] of [['risk'],['steam'],['wear'],['env'],['flow']]){await p.evaluate(l=>i4do('layer',l),l);await p.waitForTimeout(300);if(dir&&l==='risk')await p.screenshot({path:dir+'/twin_risk.png'});}
const ok2=await p.evaluate(()=>{const lay=['prod','heat','el','steam','flow','stock','staff','wear','risk','maint','eco','qual','traf','env'];let bad=0;for(const L of lay){S.i4.tw.layer=L;i4TwinDraw();const h=document.getElementById('twinmk').innerHTML;if(/undefined|NaN/.test(h.replace(/<[^>]*>/g,' ')))bad++;}return bad;});t('14 Analyseebenen ohne undefined/NaN',ok2===0,ok2);
await p.evaluate(()=>i4do('twin'));
// Weltansicht Stufen / Zug
await p.evaluate(()=>{W3.userMoved=true;W3.camSet&&0;});
for(const st of [1,3,5]){await p.evaluate(st=>{S.i4.stage=st;W3.i4sync();W3.redrawNow&&W3.redrawNow();},st);await p.waitForTimeout(400);}
const vis=await p.evaluate(()=>{const g=W3.scene.getObjectByName('i4world');return {groups:g.children.length,vis:g.children.filter(c=>c.visible).length};});t('Welt: Stufengebäude, Gleis, Zug in der Szene',vis.groups>=8&&vis.vis>=5,JSON.stringify(vis));
if(dir){await p.evaluate(()=>{S.i4.stage=5;W3.i4sync();const g=W3.scene.getObjectByName('i4world');W3.cam.position.set(120,70,40);W3.cam.lookAt(70,0,0);W3.i4frame(0);W3.redrawNow();});await p.waitForTimeout(600);await p.screenshot({path:dir+'/world_stage5_rail.png'});}
await p.waitForTimeout(500);t('keine Seitenfehler',errs.length===0,JSON.stringify(errs));
let f=0;for(const [n,c,x] of R){if(!c)f++;console.log(c?'OK  ':'FAIL',n,c?'':(x||''));}console.log(f?f+' FAIL':'alle '+R.length+' bestanden');await b.close();process.exit(f?1:0);})();
