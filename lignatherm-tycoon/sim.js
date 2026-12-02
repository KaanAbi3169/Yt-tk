'use strict';
/* =====================================================================
   LIGNATHERM WERK-TYCOON
   Anlagendaten aus den Betriebsunterlagen (Dieffenbacher Energieanlage,
   ANDRITZ Druckzerfaserung, GEA Eindampfanlage, ProGuide-Leitsystem).
   1 Tick = 30 Minuten Betrieb, 48 Ticks = 1 Tag.
   ===================================================================== */
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const nf=(x,d=0)=>Number(x).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=x=>nf(Math.round(x))+' €';
const rnd=Math.random,pick=a=>a[Math.floor(rnd()*a.length)];
const DT=0.5,DAYT=48,WID=2.4,TRUCK_M3=80,TRUCK_T=13.5;

/* ---------- Stammdaten ---------- */
const REC=[
 {n:'Dämmplatte 60 mm',s:'60 mm · 110 kg/m³',th:60,rho:110,price:86,rd:0},
 {n:'Dämmplatte 100 mm',s:'100 mm · 110 kg/m³',th:100,rho:110,price:84,rd:0},
 {n:'Dämmplatte 140 mm',s:'140 mm · 120 kg/m³',th:140,rho:120,price:88,rd:350000},
 {n:'Putzträgerplatte 40 mm',s:'40 mm · 160 kg/m³',th:40,rho:160,price:118,rd:500000}];
const SUP={
 nah:{n:'Sägewerk Nah (günstig, rindenreich)',p:62,bark:1.1,moist:112,risk:0.035},
 region:{n:'Hackplatz Region (Standard)',p:74,bark:0.6,moist:100,risk:0.016},
 prem:{n:'Premium (entrindet)',p:90,bark:0.25,moist:97,risk:0.005}};
// Brennstoffe laut Betriebsanleitung Energieanlage (Referenzmischung: Hu 10,5 MJ/kg, 37,5 % Wasser)
const FUEL={
 rest:{n:'Rinde / Restholz',lhv:10.5,N:0.9,Cl:0.05,S:0.05,ash:8,moist:37.5,price:12},
 alt:{n:'Altholz A3',lhv:13.5,N:1.5,Cl:0.09,S:0.08,ash:6,moist:20,price:-38},
 gruen:{n:'Grünschnitt (max. 25 %)',lhv:7.5,N:1.3,Cl:0.08,S:0.10,ash:7,moist:50,price:-8},
 ueber:{n:'Siebüberlauf (max. 10 %)',lhv:10.0,N:0.5,Cl:0.03,S:0.03,ash:4,moist:40,price:0}};
const LIM={dust:10,co:150,hcl:30,sox:250,nox:150,nh3:30};   // mg/Nm³ (Tab. 3-2)
const LIMN={dust:'Staub',co:'CO',hcl:'HCl',sox:'SOx',nox:'NOx',nh3:'NH₃'};
const CUST={
 handel:{n:'Baustoffhandel Nord',ic:'🚛',q:[6,22],m:0.93,due:[6,11],minq:0.70,rep:0},
 zimm:{n:'Holzbau Huber',ic:'🪚',q:[3,9],m:1.08,due:[4,7],minq:0.78,rep:0},
 sanier:{n:'Sanierungs-Generalunternehmer',ic:'🏚️',q:[5,14],m:1.12,due:[5,9],minq:0.82,rep:10},
 baumarkt:{n:'Baumarkt-Kette',ic:'🛒',q:[6,16],m:0.96,due:[5,9],minq:0.72,rep:0},
 fertig:{n:'Fertighaus-Hersteller',ic:'🏗️',q:[12,32],m:1.06,due:[7,12],minq:0.86,rep:25,epd:1}};
/* Regler mit Zielwerten (Optimum hängt vom Rezept ab, Toleranz = Breite der Qualitätskurve) */
const CTL={
 tph:{n:'Refiner-Durchsatz',u:' t/h',min:3,max:10,step:0.1,d:1},
 press:{n:'Kocherdruck',u:' bar',min:7,max:11,step:0.1,d:1,opt:R=>[8.4+(R.rho-110)*0.01,3]},
 energy:{n:'Mahlenergie (Refiner)',u:' kWh/t',min:70,max:180,step:1,d:0,opt:R=>[95+0.25*R.rho,65]},
 dryM:{n:'Faserfeuchte nach Trockner',u:' %',min:4,max:14,step:0.1,d:1,opt:R=>[9,6]},
 glue:{n:'Leimmenge',u:' %',min:4,max:14,step:0.1,d:1,opt:R=>[6+R.rho/55,6]},
 speed:{n:'Formstrang-Geschwindigkeit',u:' mm/s',min:40,max:170,step:1,d:0},
 pforce:{n:'Pressenkraft',u:' %',min:30,max:100,step:1,d:0,opt:R=>[55+(R.th>=100?8:0),40]},
 psteam:{n:'Dampfpresse Dampfdruck',u:' bar',min:8,max:16,step:0.1,d:1,opt:R=>[10.5+R.th/60,6]},
 release:{n:'Trennmittel (Sprühstation)',u:' g/m²',min:4,max:24,step:0.5,d:1,opt:R=>[12,12]},
 latex:{n:'Latex (Sprühstation)',u:' g/m²',min:5,max:35,step:0.5,d:1,opt:R=>[20,22]},
 o2:{n:'O₂-Sollwert Rauchgas',u:' Vol%',min:5.5,max:11,step:0.1,d:1},
 urea:{n:'Harnstoff (SNCR)',u:' %',min:0,max:100,step:1,d:0},
 bic:{n:'Natriumbicarbonat (Rauchgasreinigung)',u:' %',min:0,max:100,step:1,d:0},
 load:{n:'Feuerungsleistung (manuell)',u:' %',min:30,max:100,step:1,d:0},
 alt:{n:'Anteil Altholz A3',u:' %',min:0,max:60,step:1,d:0},
 gruen:{n:'Anteil Grünschnitt',u:' %',min:0,max:25,step:1,d:0},
 fiberMW:{n:'Fasern verfeuern (aus Fehlschüttsilo)',u:' MW',min:0,max:5,step:0.1,d:1},
 blow:{n:'Absalzung Kessel',u:' %',min:0.5,max:6,step:0.1,d:1}};
