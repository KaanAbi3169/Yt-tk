const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader']});
const p=await b.newPage({viewport:{width:390,height:844}});const e=[];p.on('pageerror',x=>e.push('PE '+x.message+' '+(x.stack||'').split('\n')[1]));p.on('console',m=>{if(m.type()==='error')e.push('CE '+m.text().slice(0,200));});
await p.goto('file://'+require('path').resolve(__dirname,'../index.html'));await p.waitForTimeout(2000);await p.click('#t_cont');await p.waitForTimeout(500);
await p.evaluate(()=>{G.W3.lockQ=true;G.W3.setQuality(1);});
const res=await p.evaluate(async()=>{
 const out=[];const bad=[];const S=G.S;S.money=1e15;
 const rnd=n=>Math.floor(Math.random()*n);
 const sheets=['list','ord','res','goals','werk','wissen'];
 for(let step=0;step<400;step++){
  try{
   const r=rnd(14);
   if(r===0){const nt=nextType();if(nt>=0)buildType(nt);}
   else if(r===1&&S.u.length)buy(rnd(S.u.length),[1,10,100,'max'][rnd(4)]);
   else if(r===2&&S.u.length)hire(rnd(S.u.length));
   else if(r===3){const t=rnd(TYPES.length);const fs=freeSlots();if(fs.length)buildExtra(t,fs[rnd(fs.length)]);}
   else if(r===4&&S.u.length)modernize(rnd(S.u.length));
   else if(r===5)startRes(RES[rnd(RES.length)].id);
   else if(r===6){genOffer();if(S.offers.length)acceptOffer(S.offers[0].id);}
   else if(r===7&&S.u.length)G.selectStation(rnd(S.u.length));
   else if(r===8)G.openSheet(sheets[rnd(sheets.length)]);
   else if(r===9&&S.u.length){const i=rnd(S.u.length);S.u[i].br=1;repair(i);}
   else if(r===10){S.pot=potCap();collect();}
   else if(r===11){CLOCK=null;S.u.forEach(u=>{if(u.bt)u.bt=Date.now()-1;if(u.ut)u.ut=Date.now()-1;});S.rq.forEach(q=>q.end=Date.now()-1);}
   else if(r===12){if(UI.placing==null){const t=rnd(TYPES.length);startPlacing(t);}else{UI.placing=null;G.W3.setPlacing(null);}}
   else if(r===13&&Math.random()<.4){const i=rnd(S.u.length);[()=>moveUnit(i,(freeSlots()[rnd(Math.max(1,freeSlots().length))]||0)),()=>rotUnit(i),()=>storeUnit(i),()=>{const k=S.u.findIndex(u=>u.stored);if(k>=0)restoreUnit(k,freeSlots()[0]||0)},()=>undo(),()=>redo()][rnd(6)]();}else if(r===13&&Math.random()<.3){const a=genApplicant();S.apps=[a];hireApp(a.id);if(S.staff.length){const e=S.staff[rnd(S.staff.length)];[()=>train(e.id),()=>promote(e.id),()=>renew(e.id,.1),()=>assign(e.id,[-1,-2,0][rnd(3)]),()=>moraleBonus(e.id),()=>buySlot(RK[rnd(RK.length)]),()=>{if(Math.random()<.2)fire(e.id)}][rnd(7)]();}G.openSheet('staff');for(let i=0;i<30;i++)staffTick(2)}else if(r===13&&Math.random()<.5){fleetBuy(['chips','fuel'][rnd(2)],['vol','spd','drv','park'][rnd(4)]);}else if(r===13){G.W3.pan(rnd(200)-100,rnd(200)-100);G.W3.zoomBy(.8+Math.random()*.5);G.W3.rotateBy(Math.random()-.5);}
   render(true);
  }catch(err){bad.push(step+': '+err.message+' '+(err.stack||'').split('\n')[1]);}
  for(const k of ['money','pot','run']){if(!isFinite(S[k])||S[k]<-1)bad.push('bad '+k+' '+S[k]);}
  await new Promise(r=>setTimeout(r,8));
 }
 // Save/Load Roundtrip
 const json=JSON.stringify(S);const s2=JSON.parse(json);
 return {bad:bad.slice(0,12),units:S.u.length,money:S.money,roundtrip:s2.u.length===S.u.length};});
console.log(JSON.stringify(res));
await p.waitForTimeout(1500);console.log('errors',e.slice(0,8));await b.close();})();
