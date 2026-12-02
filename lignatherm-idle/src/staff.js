/* =====================  Personalsystem (Logik)  =====================
   Rollen: Operator (Anlagen bemannen), Elektriker (weniger Störungen), Instandhalter (repariert automatisch),
   Technologe (Prozess-Effizienz), Verkäufer (bessere Verkaufspreise). Ruht in S.staff / S.apps. */
const ROLES={
 operator:{n:'Operator',d:'Bemannt eine Anlage: +Kapazität je Operator',w:1.0},
 electrician:{n:'Elektriker',d:'Senkt die Störungshäufigkeit',w:1.3},
 mechanic:{n:'Instandhalter',d:'Repariert Störungen automatisch',w:1.2},
 technologist:{n:'Technologe',d:'Verbessert Effizienz der ganzen Linie',w:1.8},
 lab:{n:'Labormitarbeiter',d:'Verbessert die Produktqualität',w:1.3},
 seller:{n:'Verkäufer',d:'Besserer Verkaufspreis für Hackschnitzel',w:1.4}};
const RK=Object.keys(ROLES);
const FIRST=['Lukas','Mia','Jonas','Lea','Noah','Anna','Elias','Sara','Leon','Nina','Paul','Eva','Finn','Lara','Ben','Julia','Timo','Hanna','Marco','Selin','Davor','Petra','Ivo','Kerstin'];
const LAST=['Meier','Huber','Keller','Weber','Fischer','Brunner','Gerber','Steiner','Frei','Moser','Baumann','Graf','Wyss','Zimmermann','Roth','Kunz'];
const TRAITS=[['Schnell, aber ungenau',1.3,.8,1],['Gründlich, aber langsam',.8,1.3,1],['Zuverlässiger Allrounder',1,1,1.2],['Lernt schnell',1,1,1,1.5],['Belastbar',1.05,1,1.1],['Berufsanfänger',.85,.85,.9,1.4],['Erfahrener Profi',1.2,1.2,1.1,.8]];
const rndi=n=>Math.floor(Math.random()*n);
const YEAR=7200;                                  // 1 Spieljahr = 2 h Spielzeit
const CONTRACT=2*YEAR;
const staffRate=()=>0.03*Math.pow(Math.max(1,income()),0.88);   // Basislohn je Sekunde
const wageOf=e=>staffRate()*e.wm*(1+0.08*(e.lvl-1))*(e.prom?1.25:1);
const staffOf=r=>S.staff.filter(e=>e.role===r);
const opsAt=i=>S.staff.filter(e=>e.role==='operator'&&e.unit===i);
function slotsFor(r){const n=S.u.filter((u,i)=>built(i)).length;const x=S.slotsX||{};
 if(r==='operator')return n*3+(x.operator||0);
 if(r==='seller')return 1+(x.seller||0);
 return 1+Math.floor(n/6)+(x[r]||0);}
const reserveSlots=()=>2+(S.slotsX&&S.slotsX.reserve||0);
const slotCost=r=>staffRate()*3600*(1+(S.slotsX&&S.slotsX[r]||0))*2;
function genApplicant(){const r=RK[rndi(RK.length)];const tr=TRAITS[rndi(TRAITS.length)];const lv=1+rndi(3);
 const j=()=>0.8+Math.random()*0.5;
 return {id:Math.random(),name:FIRST[rndi(FIRST.length)]+' '+LAST[rndi(LAST.length)],role:r,lvl:lv,speed:+(j()*tr[1]).toFixed(2),quality:+(j()*tr[2]).toFixed(2),reliab:+(j()*tr[3]).toFixed(2),learn:+((tr[4]||1)*(.8+Math.random()*.5)).toFixed(2),trait:tr[0],wm:+(ROLES[r].w*(0.85+Math.random()*.4)).toFixed(2),hue:rndi(360),exp:Math.random()<.5?1:3,vac:20+rndi(8)};}
const hireCost=a=>staffRate()*600*a.wm;
function hireApp(id){const k=S.apps.findIndex(a=>a.id===id);if(k<0)return;const a=S.apps[k];
 if(staffOf(a.role).length>=slotsFor(a.role)+(a.role==='operator'?0:0)&&!freeReserve())return toast('Keine freie Stelle für '+ROLES[a.role].n+'. Abteilung erweitern oder Reserveplatz nutzen.'),SFX.err();
 const c=hireCost(a);if(S.money<c)return SFX.err();S.money-=c;S.apps.splice(k,1);
 const e=Object.assign({},a,{xp:0,morale:72,unit:-1,absent:0,end:S.pt+CONTRACT,prom:false,low:0,bonusAt:0,prev:null});
 delete e.exp;S.staff.push(e);autoAssign(e);SFX.up();toast(e.name+' ('+ROLES[e.role].n+') eingestellt');render(true);}