function qOf(id,R){const d=CTL[id];if(!d||!d.opt)return null;const [o,t]=d.opt(R||REC[S.rec]);const v=S.c[id];return {q:clamp(1-Math.abs(v-o)/t,0.35,1),o};}
const UPS={
 sieb:{g:'Holz & Faser',n:'🪓 Walzensieb & Magnetabscheider',max:1,c:()=>180000,d:'Weniger Fremdkörper im Refiner, bessere Hackschnitzelqualität.'},
 annahme:{g:'Holz & Faser',n:'🚚 Abkippstelle erweitern',max:2,c:l=>140000*(l+1),d:'+1 LKW/h Annahmekapazität je Stufe.'},
 silo:{g:'Holz & Faser',n:'🏗️ Hackschnitzel-Silos erweitern',max:3,c:l=>350000*(l+1),d:'+35 % Silokapazität je Stufe.'},
 segm:{g:'Holz & Faser',n:'⚙️ Premium-Mahlsegmente',max:1,c:()=>220000,d:'Refiner-Mahlscheiben verschleißen 40 % langsamer.'},
 waage:{g:'Holz & Faser',n:'⚖️ Faserbandwaage Auto-Kalibrierung',max:1,c:()=>70000,d:'Milltronics-Bandwaage driftet nicht mehr → gleichmäßiges Mattengewicht.'},
 filt:{g:'Holz & Faser',n:'🌀 Automatische Filterabreinigung F1–F4',max:1,c:()=>110000,d:'Filter-Druckverlust wird automatisch begrenzt.'},
 funk:{g:'Holz & Faser',n:'✨ Funkenlöschanlage',max:1,c:()=>160000,d:'Funken führen nicht mehr zu Faserverlust im Fehlschüttsilo.'},
 evojet:{g:'Holz & Faser',n:'🌬️ EVOjet / Loosefill-Anlage',max:1,c:()=>260000,d:'Ausschussfasern lassen sich als Einblasdämmung (Loosefill) verkaufen.'},
 press:{g:'Presse & Fertigung',n:'🔥 Dampfpresse modernisieren',max:3,c:l=>900000*(l+1),d:'+8 % maximale Pressgeschwindigkeit je Stufe.'},
 saw:{g:'Presse & Fertigung',n:'🪚 Diagonalsäge (Servo)',max:2,c:l=>380000*(l+1),d:'+30 % Sägekapazität, weniger Verschnitt.'},
 prof:{g:'Presse & Fertigung',n:'📐 Profilierer (Nut & Feder)',max:2,c:l=>320000*(l+1),d:'+30 % Profilierleistung.'},
 lager:{g:'Presse & Fertigung',n:'📦 Lager erweitern',max:4,c:l=>450000*(l+1),d:'+4.000 m³ Lagerkapazität je Stufe.'},
 gabel:{g:'Presse & Fertigung',n:'🚜 Zusätzliche Verladerampe',max:2,c:l=>250000*(l+1),d:'+60 m³/h Verladeleistung je Stufe.'},
 lab:{g:'Presse & Fertigung',n:'🔬 Qualitätslabor',max:1,c:()=>160000,d:'Zeigt die Zielbereiche aller Regler an, +3 % Qualität.'},
 russ:{g:'Energie',n:'💨 Rußbläser-Automatik',max:1,c:()=>130000,d:'Heizflächenreinigung läuft automatisch.'},
 aschev:{g:'Energie',n:'🪣 Automatische Ascheverladung',max:1,c:()=>110000,d:'Aschesilo wird automatisch auf LKW verladen.'},
 noxctl:{g:'Energie',n:'🧪 NOx-Regelung (Harnstoff automatisch)',max:1,c:()=>260000,d:'Emissionsrechner regelt die Harnstoffdosierung (Regelkreis NOx).'},
 bags:{g:'Energie',n:'🧵 Premium-Gewebefilter',max:1,c:()=>210000,d:'Filterschläuche halten doppelt so lange.'},
 wnetz:{g:'Energie',n:'♨️ Warmwassernetz ausbauen',max:2,c:l=>320000*(l+1),d:'Mehr Wärmeabnahme (+1,5 MW je Stufe) – Abwärme verkaufen.'},
 cip:{g:'Wasser',n:'🧴 CIP-Automatik',max:1,c:()=>120000,d:'Eindampfanlage & Umkehrosmose reinigen sich selbst bei Verschmutzung.'},
 eva:{g:'Wasser',n:'🌡️ Eindampfanlage erweitern',max:2,c:l=>420000*(l+1),d:'+2 m³/h Eindampfleistung je Stufe.'},
 ro:{g:'Wasser',n:'🚰 Umkehrosmose erweitern',max:2,c:l=>180000*(l+1),d:'+4 m³/h Permeatleistung je Stufe.'},
 maint:{g:'Betrieb',n:'🛠️ Instandhaltungsvertrag',max:1,c:()=>300000,d:'Verschleißteile werden automatisch bei <35 % gewartet (kostet laufend).'},
 fsc:{g:'Betrieb',n:'🌳 FSC/PEFC-Zertifikat',max:1,c:()=>120000,d:'+4 % Preise.'},
 nat:{g:'Betrieb',n:'🌿 natureplus-Zeichen',max:1,req:'fsc',c:()=>250000,d:'+6 % Preise (braucht FSC/PEFC).'},
 epd:{g:'Betrieb',n:'📄 EPD (Umweltdeklaration)',max:1,c:()=>180000,d:'Schaltet Großkunden frei, +3 % Preise.'}};
