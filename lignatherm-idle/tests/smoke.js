// Smoke-Test: node tests/smoke.js  (benötigt: npm i playwright)
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(2500);
const ok=[];const t=(n,c)=>{ok.push([n,!!c]);};
t('titelbild',await p.evaluate(()=>UI.title&&document.getElementById('title').classList.contains('on')));
await p.click('#t_cont');await p.waitForTimeout(800);t('spiel startet',await p.evaluate(()=>!UI.title));
await p.evaluate(()=>{G.S.money=1e7;});
await p.evaluate(()=>{buildType(1);});t('bauen (Brennstoff)',await p.evaluate(()=>G.S.u.length===2&&G.S.u[1].bt>0));
await p.evaluate(()=>{buy(0,10);});t('verbessern',await p.evaluate(()=>G.S.u[0].lv===11));
t('mitarbeiter einstellen',await p.evaluate(()=>{const S=G.S;S.money=1e9;const a=genApplicant();a.role='operator';S.apps=[a];S.slotsX={};hireApp(a.id);staffTick(2);return S.staff.length===1&&S.staff[0].unit>=0&&opBonus(S.staff[0].unit)>0;}));
t('lohn läuft',await p.evaluate(()=>{const S=G.S;const m=S.money;staffTick(30);return S.money<m;}));
t('mechaniker repariert',await p.evaluate(()=>{const S=G.S;const a=genApplicant();a.role='mechanic';S.apps=[a];hireApp(a.id);S.u[0].br=1;for(let i=0;i<200;i++)staffTick(1);return S.u[0].br===0;}));
t('stellenlimit',await p.evaluate(()=>{const S=G.S;let n=0;for(let i=0;i<8;i++){const a=genApplicant();a.role='technologist';S.apps=[a];const b=S.staff.length;hireApp(a.id);if(S.staff.length>b)n++;}return S.staff.filter(e=>e.role==='technologist').length<=slotsFor('technologist')+reserveSlots();}));
await p.evaluate(()=>{G.selectStation(0);});await p.waitForTimeout(600);t('sheet',await p.evaluate(()=>G.UI.sheet==='st'));
t('pick',await p.evaluate(()=>{const u=G.W3.posOf(0),s=G.W3.screen(u[0],4,u[1]);const r=G.W3.pick(s.x,s.y);return r&&r.unit===0;}));
// Kasse: füllt sich nur im Spiel, Auszahlung bei vollem Kreis
await p.evaluate(()=>{G.S.pot=0;G.S.money=0;});await p.waitForTimeout(300);t('kasse füllt sich',await p.evaluate(()=>G.S.pot>0&&G.S.money===0));
await p.evaluate(()=>{G.S.pot=potCap();});await p.evaluate(()=>collect());t('kasse auszahlen',await p.evaluate(()=>G.S.stats.collects===1&&G.S.money>0&&G.S.pot<potCap()*0.2));
// Kein Offline-Verdienst
const m0=await p.evaluate(()=>{G.S.pot=0;const m=G.S.money;G.S.saved=Date.now()-36e5;return m;});
t('kein offline-geld',await p.evaluate(m=>G.S.money<=m+1e-6,m0));
// Zusatzmaschine platzieren
await p.evaluate(()=>{G.S.money=1e12;G.S.u.forEach(u=>u.bt=0);});
t('zusatzmaschine',await p.evaluate(()=>{const s=freeSlots()[0];const n=S.u.length;buildExtra(0,s);return S.u.length===n+1;}));
t('verkauf ohne duplikat',await p.evaluate(()=>{const S=G.S;S.sil.chips=siloCap('chips')*.9;const b=S.sil.chips;sellChips();const a=S.sil.chips;sellChips();return a<b&&S.sil.chips===a&&a>=siloCap('chips')*reserveFrac()-1e-6;}));
await p.evaluate(()=>{G.S.run=9e12;doPrestige();});t('prestige',await p.evaluate(()=>G.S.aktien>=2&&G.S.u.length===1));
t('keine fehler',errs.length===0);
ok.forEach(([n,v])=>console.log((v?'OK   ':'FAIL ')+n));if(errs.length)console.log(errs);
await b.close();process.exit(ok.every(x=>x[1])?0:1);})();
