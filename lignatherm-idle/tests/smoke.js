// Smoke-Test: node tests/smoke.js  (benötigt: npm i playwright)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(2500);
const ok=[];const t=(n,c)=>{ok.push([n,!!c]);};
await p.evaluate(()=>{G.S.money=1e6;});
await p.evaluate(()=>{build(1);});t('bauen',await p.evaluate(()=>G.S.lv[1]>0));
await p.evaluate(()=>{buy(0,10);});t('verbessern',await p.evaluate(()=>G.S.lv[0]===11));
await p.evaluate(()=>{hire(0);});t('mitarbeiter',await p.evaluate(()=>G.S.wk[0]===1));
await p.evaluate(()=>{G.selectStation(0);});await p.waitForTimeout(600);t('sheet',await p.evaluate(()=>G.UI.sheet==='st'));
t('pick',await p.evaluate(()=>{const s=G.W3.screen(G.W3.POS[0][0],4,G.W3.POS[0][1]);return G.W3.pick(s.x,s.y)===0;}));
await p.evaluate(()=>{G.S.run=5e12;doPrestige();});t('prestige',await p.evaluate(()=>G.S.aktien>=2&&G.S.lv[1]===0));
t('keine fehler',errs.length===0);
ok.forEach(([n,v])=>console.log((v?'OK   ':'FAIL ')+n));if(errs.length)console.log(errs);
await b.close();process.exit(ok.every(x=>x[1])?0:1);})();