/* ---------- Zustand ---------- */
let S=null;
function newState(){
 return {v:5,saved:Date.now(),t:14,money:1500000,rep:0,speed:1,estop:false,estopT:0,startup:0,
  chips:420,cq:0.95,fibre:8,fibCap:40,rejects:6,rejMode:'fuel',
  fuel:{rest:260,alt:0,gruen:0,ueber:30},
  sup:'region',trucksDay:14,fuelTr:{rest:5,alt:0,gruen:0},accT:0,accF:{rest:0,alt:0,gruen:0},
  rec:1,unlocked:[1,1,0,0],
  c:{tph:8,press:9,energy:120,dryM:9,glue:8,speed:90,pforce:60,psteam:12,release:12,latex:20,o2:8.5,urea:45,bic:30,load:80,alt:0,gruen:0,fiberMW:0,blow:2},
  raw:0,stock:{},B01:25,B03:2,B07:150,
  B:{load:0.6,auto:true,state:'run',down:0,foul:10,ash:12,maxLoad:1,auth:0,hyd:0,bagsT:0,lastLoad:0.6,steamTh:0},
  p:19.5,dem:{proc:5,dry:6,ww:2},
  eva:{on:true,foul:8,cip:0},ro:{foul:10,cip:0,on:true},kc:250,
  cond:{ref:100,press:100,saw:100,prof:100,grate:100,bags:100,scale:100,hack:100},
  filt:[18,22,15,20],down:{ref:0,press:0,saw:0,prof:0,eva:0,ro:0},
  k:{tphF:0,m3h:0,v:0,Q:0.9,Qf:0.9,steamKgT:0,kW:0,need:0,boilMW:0,fuelTh:0,plugs:0},
  em:{dust:3,co:40,hcl:15,sox:40,nox:90,nh3:3},emDay:0,
  st:{},up:{},orders:[],nextId:1,load:{m3:0,trucks:0},
  mk:{idx:[1,1,1,1],wood:1,woodU:0,gas:1,gasU:0,bm:1,bmU:0,el:0.13},
  today:{rev:0,wood:0,fuel:0,glue:0,el:0,gas:0,chem:0,wages:0,maint:0,fine:0,water:0,other:0},
  stats:{m3:0,rev:0,days:[],deliv:0,late:0,fines:0,trips:0},alarms:[],ev:null,tips:{},woodBought:0};
}
const lvl=id=>S.up[id]||0;
const day=()=>Math.floor(S.t/DAYT)+1;
const hh=()=>(S.t%DAYT)/2;
const clock=()=>{const h=hh();return String(Math.floor(h)).padStart(2,'0')+':'+(h%1?'30':'00');};
const chipCap=()=>1800*(1+0.35*lvl('silo'));
const fuelCap=()=>1200;
const stockCap=()=>9000+4000*lvl('lager');
const certMult=()=>1+0.04*lvl('fsc')+0.06*lvl('nat')+0.03*lvl('epd');
const R_=()=>REC[S.rec];
const vmax=th=>clamp(14000/(th+25),60,172)*(1+0.08*lvl('press'))*(0.75+0.25*S.cond.press/100);
const pm=q=>clamp(0.55+0.5*q,0.6,1.1);
const stockVol=()=>Object.values(S.stock).reduce((a,s)=>a+s.m3,0);
/* ---------- Hilfsfunktionen ---------- */
let silent=false;
function alarm(txt,cls=''){S.alarms.unshift({t:S.t,txt,cls});if(S.alarms.length>40)S.alarms.length=40;
 if(!silent&&(cls==='bad'||cls==='good')){const tb=$('toast');if(!tb)return;while(tb.children.length>3)tb.firstChild.remove();const d=document.createElement('div');d.className=cls;d.textContent=txt;tb.appendChild(d);setTimeout(()=>d.remove(),5000);}}
