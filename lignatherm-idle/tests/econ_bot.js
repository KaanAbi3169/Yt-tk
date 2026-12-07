const fs=require('fs');
const src=['game.js','staff.js','lab.js','extra.js','sim4.js','ind4.js'].map(f=>fs.readFileSync('/home/user/Yt-tk/lignatherm-idle/src/'+f,'utf8')).join('\n');
const H=+process.argv[2]||40;
const body=`
 window={};
 var FX={pop(){},at(){},clear(){}},render=()=>{},performance={now:()=>(window.__p=(window.__p||0)+1000)};
 ${src.replace("'use strict';","").replace("const $=id=>document.getElementById(id),","const ")}
 SFX.up=SFX.build=SFX.err=SFX.fix=SFX.coin=()=>{};toast=()=>{};S=newState();CLOCK=1e12;S.nextBreak=S.nextBonus=S.nextOffer=S.nextEv=Infinity;
 const done={};let T=0;const rows=[];
 const bigTarget=()=>{let best=null;const nt=nextType();if(nt>=0&&!anyBuilding())best={c:TYPES[nt].build,fn:()=>buildType(nt),k:'build_'+TYPES[nt].id};
  if(!best)for(let i=0;i<S.u.length;i++){if(built(i)&&S.u[i].lv>=lvCap(i)&&S.u[i].ct<LVCAP.length-1&&!modernizing(i)){const c=modCost(i);if(!best||c<best.c)best={c,fn:()=>modernize(i),k:'mod'};}}return best;};
 const act=()=>{
  if(labActive()){labInit();if(latexLeft()<400){const c=lotPrice('std',1);if(S.money>c*1.2){latexBuy('std',1);return true;}}if(S.lab.lv<4&&S.money>labCost()*3){labBuy();return true;}}
  for(const k of KINDS){if(!logActive(k))continue;const sup=S.fleet[k].d.length*truckLoad(k)/(awayT(k)+unloadT(k));const dem=demand(k,lineQ().q);if(sup<dem*1.5||siloFrac(k)<.5){let b=null;for(const id of ['vol','spd','drv','park']){if(fleetLv(k,id)>=FLV[id].max)continue;const c=fleetCost(k,id);if(S.money>=c&&(!b||c<b.c))b={id,c};}if(b){const m0=S.money;fleetBuy(k,b.id);if(S.money<m0)return true;}}}
  for(const r of RES){if(['price','flow','stock','fsc','nat','epd','auto'].includes(r.id)){const l=rl(r.id);if(l<r.max&&S.rq.length<resSlots()&&!S.rq.some(q=>q.id===r.id)&&S.money>=r.c(l)&&r.c(l)<income()*1500)startRes(r.id);}}
  const bt=bigTarget();const inc=income();
  if(bt&&S.money>=bt.c){const b0=S.money;bt.fn();if(S.money<b0){if(!done[bt.k])done[bt.k]=Math.round(T/60);return true;}}
  const saving=bt&&bt.c<inc*14400;const budget=saving?Math.max(0,S.money-bt.c)+bt.c*0.03:S.money;
  let best=null;const base=income();
  for(let i=0;i<S.u.length;i++){if(!built(i))continue;const u=S.u[i];
   if(u.lv<lvCap(i)){const c=upCost(i,1);if(c<=budget){u.lv++;dirty();const g=income()-base;u.lv--;dirty();if(!best||g/c>best.r)best={r:g/c,fn:()=>buy(i,1),c};}}}
  if(best&&best.r>0){best.fn();return true;}return false;};
 for(T=0;T<${H}*3600;T++){CLOCK+=1000;dirty();const inc=income();S.money+=inc;S.run+=inc;coreTick(1);if(T%5===0){let n=0;while(n<25&&act()){n++;dirty();}}
  if(T%3600===0)rows.push('H'+(S.halt.chips?1:0)+(S.halt.fuel?1:0)+' fl'+JSON.stringify([S.fleet.chips.vol,S.fleet.chips.spd,S.fleet.chips.drv,S.fleet.chips.park])+' '+Math.round(T/3600)+'h inc '+fmt(income())+'/s units '+S.u.map(u=>u.t+':'+u.lv).join(' ')+' run '+fmt(S.run)+' money '+fmt(S.money)+' spent '+fmt(S.stats.spent)+' Q'+(labActive()?Math.round(quality()*100):'-')+' latex '+fmt(S.stats.latex||0));}
 console.log(JSON.stringify(done));rows.forEach(x=>console.log(x));`;
try{new Function(body)();}catch(e){console.log(e.stack.split('\n').slice(0,4).join('\n'));}