const freeReserve=()=>S.staff.filter(e=>e.unit===-2).length<reserveSlots();
const activeOf=r=>S.staff.filter(e=>e.role===r&&e.unit!==-2).length;
function autoAssign(e){if(e.role==='operator'){let best=-1,bc=1e9;S.u.forEach((u,i)=>{if(!built(i))return;const c=opsAt(i).length;if(c<3&&c<bc){bc=c;best=i;}});if(best>=0){e.unit=best;return;}}
 if(activeOf(e.role)>slotsFor(e.role)){if(freeReserve())e.unit=-2;}else e.unit=-1;}
function assign(id,unit){const e=S.staff.find(x=>x.id===id);if(!e)return;unit=+unit;
 if(unit===-2){if(e.unit!==-2&&!freeReserve())return toast('Reserve voll.'),SFX.err();}
 else if(e.role==='operator'&&unit>=0){if(opsAt(unit).filter(x=>x!==e).length>=3)return toast('Diese Anlage ist voll bemannt (3).'),SFX.err();}
 else if(unit===-1&&e.unit===-2){if(activeOf(e.role)>=slotsFor(e.role))return toast('Keine freie Stelle im aktiven Dienst.'),SFX.err();}
 e.unit=unit;render(true);}
function fire(id){const k=S.staff.findIndex(e=>e.id===id);if(k<0)return;const e=S.staff[k];S.staff.splice(k,1);toast(e.name+' wurde gekündigt');render(true);}
const trainCost=e=>staffRate()*1800*e.lvl;
function train(id){const e=S.staff.find(x=>x.id===id);if(!e||e.lvl>=10)return SFX.err();const c=trainCost(e);if(S.money<c)return SFX.err();S.money-=c;e.lvl++;e.speed=+(e.speed+.03*e.learn).toFixed(2);e.quality=+(e.quality+.03*e.learn).toFixed(2);e.morale=Math.min(100,e.morale+4);SFX.up();toast(e.name+' hat sich weitergebildet (Stufe '+e.lvl+')');render(true);}
const promoCost=e=>staffRate()*3600;
function promote(id){const e=S.staff.find(x=>x.id===id);if(!e||e.prom||e.lvl<5)return SFX.err();const c=promoCost(e);if(S.money<c)return SFX.err();S.money-=c;e.prom=true;e.speed=+(e.speed*1.1).toFixed(2);e.quality=+(e.quality*1.1).toFixed(2);e.morale=Math.min(100,e.morale+10);SFX.build();toast(e.name+' befördert (Fachkraft)');render(true);}
function renew(id,raise){const e=S.staff.find(x=>x.id===id);if(!e)return;e.wm=+(e.wm*(1+raise)).toFixed(3);e.end=Math.max(e.end,S.pt)+CONTRACT;e.morale=Math.min(100,e.morale+(raise>=.1?8:2));SFX.up();toast('Vertrag von '+e.name+' verlängert (2 Jahre, Lohn +'+Math.round(raise*100)+' %)');render(true);}
function moraleBonus(id){const e=S.staff.find(x=>x.id===id);if(!e)return;const c=staffRate()*900;if(S.money<c)return SFX.err();S.money-=c;e.morale=Math.min(100,e.morale+20);SFX.up();render(true);}
function buySlot(r){const c=slotCost(r);if(S.money<c)return SFX.err();S.money-=c;S.slotsX=S.slotsX||{};S.slotsX[r]=(S.slotsX[r]||0)+1;SFX.up();render(true);}
/* abgeleitete Wirkungen (jede Sekunde neu berechnet) */
let OPB=[],MECH=0,ELEC=0,TECH=0,SELL=0,MORALE_AVG=70;
const eff=e=>(0.6+0.4*(e.speed+e.quality)/2)*(1+0.05*(e.lvl-1))*(e.prom?1.1:1)*(e.morale<25?.6:e.morale<40?.8:1);
const opBonus=i=>OPB[i]||0;
const techBonus=()=>1+TECH;
const sellerBonus=()=>1+SELL;
const staffAbsentCount=()=>S.staff.filter(e=>e.absent>0).length;
let _st=0,_sick=0;
function staffTick(dt){
 S.pt=(S.pt||0)+dt;_st+=dt;
 // Lohn laufend
 let w=0;for(const e of S.staff)w+=wageOf(e);const pay=Math.min(Math.max(0,S.money),w*dt);S.money-=pay;S.stats.wages=(S.stats.wages||0)+pay;
 if(_st<1)return;const step=_st;_st=0;_sick+=step;
 // Abwesenheit & Moral
 const broken=S.u.filter(u=>u.br).length,nb=S.u.filter((u,i)=>built(i)).length,ops=staffOf('operator').filter(e=>e.unit>=0).length;
 const under=nb>0&&ops<nb?1:0;
 let sum=0;
 for(const e of S.staff){if(e.absent>0){e.absent-=step;}
  const target=Math.max(18,Math.min(100,72-Math.min(24,broken*5)-under*8+(e.bonusAt>S.pt?10:0)+(e.lvl>=5?3:0)));
  e.morale+= (target-e.morale)*0.02*step;sum+=e.morale;
  if(_sick>=60&&!e.absent&&Math.random()<0.015*(1.5-e.morale/100)/e.reliab){e.absent=120;}
  if(e.morale<25){e.low+=step;if(e.low>240&&Math.random()<.01){toast(e.name+' hat wegen niedriger Moral gekündigt.');S.staff.splice(S.staff.indexOf(e),1);continue;}}else e.low=0;
  if(e.end-S.pt<-0){// Vertrag abgelaufen
   if(S.autoRenew){const raise=.08;const nw=wageOf(Object.assign({},e,{wm:e.wm*(1+raise)}));if(nw<=staffRate()*(S.autoCap||2.5)){renew(e.id,raise);continue;}}
   toast(e.name+' hat das Unternehmen verlassen (Vertrag abgelaufen).');S.staff.splice(S.staff.indexOf(e),1);continue;}}
 if(_sick>=60)_sick=0;
 MORALE_AVG=S.staff.length?sum/S.staff.length:70;
 // Wirkungen
 OPB=[];const used=new Set();const reserve=S.staff.filter(e=>e.role==='operator'&&e.unit===-2&&!e.absent);
 S.u.forEach((u,i)=>{let b=0,c=0;for(const e of opsAt(i)){let x=e;if(e.absent){const r=reserve.find(q=>!used.has(q));if(r){used.add(r);x=r;}else continue;}b+=0.25*eff(x);c++;}OPB[i]=b;u.wk=c;});
 const act=r=>S.staff.filter(e=>e.role===r&&e.unit!==-2&&!e.absent);
 const sub=r=>S.staff.filter(e=>e.role===r&&e.unit===-2&&!e.absent);
 const pool=r=>{const a=act(r);const miss=S.staff.filter(e=>e.role===r&&e.unit!==-2&&e.absent).length;return a.concat(sub(r).slice(0,miss));};
 MECH=pool('mechanic').reduce((a,e)=>a+eff(e),0);ELEC=pool('electrician').reduce((a,e)=>a+eff(e),0);
 TECH=pool('technologist').reduce((a,e)=>a+0.04*eff(e),0);SELL=pool('seller').reduce((a,e)=>a+0.1*eff(e),0);
 // automatische Reparatur
 if(MECH>0)for(const u of S.u){if(u.br){u.rp=(u.rp||0)+step*MECH/90;if(u.rp>=1){u.br=0;u.rp=0;dirty();}}else u.rp=0;}
 dirty();
}
const breakFactor=()=>1/(1+0.25*ELEC);
const wagesPerS=()=>S.staff.reduce((a,e)=>a+wageOf(e),0)*(1-.05*rl('stf'))*SHIFT[S.shift==null?1:S.shift].w;
let _ap=0;
function applicantTick(dt){_ap+=dt;if(_ap>150){_ap=0;if(S.apps.length<6&&S.u.length>0)S.apps.push(genApplicant());S.apps=S.apps.filter(a=>Math.random()>.1);}}
function migrateStaff(){if(!S.staff)S.staff=[];if(!S.apps)S.apps=[];if(S.pt===undefined)S.pt=0;
 // alte Mitarbeiter-Stufen (wk) in echte Operatoren überführen
 S.u.forEach((u,i)=>{if(u.wk>0&&!S.staff.some(e=>e.unit===i)){for(let k=0;k<Math.min(3,u.wk);k++){const a=genApplicant();a.role='operator';a.wm=1;const e=Object.assign({},a,{xp:0,morale:72,unit:i,absent:0,end:S.pt+CONTRACT,prom:false,low:0,bonusAt:0});delete e.exp;S.staff.push(e);}}});
 if(S.apps.length<2){S.apps.push(genApplicant());S.apps.push(genApplicant());S.apps.push(genApplicant());}}