const cost=(k,v)=>{S.money-=v;S.today[k]=(S.today[k]||0)+v;};
const earn=v=>{S.money+=v;S.today.rev+=v;S.stats.rev+=v;};
const setSt=(k,v)=>{S.st[k]=v;};
function fuelTotal(){return S.fuel.rest+S.fuel.alt+S.fuel.gruen+S.fuel.ueber;}
/* ---------- Simulation ---------- */
function tick(){
 S.t++;
 const c=S.c,R=R_(),dt=DT;
 const k=S.k;k.tphF=0;k.m3h=0;k.v=0;k.kW=0;k.steamKgT=0;
 let elKwh=0;
 const on=!S.estop;
 for(const key in S.down)if(S.down[key]>0)S.down[key]--;
 if(S.startup>0)S.startup--;
 /* --- Tagesbeginn --- */
 if(S.t%DAYT===0)endOfDay();
 /* --- Anlieferung (LKW) --- */
 deliveries();
 /* --- Kessel (nutzt Bedarf des letzten Ticks) --- */
 boilerStep();
 const B=S.B;
 const fs=B.state==='run'?clamp((S.p-12.5)/5.5,0,1):0;
 /* --- Presswasser-/Wasserbilanz-Voraussetzungen --- */
 const waterOK=S.B07>4;
 /* --- Refiner / Druckzerfaserung --- */
 let tphF=0,steamT=0;
 const filtMax=Math.max(...S.filt);
 const filtF=filtMax>85?0.55:filtMax>65?0.85:1;
 let refSt=on?'wait':'off';
 if(on&&S.down.ref<=0&&S.startup<=0){
  const capMotor=1600/c.energy;
  let want=Math.min(c.tph,capMotor)*fs*filtF*(0.7+0.3*S.cond.ref/100);
  want=Math.min(want,(S.fibCap-S.fibre)/(dt*0.97),S.chips/dt);
  if(!waterOK)want=0;
  if(want>0.05){
   tphF=want;S.chips-=tphF*dt;
   const fibreNew=tphF*dt*0.97;S.fibre+=fibreNew;
   S.fuel.ueber+=tphF*dt*0.03*2;           // Staub/Feinanteil in den Brennstoff
   k.steamKgT=300+14*c.press;steamT=tphF*k.steamKgT/1000;        // t Dampf/h
   k.kW=tphF*c.energy;elKwh+=k.kW*dt;
   refSt='ok';
   S.cond.ref=Math.max(0,S.cond.ref-0.06*(lvl('segm')?0.6:1)*(1+Math.max(0,(SUP[S.sup].bark-0.5))*0.5));
   // Pfropfen / Materialstau (Stopfschnecke), Fremdkörper
   const risk=0.004+(S.cq<0.85?0.012:0)+(Math.abs(c.tph-(S.lastTph||c.tph))>1.2?0.015:0);
   S.lastTph=c.tph;
   if(rnd()<risk){S.down.ref=3;S.chips-=Math.min(S.chips,2);S.k.plugs++;alarm('⚠ Stopfschnecke: Pfropfenverlust – Rückschlagventil geschlossen, Refiner 1,5 h aus.','bad');}
   else if(rnd()<SUP[S.sup].risk*0.25*(lvl('sieb')?0.25:1)){S.down.ref=8;S.cond.ref=Math.max(0,S.cond.ref-22);alarm('🔩 Fremdkörper im Refiner! Mahlsegmente beschädigt (4 h Stillstand).','bad');}
  }else if(S.chips<=0.1)refSt='wait';else if(S.fibre>=S.fibCap-0.5)refSt='full';
 }else if(on&&S.down.ref>0)refSt='bad';
 setSt('refiner',refSt);setSt('kocher',refSt);setSt('vordampf',refSt);
 k.tphF=tphF;
 /* --- Funkenerkennung --- */
 if(tphF>0&&rnd()<0.004&&!lvl('funk')){const lost=Math.min(S.fibre,3);S.fibre-=lost;S.rejects+=lost;alarm('✨ Funken erkannt – Fasern zum Fehlschüttsilo ausgeschleust.','warn');}
 /* --- Filter F1–F4 --- */
 for(let i=0;i<4;i++){S.filt[i]=Math.min(100,S.filt[i]+(tphF>0?0.18+rnd()*0.15:0.03));if(lvl('filt')&&S.filt[i]>60)S.filt[i]=20;}
 setSt('filter',filtMax>85?'bad':filtMax>65?'wait':(on?'ok':'off'));
 /* --- Faserbandwaage-Drift --- */
 if(!lvl('waage'))S.cond.scale=Math.max(0,S.cond.scale-(tphF>0?0.05:0));else S.cond.scale=100;
 /* --- Formstation / Vorpresse / Dampfpresse --- */
 const kgm2=R.rho*R.th/1000/(1+c.glue/100);          // Fasermasse atro pro m²
 let pressSt=on?'wait':'off',m3=0,boardT=0,pwM3=0,pSteam=0,Qb=0,v=0;
 const vm=vmax(R.th);
 const needTph=c.speed/1000*WID*3600*kgm2/1000;k.need=needTph;
 if(on&&S.down.press<=0&&S.startup<=0&&S.B01<245&&S.raw<480&&waterOK){
  v=c.speed;
  const m2h=v/1000*WID*3600;let m2=m2h*dt;
  const need=m2*kgm2/1000;
  const sc=need>0?Math.min(1,S.fibre/need):0;
  m2*=sc;
  if(m2>1){
   const fibU=m2*kgm2/1000;S.fibre-=fibU;
   boardT=fibU*(1+c.glue/100);m3=m2*R.th/1000;
   cost('glue',fibU*1000*c.glue/100*1.9);
   pwM3=boardT*1.1;S.B01+=pwM3;
   pSteam=boardT*0.55*(c.psteam/12);
   elKwh+=700*dt+m3*4;
   // Qualität
   const qf=(qOf('press').q+qOf('energy').q)/2*(0.75+0.25*S.cq)*(0.7+0.3*S.cond.ref/100);
   S.k.Qf=qf;
   const qs=clamp(1-Math.max(0,c.speed-vm)/vm*3,0.3,1);
   const qscale=0.75+0.25*S.cond.scale/100;
   const qpr=0.8+0.2*S.cond.press/100;
   Qb=(0.30*qf+0.15*qOf('dryM').q+0.20*qOf('glue').q+0.10*qOf('pforce').q+0.12*qOf('psteam').q+0.07*qOf('release').q+0.06*qOf('latex').q)/0.9*qs*qscale*qpr*(1+0.03*lvl('lab'));
   Qb=clamp(Qb,0.2,1.12);k.Q=Qb;
   S.raw+=m3;k.v=v*sc;k.m3h=m3/dt;
   S.cond.press=Math.max(0,S.cond.press-0.035);
   if(S.cond.press<20&&rnd()<0.03){S.down.press=8;alarm('⚠ Dampfpresse ausgefallen – Wartung überfällig! (4 h)','bad');}
   pressSt=sc<0.98?'wait':'ok';
   S.rawQ=((S.rawQ||Qb)*Math.max(0.01,S.raw-m3)+Qb*m3)/Math.max(0.01,S.raw);
  }
 }else if(on&&S.down.press>0)pressSt='bad';
 else if(on&&(S.B01>=245||S.raw>=480))pressSt='full';
 setSt('form',pressSt);setSt('vorpresse',pressSt);setSt('presse',pressSt);setSt('kuehl',pressSt==='off'?'off':'ok');
 setSt('leim',pressSt);setSt('trockner',tphF>0||m3>0?'ok':(on?'wait':'off'));
 /* --- Säge & Profilierer --- */
 let sawSt='off';
 if(on){
  const capS=120*(1+0.3*lvl('saw'))*(0.6+0.4*S.cond.saw/100);
  const capP=110*(1+0.3*lvl('prof'))*(0.6+0.4*S.cond.prof/100);
  const ok=S.down.saw<=0&&S.down.prof<=0;
  const room=stockCap()-stockVol();
  const proc=ok?Math.min(S.raw,Math.min(capS,capP)*dt,Math.max(0,room/0.95)):0;
  sawSt=ok?(proc>0.5?'ok':'wait'):'bad';
  if(proc>0.01){
   S.raw-=proc;
   const loss=0.045+(100-S.cond.saw)*0.0004-0.01*lvl('saw');
   const outM3=proc*(1-loss);
   const kk=S.rec+'';const s=S.stock[kk]||(S.stock[kk]={m3:0,q:S.rawQ||0.9});
   const q=S.rawQ||0.9;s.q=(s.q*s.m3+q*outM3)/(s.m3+outM3);s.m3+=outM3;
   S.fuel.ueber+=proc*loss*R.rho/1000*2;          // Besäumabschnitte → Brennstoff
   S.stats.m3+=outM3;elKwh+=proc*3;
   S.cond.saw=Math.max(0,S.cond.saw-0.07);S.cond.prof=Math.max(0,S.cond.prof-0.06);
   if(S.cond.saw<18&&rnd()<0.04){S.down.saw=4;alarm('🪚 Diagonalsäge: Sägeblatt stumpf – Ausfall (2 h).','bad');}
   if(S.cond.prof<18&&rnd()<0.04){S.down.prof=4;alarm('📐 Profilierer: Werkzeugbruch (2 h).','bad');}
  }
 }
 setSt('saege',sawSt);setSt('prof',sawSt);
 /* --- Verladung / Verkauf --- */
 loading();
 /* --- Wasser: GEA Eindampfanlage & Wasseraufbereitung --- */
 waterStep(steamT,pSteam,0,dt);
 /* --- Wärmebedarf für den nächsten Tick --- */
 const dryF=1+(9-c.dryM)*0.06;
 S.dem.proc=((tphF*k.steamKgT/1000)+(boardT/dt*0.55*(c.psteam/12)))*0.68;
 S.dem.dry=1.03*tphF*dryF;
 S.dem.ww=wwDemand();
 /* --- Strom --- */
 elKwh+=(S.B.load*350+120)*dt;                 // Saugzug, Gebläse, Allgemeines
 cost('el',elKwh*S.mk.el*(S.mk.gas>1.2?1.15:1));
 /* --- Verschleiß / Wartung --- */
 maintenanceStep();
 /* --- Zufallsereignisse --- */
 events();
 /* --- Löhne (3 Schichten) --- */
 cost('wages',520);
 S.k.boilMW=B.steamMW||0;
}
function wwDemand(){
 const season=0.5+0.5*Math.cos(2*Math.PI*((day()+25)/365));
 return clamp((0.8+3.5*season)*(1+lvl('wnetz')*0.35),0,4.3+1.5*lvl('wnetz'));
}
function deliveries(){
 const S_=S,sup=SUP[S_.sup];
 // Hackschnitzel-LKW
 S_.accT+=S_.trucksDay/DAYT;
 let cap=Math.floor((3+lvl('annahme')+1)*DT);          // Abkippstelle B21: LKW pro Tick
 while(S_.accT>=1&&cap>0){
  S_.accT-=1;cap--;
  if(S_.chips+TRUCK_T*0.94>chipCap()){S_.accT=0;break;}
  const wp=sup.p*S_.mk.wood;
  const bark=sup.bark*(0.7+rnd()*0.6),moist=sup.moist+(rnd()-0.5)*30;
  if(rnd()<0.02&&!S_.ev&&sup.bark>0.5&&!silent){offerBadLoad(wp);continue;}
  takeChips(TRUCK_T,wp,bark,moist);
 }
 // Brennstoff-LKW (Abkippstelle B51)
 for(const t of ['rest','alt','gruen']){
  S_.accF[t]+=S_.fuelTr[t]/DAYT;
  let n=0;while(S_.accF[t]>=1&&n<2){
   S_.accF[t]-=1;
   if(fuelTotal()+20>fuelCap()){S_.accF[t]=0;break;}
   S_.fuel[t]+=20;const f=FUEL[t];
   if(f.price>0)cost('fuel',20*f.price*S_.mk.wood);else{S_.money+=-f.price*20;S_.today.rev+=-f.price*20;S_.stats.rev+=-f.price*20;}
   n++;}
 }
}
function takeChips(t,wp,bark,moist){
 const siev=t*0.06;                              // Walzensieb: Überlauf/Feinanteile → Brennstoff
 const net=t-siev;
 const q=clamp(1-Math.max(0,bark-0.5)*0.25-Math.abs(moist-100)/400,0.6,1);
 S.cq=(S.cq*S.chips+q*net)/(S.chips+net);
 S.chips+=net;S.fuel.ueber+=siev*2*0.75;
 cost('wood',t*wp);S.woodBought+=t;
}
function offerBadLoad(wp){
 S.ev={type:'bad'};S.speed=0;
 showModal(`<h1>🚛 LKW an der Abkippstelle</h1><p>Die Sichtkontrolle zeigt <b>viel Rinde und Grobanteile</b> (Rindenanteil &gt; 0,5 % lt. Auslegung!). Der Lieferant bietet <b>−35 %</b> Preisnachlass.</p><div class="btns"><button class="btn g" onclick="resolveLoad(1)">Annehmen (−35 %)</button><button class="btn d" onclick="resolveLoad(0)">Abweisen</button></div>`);
}
window.resolveLoad=function(a){
 if(a){const wp=SUP[S.sup].p*S.mk.wood*0.65;takeChips(TRUCK_T,wp,1.8,115);alarm('LKW mit rindenreichem Material angenommen.','warn');}
 else alarm('LKW abgewiesen.','');
 S.ev=null;$('modal').innerHTML='';S.speed=1;if(window.render)render();
};
function loading(){
 const cap=(90+60*lvl('gabel'))*DT;
 let left=cap;
 S.orders.sort((a,b)=>a.due-b.due);
 let trucks=0;
 for(const o of S.orders){
  if(left<=0.01)break;
  const s=S.stock[o.rec];
  if(!s||s.m3<1||s.q<o.minq)continue;
  const take=Math.min(left,s.m3,o.left);
  s.m3-=take;o.left-=take;left-=take;trucks+=take/TRUCK_M3;o.q=s.q;
  if(s.m3<0.5)delete S.stock[o.rec];
 }
 S.load.trucks=trucks;S.load.m3=cap-left;
 for(const o of S.orders)if(o.left<=0.01&&!o.done){
  o.done=true;const v=o.m3*o.price*pm(o.q||0.9)/0.95;earn(v);S.stats.deliv++;
  const early=o.due-day()>=2;S.rep=clamp(S.rep+(early?2:1),0,100);
  alarm(`✅ ${o.cn}: ${nf(o.m3)} m³ geliefert – ${eur(v)}`,'good');
 }
 S.orders=S.orders.filter(o=>!o.done);
 setSt('lager',stockVol()/stockCap()>0.92?'bad':stockVol()/stockCap()>0.75?'wait':'ok');
 setSt('lkw',left<cap-0.5?'ok':'wait');
 // Spot-Verkauf bei fast vollem Lager
 if(stockVol()>stockCap()*0.88){
  for(const k of Object.keys(S.stock)){
   const s=S.stock[k];const res=S.orders.filter(o=>o.rec==k).reduce((a,o)=>a+o.left,0);
   const free=s.m3-res;if(free>40){const sell=Math.min(free,300);const v=sell*spot(+k,s.q);s.m3-=sell;earn(v);alarm(`Spotverkauf ${nf(sell)} m³ (Lager voll): ${eur(v)}`,'warn');break;}}
 }
}
const spot=(rec,q)=>REC[rec].price*pm(q)*S.mk.idx[rec]*certMult()*S.mk.bm*0.85;
function waterStep(steamT,pSteam,_,dt){
 const w=S.eva;
 // Eindampfanlage (GEA): Presswasser B01 → Dekanter → Fallstrom-Verdampfer/Brüdenverdichter → Kondensat + Konzentrat
 let evSt='off';
 const capEv=(12+2*lvl('eva'))*(1-w.foul/100*0.5);
 if(w.cip>0){w.cip--;evSt='wait';if(w.cip===0)w.foul=3;}
 else if(w.on&&S.down.eva<=0){
  const x=Math.min(S.B01,capEv*dt,(20-S.B03)/0.029);
  if(x>0.05){
   S.B01-=x;S.B07+=x*0.97;S.B03+=x*0.029;cost('el',x*14*S.mk.el);
   w.foul=Math.min(100,w.foul+0.14*x/6);evSt='ok';
   if(S.B03>=19.5){evSt='full';}
  }else evSt=S.B01<=0.05?'wait':'full';
 }
 if(w.foul>92&&!lvl('cip')){evSt='bad';}
 if(lvl('cip')&&w.foul>70&&w.cip<=0){w.cip=4;cost('chem',6000);alarm('CIP-Reinigung Eindampfanlage gestartet (automatisch).','');}
 if(S.B03>0){const burn=Math.min(S.B03,0.4*dt/0.9);if(S.B.state==='run'){S.B03-=burn;}}
 if(S.B01>250){const dump=S.B01-250;S.B01=250;cost('water',dump*28);alarm('Presswasser-Vorlage B01 übergelaufen → Abwasser '+eur(dump*28),'bad');}
 setSt('eva',evSt);setSt('dekanter',evSt==='ok'?'ok':evSt);
 // Wasseraufbereitung (Umkehrosmose) & Speisewassertank B07
 let used=steamT*dt+pSteam+0.05*(S.B.steamTh||0)*dt+(S.c.blow/100)*(S.B.steamTh||0)*dt;
 S.B07=Math.max(0,S.B07-used);
 const ro=S.ro;let roSt='off';
 const capRo=(12+4*lvl('ro'))*(1-ro.foul/100*0.45);
 if(ro.cip>0){ro.cip--;roSt='wait';if(ro.cip===0)ro.foul=3;}
 else if(ro.on){
  const want=clamp(0.75*250-S.B07,0,capRo*dt);
  if(want>0.05){S.B07+=want;cost('water',want*(2.4+ro.foul*0.01));ro.foul=Math.min(100,ro.foul+0.12*want/6);roSt='ok';}else roSt='wait';
 }
 if(lvl('cip')&&ro.foul>75&&ro.cip<=0){ro.cip=3;cost('chem',3000);}
 setSt('ro',roSt);
 S.B07=Math.min(250,S.B07);
 const kcT=506/S.c.blow*(1+ro.foul/60);
 S.kc+=(kcT-S.kc)*0.2;
 if(S.kc>600)S.cond.grate=Math.max(0,S.cond.grate-0.1);
}
function boilerStep(){
 const B=S.B,c=S.c,dt=DT;
 B.maxLoad=1;if(B.auth>0)B.maxLoad=Math.min(B.maxLoad,0.6);if(B.hyd>0){B.hyd--;B.maxLoad=Math.min(B.maxLoad,0.6);}
 if(B.ash>=78)B.maxLoad=Math.min(B.maxLoad,0.5);
 if(S.cond.bags<=0)B.maxLoad=Math.min(B.maxLoad,0.5);
 if(B.down>0){B.down--;B.state='down';S.p=Math.max(8,S.p-0.8);B.steamMW=0;B.steamTh=0;setSt('kessel','bad');setSt('rost','bad');if(B.down===0){B.state='run';cost('gas',1200);alarm('🔥 Kessel nach Zündbrenner-Anfahrt (Erdgas) wieder in Betrieb.','good');}return;}
 B.state='run';
 const dLoadPrev=B.load;
 if(B.auto)B.load+=clamp((20-S.p)*0.05,-0.05,0.05);else B.load+=clamp(c.load/100-B.load,-0.08,0.08);
 B.load=clamp(B.load,0.3,B.maxLoad);
 const dLoad=B.load-dLoadPrev;
 const MWf=B.load*23.1;
 // Brennstoffmischung
 const fibMW=Math.min(c.fiberMW,S.rejects*17/3.6/DT*0.9,MWf*0.5)*(S.rejMode==='fuel'?1:0);
 const solMW=Math.max(0,MWf-fibMW);
 const a=c.alt/100,g=c.gruen/100,ue=Math.min(0.10,S.fuel.ueber/Math.max(1,fuelTotal())*1.5);
 const shares={alt:a,gruen:g,ueber:ue,rest:Math.max(0,1-a-g-ue)};
 let lhvMix=0;for(const t in shares)lhvMix+=shares[t]*FUEL[t].lhv;
 let tNeed=Math.min(12,solMW*3.6/Math.max(4,lhvMix))*dt;        // t je Tick (Einschieber max. 12 t/h)
 let burn={},energy=0,mass=0,comp={N:0,Cl:0,S:0,ash:0,moist:0};
 for(const t in shares){const want=tNeed*shares[t];const m=Math.min(want,S.fuel[t]);burn[t]=m;S.fuel[t]-=m;mass+=m;energy+=m*FUEL[t].lhv/3.6/dt;
  const f=FUEL[t];comp.N+=m*f.N;comp.Cl+=m*f.Cl;comp.S+=m*f.S;comp.moist+=m*f.moist;comp.ash+=m*(1-f.moist/100)*f.ash/100;}
 // Ersatz aus anderen Brennstoffen, falls ein Typ leer ist
 let deficit=tNeed-mass;
 for(const t of ['rest','ueber','gruen','alt']){if(deficit<=0.001)break;const m=Math.min(deficit,S.fuel[t]);if(m>0){S.fuel[t]-=m;burn[t]=(burn[t]||0)+m;mass+=m;deficit-=m;energy+=m*FUEL[t].lhv/3.6/dt;const f=FUEL[t];comp.N+=m*f.N;comp.Cl+=m*f.Cl;comp.S+=m*f.S;comp.moist+=m*f.moist;comp.ash+=m*(1-f.moist/100)*f.ash/100;}}
 const ashAdd=comp.ash;
 if(mass>0){comp.N/=mass;comp.Cl/=mass;comp.S/=mass;comp.moist/=mass;}else{comp={N:0.9,Cl:0.05,S:0.05,ash:0,moist:37.5};}
 let fibBurn=0;if(fibMW>0){fibBurn=Math.min(S.rejects,fibMW*3.6/17*dt);S.rejects-=fibBurn;energy+=fibBurn*17/3.6/dt;}
 B.ash+=ashAdd+fibBurn*0.009;B.fuelTh=mass/dt;
 // Verschmutzung
 B.foul=Math.min(100,B.foul+0.28+comp.Cl*4+ashAdd*0.2);
 if(lvl('russ')&&B.foul>60){B.foul=12;cost('maint',300);}
 const effO2=1-(c.o2-7)*0.012,effF=1-B.foul/100*0.14;
 const MWs=energy*0.99*effO2*effF*(1-c.blow/100*0.4);
 B.steamMW=MWs;B.steamTh=MWs*1.372;
 // Druck
 const dem=S.dem.proc+S.dem.dry+S.dem.ww;
 S.p+=(MWs-dem)*0.2;
 if(S.p>24){S.p=23.5;if(rnd()<0.2)alarm('📣 Sicherheitsventil bläst ab (Überdruck).','warn');}
 if(S.p>25.5){B.down=8;B.state='down';S.stats.trips++;alarm('⛔ Kessel-Notabschaltung (Überdruck)! Wiederanfahrt mit Erdgas.','bad');}
 if(S.B07<2&&rnd()<0.5){B.down=8;S.stats.trips++;alarm('⛔ Kessel: Speisewassermangel – Notabschaltung!','bad');}
 S.p=clamp(S.p,8,26);
 // Wärmenetz (Verkauf) – nur wenn Überschuss
 const wwMW=Math.max(0,Math.min(S.dem.ww,MWs-S.dem.proc-S.dem.dry));
 if(wwMW>0)earn(wwMW*dt*32);
 // Emissionen
 let nox=(70+110*comp.N)*(1+(c.o2-8.5)*0.02);
 if(lvl('noxctl')){const est=nox*(1-0.62*Math.min(1,c.urea/60));c.urea=clamp(c.urea+clamp((est-110)*0.12,-6,6),0,70);}
 const red=0.62*Math.min(1,c.urea/60)*(B.load<0.4?0.7:1);
 const em={nox:nox*(1-red),nh3:Math.max(0,c.urea-52)*0.75+(c.urea>0?2:0)};
 em.co=35+70*Math.pow(Math.max(0,7.8-c.o2),1.2)+(comp.moist>45?35:0)+(Math.abs(dLoad)>0.04?30:0)+(B.load<0.4?25:0)+(B.foul>80?15:0);
 em.hcl=comp.Cl*600*(1-0.9*c.bic/100);em.sox=comp.S*1500*(1-0.85*c.bic/100);
 em.dust=3+(100-S.cond.bags)*0.12+(fibBurn>0?3:0);
 S.em=em;
 cost('chem',(c.urea*1.5+c.bic*2.5)*dt);
 let bad=false;for(const k in LIM)if(em[k]>LIM[k])bad=true;
 if(bad){S.emDay++;cost('fine',500);S.rep=Math.max(0,S.rep-0.1);if(S.emDay===1||S.emDay%6===0)alarm('📛 Emissionsgrenzwert überschritten! ('+Object.keys(LIM).filter(k=>em[k]>LIM[k]).map(k=>LIMN[k]).join(', ')+')','bad');
  if(S.emDay>=10&&!B.auth){B.auth=2;alarm('📛 Behördenauflage: Feuerleistung auf 60 % begrenzt (2 Tage).','bad');}}
 S.cond.bags=Math.max(0,S.cond.bags-0.04*(lvl('bags')?0.5:1)*(1+(S.em.hcl>30?0.5:0)));
 S.cond.grate=Math.max(0,S.cond.grate-0.02);
 if(S.cond.grate<20&&rnd()<0.03){B.hyd=6;alarm('⚠ Brennstoffeinschieber/Rost hakt – Feuerleistung 6 h auf 60 %.','warn');}
 // Ascheverladung
 if(lvl('aschev')&&B.ash>40)ashLoad();
 setSt('kessel',S.p>24||S.p<14?'bad':'ok');setSt('rost',mass<tNeed*0.8?'wait':'ok');
 setSt('sncr',em.nox>LIM.nox||em.nh3>LIM.nh3?'bad':'ok');setSt('gfilter',S.cond.bags<25||em.dust>LIM.dust?'bad':'ok');
 setSt('asche',B.ash>70?'bad':B.ash>50?'wait':'ok');
 S.comp=comp;
}
function ashLoad(){const t=S.B.ash;cost('other',t*95);S.B.ash=0;}
function maintenanceStep(){
 if(lvl('maint')){
  const m=S.cond;
  const fix=(key,costv)=>{if(m[key]<35){m[key]=100;cost('maint',costv);}};
  fix('ref',30000);fix('press',45000);fix('saw',9000);fix('prof',11000);fix('grate',70000);fix('bags',50000);
  cost('maint',160);
 }
 if(S.eva.foul>96&&!lvl('cip')){S.eva.on=true;}
}
function events(){
 if(S.estop)return;
 const r=rnd();
 if(r<0.0016){S.estop=true;S.estopT=S.t;S.speed=Math.min(S.speed,1);alarm('⚡ Netzstörung – NOT-HALT! Neustart-Verriegelung aktiv: Neustart mit START.','bad');}
 else if(r<0.0034){S.filt[Math.floor(rnd()*4)]=95;alarm('🌀 Filter: Abreinigungsventil klemmt – Druckverlust steigt.','warn');}
 else if(r<0.005){S.cond.bags=Math.max(0,S.cond.bags-22);alarm('🧵 Gewebefilter: Schlauchriss – Staubemission steigt.','bad');}
 else if(r<0.0062){S.B.auth=0;if(S.em.nox>LIM.nox*0.8||S.em.co>LIM.co*0.8||S.em.nh3>LIM.nh3*0.8||S.em.hcl>LIM.hcl*0.8){cost('fine',25000);S.stats.fines++;alarm('📋 Behörden-Emissionsmessung: Werte zu nah am Limit – Auflage 25.000 €.','bad');}else alarm('📋 Behördliche Emissionsmessung bestanden.','good');}
}
function endOfDay(){
 const d=S.today;
 const over=22000+(lvl('maint')?0:0)+lvl('lager')*400;          // Kapitaldienst/Gemeinkosten
 cost('other',over);
 if(S.B.ash>0&&!lvl('aschev')&&S.B.ash>60){}
 const prof=d.rev-d.wood-d.fuel-d.glue-d.el-d.gas-d.chem-d.wages-d.maint-d.fine-d.water-d.other;
 S.stats.days.push({d:day()-1,p:prof,rev:d.rev});if(S.stats.days.length>30)S.stats.days.shift();
 S.today={rev:0,wood:0,fuel:0,glue:0,el:0,gas:0,chem:0,wages:0,maint:0,fine:0,water:0,other:0};
 if(S.B.auth>0)S.B.auth--;S.emDay=0;
 const m=S.mk;
 m.wood=clamp(m.wood*(1+(rnd()-0.5)*0.05)+(1-m.wood)*0.06,0.85,1.4);
 for(let i=0;i<4;i++)m.idx[i]=clamp(m.idx[i]*(1+(rnd()-0.5)*0.07)+(1-m.idx[i])*0.1,0.8,1.25);
 if(m.bmU&&day()>m.bmU){m.bm=1;m.bmU=0;}
 if(rnd()<0.08&&!m.bmU){m.bm=1.15;m.bmU=day()+8;alarm('🏠 Sanierungsförderung: 8 Tage +15 % Nachfrage & Preise.','good');genOrders(2);}
 // Aufträge
 S.orders=S.orders.filter(o=>{if(day()>o.due){const pen=o.left*o.price*0.1;cost('fine',pen);S.rep=Math.max(0,S.rep-3);S.stats.late++;alarm(`❌ Auftrag ${o.cn} verfallen: ${eur(pen)} Vertragsstrafe.`,'bad');return false;}return true;});
 genOrders(rnd()<0.5?3:2);
 if(S.money<-1500000)bankrupt();
}
function genOrders(n){
 const max=5+Math.floor(S.rep/15);
 for(let i=0;i<n&&S.orders.length<max;i++){
  const ks=Object.keys(CUST).filter(k=>S.rep>=CUST[k].rep&&(!CUST[k].epd||lvl('epd')));
  const ck=pick(ks),c=CUST[ck];
  const un=[0,1,2,3].filter(i=>S.unlocked[i]);const rec=pick(un);
  const m3=Math.round((c.q[0]+rnd()*(c.q[1]-c.q[0])))*TRUCK_M3;
  const price=REC[rec].price*c.m*1.1*certMult()*S.mk.bm;
  S.orders.push({id:S.nextId++,ck,cn:c.n,ic:c.ic,rec,m3,left:m3,price,due:day()+Math.round(c.due[0]+rnd()*(c.due[1]-c.due[0])),minq:c.minq});
 }
}
function bankrupt(){S.speed=0;showModal(`<h1>💸 Insolvenz</h1><p>Das Werk ist über −1,5 Mio. € im Minus. Beim nächsten Mal: Energiekosten, Emissionen und Auslastung im Blick behalten.</p><button class="btn" onclick="wipe()">Neues Spiel</button>`);}
