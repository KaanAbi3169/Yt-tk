'use strict';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rnd=Math.random;
const SUF=['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc'];
function fmt(n){if(!isFinite(n))return '∞';if(n<1000)return n<10?n.toFixed(2).replace('.',','):n<100?n.toFixed(1).replace('.',','):String(Math.floor(n));
 const e=Math.floor(Math.log10(n)/3);if(e>=SUF.length)return n.toExponential(2).replace('.',',').replace('e+','e');const v=n/Math.pow(10,e*3);return v.toFixed(v<10?2:v<100?1:0).replace('.',',')+' '+SUF[e];}
const eur=n=>fmt(n)+' €';
const nf0=x=>String(Math.round(x));
/* ---------- Anlagentypen (nach dem echten Werk) ---------- */
const TYPES=[
 {id:'annahme',n:'Hackschnitzel-Annahme',build:0,upg:20,val:3,prod:'Hackschnitzel',slot:5,max:3,d:'LKW liefern Hackschnitzel. Walzensieb trennt Überlauf, Silos 1–3 puffern das Holz (Rinde < 0,5 %). Ein Förderband bringt die Schnitzel zum Refiner.'},
 {id:'brennstoff',n:'Brennstoff-Annahme',build:600,upg:25,val:0,slot:11,max:3,d:'LKW liefern Altholz, Rinde und Grünschnitt. Ein Schubboden-Bunker beschickt die Rostfeuerung der Energieanlage.'},
 {id:'energie',n:'Energieanlage (Rostfeuerung)',build:4e3,upg:40,val:0,slot:10,max:3,fp:[1,2],d:'Aus Brennstoff entsteht Feuer, daraus Dampf (31,7 t/h, 20 bar) für Refiner, Trockner und Dampfpresse. Filter, SNCR und Schornstein reinigen das Rauchgas.'},
 {id:'refiner',n:'Druckzerfaserung (Refiner)',build:6e4,upg:300,val:14,prod:'Fasern',slot:4,max:4,d:'Vordämpfen, Kochen unter Druck (ca. 4 min) und Mahlen im Einscheibenrefiner (bis 1.600 kW, 3–10 t Faser/h). Eine Blowline fördert die Fasern zum Trockner.'},
 {id:'trockner',n:'Faser-Trockner',build:8e5,upg:3e3,val:50,prod:'Trockenfasern',slot:3,max:4,d:'Rohrstromtrockner (ca. 10,3 MW Wärme) trocknet die Fasern pneumatisch auf wenige Prozent Restfeuchte, Zyklone scheiden sie ab.'},
 {id:'evojet',n:'Beleimungsaggregat & Faserbunker',build:6e6,upg:2.5e4,val:110,prod:'Beleimte Fasern',slot:2,max:3,d:'Getrocknete Fasern gehen in den Faserbunker, dann in die Beleimungsaggregat-Anlage: Dosierung und feine Beleimung per Düsen, Förderung durch Rohre (Blowline).'},
 {id:'form',n:'Formstation, Faserbunker & Vorpresse',build:6e7,upg:2e5,val:240,prod:'Fasermatte',slot:1,max:3,d:'Faserbunker der Vorpresse, Streuköpfe formen die Matte auf dem Band. Sensoren prüfen Flächengewicht und Fremdkörper, die Vorpresse verdichtet vor.'},
 {id:'presse',n:'Dampfpresse',build:8e8,upg:2e6,val:800,prod:'Rohplatten',slot:0,max:3,d:'Presst und härtet die Matte mit Prozessdampf. Je nach Produkt wird die Platte anschließend mit Latex besprüht.'},
 {id:'wasser',n:'Eindampfanlage & Wasser (GEA)',build:6e9,upg:1.5e7,val:0,slot:9,max:3,d:'Presswasser wird eingedampft: Kondensat für den Prozessdampf, Konzentrat zum Kessel. Dazu Umkehrosmose.'},
 {id:'saege',n:'Diagonalsäge',build:8e9,upg:6e7,val:1800,prod:'Zugeschnittene Platten',slot:6,max:3,d:'Schneidet die laufende Platte auf Länge, ein Lasersensor prüft das Maß.'},
 {id:'profil',n:'Profilierung',build:6e10,upg:4e8,val:3500,prod:'Profilierte Platten',slot:12,max:3,d:'Fräst je nach Produkt Nut & Feder oder lässt die Platte glatt. Eine Kamera prüft das Profil.'},
 {id:'verpack',n:'Verpackung & Palettierung',build:4e11,upg:3e9,val:6500,prod:'Verpackte Paletten',slot:18,max:3,fp:[2,1],d:'Roboter stapeln die Platten auf Paletten, Kantenschutz und Packband sichern sie, danach folgt der Palettenfolierer.'},
 {id:'lager',n:'Fertigwarenlager',build:3e12,upg:2e10,val:12000,prod:'Lagerware',slot:24,max:4,fp:[2,1],d:'Hochregal- und Blocklager für fertige Paletten. Von hier werden die Platten an Kunden verladen.'}];
const ORDER=['annahme','brennstoff','energie','refiner','trockner','evojet','form','presse','wasser','saege','profil','verpack','lager'];
const PRODCHAIN=['annahme','refiner','trockner','evojet','form','presse','saege','profil','verpack','lager'];
const SUPPORT=['brennstoff','energie','wasser'];
const TI=Object.fromEntries(TYPES.map((s,i)=>[s.id,i]));
const IDX=TI;                                   // Alias: Typ-Index
const MS=[[10,2],[25,2],[50,2],[100,2],[200,3],[350,3],[500,4],[700,4],[1000,5]];
const G_UP=1.085;
const LVCAP=[25,50,100,200,350,600,1000];
const BT=[0,20,60,180,600,1800,4800,10800,18000,28800,43200,64800,86400];   // Bauzeit je Typ in ORDER-Reihenfolge (s)
const MODT=[90,600,2400,7200,18000,43200];
const INC_SCALE=0.35;
/* Raster: 6 Spalten × 5 Reihen, Abstand 13 */
const PITCH=13,SLOTS=[];for(let r=0;r<5;r++)for(let c=0;c<6;c++)SLOTS.push([(c-2.5)*PITCH,(r-2)*PITCH]);
const RES=[
 {id:'price',n:'Verkaufsverhandlung',d:'+12 % Verkaufspreise je Stufe',max:30,c:l=>6e3*Math.pow(3.1,l),t:l=>45*Math.pow(1.55,l)},
 {id:'flow',n:'Prozessoptimierung',d:'+8 % Kapazität aller Anlagen je Stufe',max:30,c:l=>2.5e4*Math.pow(3.3,l),t:l=>70*Math.pow(1.55,l)},
 {id:'stock',n:'Lagerkapazität',d:'Die Kasse fasst +50 % mehr (längerer Füllzyklus, größere Auszahlung)',max:8,c:l=>1e4*Math.pow(4.2,l),t:l=>60*Math.pow(1.9,l)},
 {id:'auto',n:'Instandhaltungsteam',d:'Störungen werden automatisch behoben',max:1,c:l=>1.5e6,t:l=>1500},
 {id:'ord',n:'Vertriebsnetz',d:'Mehr und besser bezahlte Kundenaufträge je Stufe',max:10,c:l=>8e5*Math.pow(4,l),t:l=>400*Math.pow(1.9,l)},
 {id:'fsc',n:'FSC/PEFC-Zertifikat',d:'+15 % Einnahmen',max:1,c:l=>6e6,t:l=>2400},
 {id:'nat',n:'natureplus-Zeichen',d:'+25 % Einnahmen',max:1,c:l=>4e10,t:l=>21600},
 {id:'epd',n:'EPD (Umweltdeklaration)',d:'+40 % Einnahmen',max:1,c:l=>9e12,t:l=>64800},
 {id:'eff',n:'Energieeffizienz',d:'−6 % Betriebskosten je Stufe',max:8,c:l=>5e4*Math.pow(3.4,l),t:l=>90*Math.pow(1.6,l),req:['flow',2]},
 {id:'rel',n:'Vorausschauende Wartung',d:'Störungen treten 12 % seltener auf je Stufe',max:6,c:l=>2e5*Math.pow(3.6,l),t:l=>150*Math.pow(1.65,l),req:['auto',1]},
 {id:'trk',n:'Rahmenverträge Spedition',d:'−8 % Kosten für LKW-Upgrades je Stufe',max:6,c:l=>1e5*Math.pow(3.5,l),t:l=>120*Math.pow(1.6,l),req:['price',2]},
 {id:'qlab',n:'Qualitätslabor',d:'+3 % Einnahmen je Stufe (bessere Platten)',max:8,c:l=>4e5*Math.pow(3.8,l),t:l=>200*Math.pow(1.7,l),req:['flow',4]},
 {id:'stf',n:'Personalentwicklung',d:'−5 % Lohnkosten je Stufe',max:6,c:l=>3e5*Math.pow(3.4,l),t:l=>180*Math.pow(1.6,l),req:['ord',1]},
 {id:'cash',n:'Kassenautomatik',d:'Die Kasse zahlt automatisch aus, sobald sie voll ist (keine verlorenen Einnahmen)',max:1,c:l=>3e5,t:l=>600,req:['stock',2]},
 {id:'mkt',n:'Marktzugang Hackschnitzel',d:'+6 % Verkaufspreis für Hackschnitzel je Stufe',max:6,c:l=>2e5*Math.pow(3.3,l),t:l=>150*Math.pow(1.6,l),req:['price',3]}];
const resLocked=r=>r.req&&rl(r.req[0])<r.req[1];
/* ---------- Zustand ---------- */
const KEY='lignatherm_idle_v4';
let S=null,CLOCK=null,OFFS=0;   // OFFS: Spielzeit-Versatz (Pause/2×/4×), siehe Zeitsystem in extra.js
const now=()=>CLOCK!==null?CLOCK:Date.now()+OFFS;
function mkFleet(){return {vol:0,spd:0,drv:1,park:0,d:[]};}
function mkUnit(t,slot,lv,bt){const o={t,slot,lv,wk:0,ct:0,br:0,bt:bt||0,ut:0,rot:0,stored:false};if(TYPES[t]&&TYPES[t].fp)o.fit=1;return o;}
function newState(keep){
 const t=now();
 const s={v:4,saved:t,money:150,mstart:150,pot:0,run:0,total:0,u:[mkUnit(0,TYPES[0].slot,1,0)],
  res:{},rq:[],aktien:0,rep:0,boostUntil:0,boostCd:0,buyMul:1,goals:{},mute:false,nextBreak:t+80000,nextBonus:t+60000,
  offers:[],orders:[],nextOffer:t+120000,ev:null,nextEv:t+480000,stats:{orders:0,fails:0,collects:0,spent:0},
  land:0,parts:3,loan:0,hist:[],histT:0,layouts:[],theme:0,pl:0,sp:0,sk:{},staff:[],apps:[],pt:0,slotsX:{},autoRenew:false,mode:'normal',trade:{seller:0,mkt:0,auto:false,sold:0,rev:0},cp:1,sil:{chips:-1,fuel:-1},halt:{chips:false,fuel:false},fleet:{chips:mkFleet(),fuel:mkFleet()}};
 if(keep){s.res=keep.res;s.aktien=keep.aktien;s.total=keep.total;s.goals=keep.goals;s.mute=keep.mute;s.rep=keep.rep||0;s.stats=keep.stats||s.stats;s.theme=keep.theme||0;s.world=keep.world||0;s.pl=keep.pl||0;s.sp=keep.sp||0;s.sk=keep.sk||{};s.aw=keep.aw||{};if(keep.staff)s.staff=keep.staff;s.money=150+skv('cash');s.mstart=s.money;s.mig5=1;s.layouts=keep.layouts||[];if(keep.i4){const d=I4_DEF();s.i4=Object.assign(d,{hist:keep.i4.hist||[],cert:keep.i4.cert||{},al:keep.i4.al||1,dep:keep.i4.dep||{},rs:keep.i4.rs||d.rs,mk:0});}}
 return s;}
/* Zustand prüfen/reparieren (Laden, Import, Wiederherstellung): keine NaN/Infinity, Level passend zur Ausbaustufe */
function sanitizeState(){owedInit();i4Sanitize();
 /* Grundstruktur reparieren (manipulierte/unvollständige Spielstände): Statistik, Fuhrpark, Silo */
 if(!S.stats||typeof S.stats!=='object'||Array.isArray(S.stats))S.stats={};
 for(const k of ['orders','fails','collects','spent']){if(!Number.isFinite(S.stats[k]))S.stats[k]=0;}
 if(!S.fleet||typeof S.fleet!=='object'||Array.isArray(S.fleet))S.fleet={};
 for(const k of ['chips','fuel']){let f=S.fleet[k];if(!f||typeof f!=='object'||Array.isArray(f))f=S.fleet[k]=mkFleet();
  for(const q of ['vol','spd','park'])f[q]=Math.max(0,Math.min(60,Math.floor(Number.isFinite(f[q])?f[q]:0)));
  f.drv=Math.max(1,Math.min(40,Math.floor(Number.isFinite(f.drv)?f.drv:1)));
  f.d=Array.isArray(f.d)?f.d.filter(x=>x&&typeof x==='object').slice(0,60):[];}
 if(!S.sil||typeof S.sil!=='object'||Array.isArray(S.sil))S.sil={};
 for(const k of ['goals','res','sk','slotsX','trade']){if(!S[k]||typeof S[k]!=='object'||Array.isArray(S[k]))S[k]={};}
 for(const k of ['hist','layouts','apps','apq','orders','offers'])if(!Array.isArray(S[k]))S[k]=[];
 S.rep=Number.isFinite(S.rep)?S.rep:0;
 S.layouts=S.layouts.filter(L=>L&&typeof L==='object'&&L.m&&typeof L.m==='object'&&!Array.isArray(L.m)).slice(0,5).map(L=>({n:String(L.n==null?'Layout':L.n).slice(0,40),m:Object.fromEntries(Object.entries(L.m).filter(([i,v])=>/^\d+$/.test(i)&&Array.isArray(v)&&Number.isFinite(v[0])&&Number.isFinite(v[1])).slice(0,40))}));
if(S.autoCollect==null)S.autoCollect=1;const fin=(v,d)=>Number.isFinite(v)?v:d;
 ppInit();
 if(!S.ordV){S.offers=[];S.orders=[];S.ordV=2;}
 if(!S.mig5){S.sp=(S.sp||0)+Math.min(10,Math.floor(Math.sqrt(S.aktien||0)));S.mig5=1;}
 S.money=Math.max(0,fin(S.money,0));if(!S.apq)S.apq=[];S.pot=Math.max(0,fin(S.pot,0));S.run=fin(S.run,0);S.total=fin(S.total,0);S.loan=Math.max(0,fin(S.loan,0));S.aktien=Math.max(0,fin(S.aktien,0));S.parts=Math.max(0,fin(S.parts,0));
 if(!Array.isArray(S.u)||!S.u.length)S.u=[mkUnit(0,TYPES[0].slot,1,0)];
 const seen=new Set();
 for(const u of S.u){u.lv=Math.max(0,Math.floor(fin(u.lv,1)));u.ct=Math.max(0,Math.min(LVCAP.length-1,Math.floor(fin(u.ct,0))));
  if(u.lv>LVCAP[u.ct]){const k=LVCAP.findIndex(c=>c>=u.lv);u.ct=k<0?LVCAP.length-1:k;u.lv=Math.min(u.lv,LVCAP[u.ct]);}
  u.wk=Math.max(0,Math.min(5,Math.floor(fin(u.wk,0))));u.br=u.br?1:0;if(u.br&&!u.fault)u.fault=mkFault(S.u.indexOf(u));if(!u.br)u.fault=null;u.wr=Math.max(0,Math.min(1,fin(u.wr,0)));u.rp=Math.max(0,Math.min(1,fin(u.rp,0)));u.rot=((Math.floor(fin(u.rot,0))%5)+5)%5;u.bt=fin(u.bt,0);u.ut=fin(u.ut,0);
  if(!u.stored){if(!(u.slot>=0&&u.slot<SLOTS.length)||seen.has(u.slot)){const k=SLOTS.findIndex((_,j)=>!seen.has(j)&&!S.u.some(x=>x!==u&&!x.stored&&x.slot===j));u.slot=k;}seen.add(u.slot);}
  if(u.fit!==0&&u.fit!==1)u.fit=TYPES[u.t]&&TYPES[u.t].fp?1:0;}
 {const used=new Set();for(const u of S.u)if(!u.stored&&u.slot>=0)used.add(u.slot);
  for(const u of S.u){if(u.stored||!(u.slot>=0))continue;const fp=TYPES[u.t]&&TYPES[u.t].fp;if(!fp){u.fit=0;continue;}
   const cs=u.fit===0?null:footCells(u.slot,u.rot||0,fp);let clash=!cs;if(cs)for(let n=1;n<cs.length;n++)if(used.has(cs[n]))clash=true;
   if(clash){u.fit=0;continue;}u.fit=1;for(let n=1;n<cs.length;n++)used.add(cs[n]);}}
 for(const k of KINDS){if(!Number.isFinite(S.sil[k]))S.sil[k]=-1;else if(S.sil[k]>=0)S.sil[k]=Math.min(S.sil[k],siloCap(k));}
 S.fgLv=Math.max(0,Math.min(5,Math.floor(Number.isFinite(S.fgLv)?S.fgLv:0)));
 S.fgFree=Math.max(0,Number.isFinite(S.fgFree)?S.fgFree:0);S.fgFreeVal=Math.max(0,Number.isFinite(S.fgFreeVal)?S.fgFreeVal:0);
 if(!(S.fgFree>0)){S.fgFree=0;S.fgFreeVal=0;}else{const c=fgCap();if(S.fgFree>c&&c>0){S.fgFreeVal*=c/S.fgFree;S.fgFree=c;}}
 S.bn=Math.max(0,Math.floor(Number.isFinite(S.bn)?S.bn:0));
 if(!S.fgTruck||typeof S.fgTruck!=='object'||Array.isArray(S.fgTruck)||!Number.isFinite(+S.fgTruck.eta))S.fgTruck=null;
 else{S.fgTruck.eta=+S.fgTruck.eta;S.fgTruck.t0=Number.isFinite(+S.fgTruck.t0)?+S.fgTruck.t0:S.fgTruck.eta-pickupDelay()*1000;S.fgTruck.bn=Math.max(0,Math.floor(+S.fgTruck.bn)||0);}
 if(!S.fgB||typeof S.fgB!=='object'||Array.isArray(S.fgB)||!(+S.fgB.qty>0))S.fgB=null;
 else S.fgB={bn:Math.max(0,Math.floor(+S.fgB.bn)||0),qty:Math.max(0,+S.fgB.qty||0),qs:Math.max(0,+S.fgB.qs||0),why:String(S.fgB.why||'').slice(0,80)};
 if(!Array.isArray(S.blog))S.blog=[];
 S.blog=S.blog.filter(b=>b&&typeof b==='object'&&!Array.isArray(b)).slice(0,12).map(b=>({bn:Math.max(0,Math.floor(+b.bn)||0),cust:String(b.cust==null?'':b.cust).slice(0,40),q:Number.isFinite(+b.q)?+b.q:0,minq:Number.isFinite(+b.minq)?+b.minq:0,amt:Number.isFinite(+b.amt)?+b.amt:0,bad:b.bad?1:0,why:String(b.why||'').slice(0,80),free:b.free?1:0}));
 if(!S.staff)S.staff=[];S.staff=S.staff.filter(e=>e&&typeof e==='object');
 for(const e of S.staff){const fn=(k,d,lo,hi)=>{e[k]=Math.max(lo,Math.min(hi,Number.isFinite(e[k])?e[k]:d));};
  if(typeof e.name!=='string')e.name='Mitarbeiter';e.name=e.name.slice(0,40);if(!ROLES[e.role])e.role='operator';
  fn('morale',70,0,100);fn('lvl',1,1,50);fn('speed',1,.2,5);fn('quality',1,.2,5);fn('reliab',1,.2,5);fn('learn',1,.2,5);fn('wm',1,.2,10);fn('xp',0,0,1e9);fn('hue',0,0,360);fn('absent',0,0,1e7);fn('rest',0,0,1e4);fn('end',0,0,1e12);fn('low',0,0,1e9);fn('bonusAt',0,0,1e12);
  if(e.unit!=null&&e.unit>=0&&!S.u[e.unit])e.unit=-1;if(!Number.isFinite(e.unit))e.unit=-1;}}
/* Einheiten (Units) */
const TY=i=>TYPES[S.u[i].t];
const unitsOf=t=>{const a=[];for(let i=0;i<S.u.length;i++)if(S.u[i].t===t)a.push(i);return a;};
const constructing=i=>S.u[i].bt>now();
const modernizing=i=>S.u[i].ut>now();
const built=i=>S.u[i].lv>0&&!constructing(i)&&!S.u[i].stored;
const firstBuilt=t=>S.u.findIndex((u,i)=>u.t===t&&built(i));
const firstUnit=t=>S.u.findIndex(u=>u.t===t);
const typeBuilt=t=>S.u.some((u,i)=>u.t===t&&built(i));
const typeHas=t=>S.u.some(u=>u.t===t);
const rl=id=>S.res[id]||0;
const tierOf=L=>L<5?0:L<12?1:L<25?2:L<50?3:L<100?4:L<200?5:6;
function msMult(L){let m=1;for(const [l,f] of MS)if(L>=l)m*=f;return m;}
const lvCap=i=>LVCAP[S.u[i].ct];
const MODES={eco:{n:'Eco',cap:.7,opex:.05,wear:.6,d:'Weniger Leistung, kaum Energiekosten, seltener Störungen.'},normal:{n:'Normal',cap:1,opex:.10,wear:1,d:'Ausgewogener Betrieb.'},full:{n:'Volllast',cap:1.25,opex:.18,wear:1.6,d:'+25 % Leistung, deutlich höhere Energiekosten, mehr Störungen.'},over:{n:'Überlast',cap:1.5,opex:.30,wear:3,d:'+50 % Leistung, sehr hohe Energiekosten, viele Störungen.'}};
const modeM=()=>MODES[S.mode]||MODES.normal;
function setMode(m){if(!MODES[m])return;S.mode=m;dirty();SFX.up();toast('Betriebsmodus: '+MODES[m].n);render(true);}
function cap(i){if(!built(i))return 0;const u=S.u[i],L=u.lv;let c=L*msMult(L)*(1+opBonus(i))*techBonus()*(1+0.08*rl('flow'))*modeM().cap;if(u.br)c*=0.3;if(modernizing(i))c*=0.4;return c*i4Cap(i);}
const typeCap=t=>{let c=0;for(let i=0;i<S.u.length;i++)if(S.u[i].t===t)c+=cap(i);return c;};
function lastProd(){let p=0;for(let k=0;k<PRODCHAIN.length;k++){if(typeBuilt(TI[PRODCHAIN[k]]))p=k;else break;}return PRODCHAIN[p];}
function chainTypes(){const ids=[];for(const id of PRODCHAIN){const t=TI[id];if(!typeBuilt(t))break;ids.push(t);}for(const id of SUPPORT){const t=TI[id];if(typeBuilt(t))ids.push(t);}return ids;}
function lineQ(){let sum=0,who=-1,mn=Infinity,n=0;for(const t of chainTypes()){const c=typeCap(t);if(c<=0)return {q:0,who:t};sum+=Math.pow(c,-2);n++;if(c<mn){mn=c;who=t;}}return {q:n?Math.pow(sum,-0.5)*layoutEff():0,who};}


/* ---------- Rohstoffpreis, Einkauf & Verkauf von Hackschnitzeln (Frühphase) ---------- */
const chipPrice=()=>13*Math.pow(Math.max(1,typeCap(TI.annahme)),0.2)*S.cp*(1+.06*rl('mkt'));          // Marktwert je Einheit (an Anlagenstufe gekoppelt)
const unitCost=k=>chipPrice()*(k==='chips'?0.22:0.16)*(k==='chips'?supC():1)*i4BuyDisc();   // Einkaufspreis je Einheit (statisch, nicht an Einnahmen gekoppelt)                                 // Einkaufspreis je Einheit
const MKT=[{n:'Lokaler Markt',m:1.0},{n:'Regionaler Markt',m:1.25},{n:'Nationaler Markt',m:1.5},{n:'Internationaler Markt',m:1.8},{n:'Globale Großkunden',m:2.2}];
const mktCost=t=>chipPrice()*400*Math.pow(6,t);
const sellerCost=()=>chipPrice()*200*Math.pow(3,S.trade.seller);
const sellPrice=()=>chipPrice()*0.55*MKT[S.trade.mkt].m*(1+0.08*S.trade.seller)*sellerBonus();
const reserveFrac=()=>typeBuilt(TI.refiner)?0.5:0.25;                                   // Rest bleibt für die Produktion
const sellable=()=>Math.max(0,S.sil.chips-siloCap('chips')*reserveFrac());
function sellChips(){if(!logActive('chips'))return SFX.err();if(S.sil.chips<0)S.sil.chips=siloCap('chips')*.8;const a=sellable();if(a<1)return SFX.err();const v=a*sellPrice();S.sil.chips-=a;S.money+=v;S.trade.sold+=a;S.trade.rev+=v;S.run+=v;S.total+=v;dirty();SFX.coin();toast('Verkauft: '+fmt(a)+' Einheiten Hackschnitzel für '+eur(v));render(true);}
function buyMkt(){const t=S.trade.mkt+1;if(t>=MKT.length)return SFX.err();const c=mktCost(t);if(S.money<c)return SFX.err();S.money-=c;S.trade.mkt=t;SFX.up();toast('Neuer Absatzmarkt: '+MKT[t].n);render(true);}
function buySeller(){if(S.trade.seller>=20)return SFX.err();const c=sellerCost();if(S.money<c)return SFX.err();S.money-=c;S.trade.seller++;SFX.up();toast('Verkäufer Stufe '+S.trade.seller);render(true);}
/* ---------- Logistik: Silos, LKW-Flotte (Hackschnitzel & Brennstoff) ---------- */
const KINDS=['chips','fuel'];
const HOST={chips:'annahme',fuel:'brennstoff'};
const KN={chips:'Hackschnitzel',fuel:'Brennstoff'};
const hostUnits=k=>unitsOf(TI[HOST[k]]).filter(i=>built(i));
const logActive=k=>k==='chips'?typeBuilt(TI.annahme):typeBuilt(TI.brennstoff);
const consumes=k=>k==='chips'||typeBuilt(TI.energie);
const siloCap=k=>{let l=0;for(const i of hostUnits(k))l+=S.u[i].lv;return 300*(1+l/18)*(k==='fuel'?.8:1);};
const siloFrac=k=>{const c=siloCap(k);if(S.sil[k]<0)S.sil[k]=c*.8;return c>0?Math.min(1,S.sil[k]/c):0;};
const FLV={vol:{n:'LKW-Volumen',d:'+50 % Ladung je Fahrt',max:30,c:(k,l)=>(k==='fuel'?120:80)*Math.pow(2.3,l)},
 spd:{n:'Schnellere Lieferung',d:'+25 % schneller (Fahrt und Abladen)',max:30,c:(k,l)=>(k==='fuel'?150:100)*Math.pow(2.3,l)},
 drv:{n:'Weiterer Fahrer + LKW',d:'Ein zusätzlicher LKW liefert mit',max:6,c:(k,l)=>(k==='fuel'?500:350)*Math.pow(6,l-1)},
 park:{n:'LKW-Parkplatz',d:'Wartende LKW stehen auf dem Platz statt auf der Straße (ohne Stau-Verzögerung)',max:5,c:(k,l)=>(k==='fuel'?400:300)*Math.pow(4,l)}};
const fleetLv=(k,id)=>S.fleet[k][id];
const fleetCost=(k,id)=>FLV[id].c(k,S.fleet[k][id])*(1-.08*rl('trk'));
function fleetBuy(k,id){const f=S.fleet[k],l=f[id];if(l>=FLV[id].max)return SFX.err();const c=fleetCost(k,id);if(S.money<c)return SFX.err();S.money-=c;f[id]++;dirty();SFX.up();toast(FLV[id].n+' ('+KN[k]+') → Stufe '+f[id]);render(true);}
const truckLoad=k=>40*Math.pow(1.5,S.fleet[k].vol);
const awayT=k=>40/Math.pow(1.25,S.fleet[k].spd);
const unloadT=k=>8/Math.pow(1.25,S.fleet[k].spd);
const demand=(k,q)=>(k==='chips'?0.08:0.05)*Math.pow(Math.max(q,0),0.8);
/* Lieferantenkredit */
const apOpen=()=>(S.apq||[]).reduce((a,x)=>a+x.amt,0);
const apLimit=()=>Math.max(200,income()*600*(1+(S.pl||0)*.5));
/* Lieferantenrechnungen: Zinssatz pro SPIELSEKUNDE (unabhängig von Tick-Frequenz/Tempo): überfällig wächst die Schuld mit AP_INT je Sekunde */
const AP_INT=0.004;   // 0,4 % pro Spielsekunde auf überfällige Beträge (entspricht dem früheren Faktor 1,0004 je 0,1-s-Tick)
function apTick(dt){if(!S.apq)S.apq=[];const t=now();dt=dt>0?dt:0.1;for(let k=S.apq.length-1;k>=0;k--){const x=S.apq[k];if(t<x.due&&S.money<x.amt*3)continue;const p=Math.min(Math.max(0,S.money),x.amt);if(t>=x.due||S.money>x.amt*3){S.money-=p;S.stats.spent+=p;x.amt-=p;if(x.amt<=1e-9)S.apq.splice(k,1);else if(t>=x.due){const add=x.amt*AP_INT*dt;x.amt+=add;S.apInt=(S.apInt||0)+add;}}}}
function fleetTick(k,dt){const f=S.fleet[k];if(!logActive(k)){f.d.length=0;return;}
 while(f.d.length<f.drv)f.d.push({st:'away',t:awayT(k)*(.3+.7*Math.random()),ph:0});
 f.d.length=f.drv;
 const cap=siloCap(k);if(S.sil[k]<0)S.sil[k]=cap*.8;
 const P=f.park;let unloading=f.d.find(d=>d.st==='unload');
 for(const d of f.d){
  if(d.st==='away'){d.t-=dt;if(d.t<=0){d.st='queue';d.qt=0;}}
 }
 if(!unloading){const nxt=f.d.filter(d=>d.st==='queue').sort((a,b)=>b.qt-a.qt)[0];if(nxt){nxt.st='unload';nxt.p=0;unloading=nxt;}}
 let qi=0;for(const d of f.d.filter(d=>d.st==='queue').sort((a,b)=>b.qt-a.qt)){d.qt+=dt;d.qi=qi++;d.lot=d.qi<P;}
 if(unloading){const d=unloading;const road=f.d.filter(x=>x.st==='queue'&&!x.lot).length;const slow=road>0?1.3:1;
  if(S.sil[k]+truckLoad(k)*0.5<=cap||S.sil[k]<cap*.98){d.p+=dt/(unloadT(k)*slow);
   if(d.p>=1){let add=Math.min(truckLoad(k),Math.max(0,cap-S.sil[k]));const un=unitCost(k);
    // Bezahlung: zuerst Bargeld, Rest als Lieferantenrechnung (Zahlungsfrist 5 min) bis zum Kreditlimit
    const room=Math.max(0,apLimit()-apOpen());const afford=(Math.max(0,S.money)+room)/Math.max(un,1e-12);if(afford<add)add=Math.max(0,afford);
    if(add>0){const cost=add*un,cash=Math.min(Math.max(0,S.money),cost);S.money-=cash;S.stats.spent+=cash;if(cost-cash>1e-9){S.apq.push({amt:cost-cash,due:now()+300000});S.stats.credit=(S.stats.credit||0)+(cost-cash);}S.sil[k]+=add;}
    d.st='away';d.t=awayT(k);d.p=0;}}}
}
let _pt=0;
function logisticsTick(dt,q){
 _pt+=dt;if(_pt>45){_pt=0;S.cp=Math.max(.8,Math.min(1.3,S.cp*(1+(Math.random()-.5)*.12)+(1-S.cp)*.12));}
 if(S.trade.auto&&logActive('chips')&&siloFrac('chips')>0.9&&sellable()>1)sellChips();
 for(const k of KINDS){fleetTick(k,dt);}
 for(const k of KINDS){if(!logActive(k)){S.halt[k]=false;continue;}
  const cap=siloCap(k),fr=siloFrac(k);
  if(S.halt[k]){if(fr>=0.25){S.halt[k]=false;toast(KN[k]+'-Silo wieder gefüllt – Produktion läuft.');}}
  else if(consumes(k)){S.sil[k]=Math.max(0,S.sil[k]-demand(k,q)*dt);if(S.sil[k]/cap<0.10){S.halt[k]=true;dirty();toast('Achtung: '+KN[k]+'-Silo fast leer – Produktion steht!');SFX.err();}}}
}
const halted=()=>S.halt.chips||S.halt.fuel;
let _lay=1,_layBase=null,_layDirty=true;
const evMult=()=>S.ev&&S.ev.end>now()?S.ev.m:1;
/* ---------- Finanzen: Kredit, Konkurrenz, Statistik ---------- */
const loanCap=()=>Math.max(5e3,income()*2400*(1+(S.pl||0)*.5));
const LOANRATE=0.00004;                       // Zins je Sekunde (≈ 14 % pro Stunde Spielzeit)
function borrow(a){a=Math.min(a,loanCap()-S.loan);if(a<=0)return SFX.err();S.loan+=a;S.money+=a;dirty();SFX.coin&&SFX.coin();toast('Kredit aufgenommen: '+eur(a));render(true);}
function repay(a){a=Math.min(a,S.loan,S.money);if(a<=0)return SFX.err();S.loan-=a;S.money-=a;dirty();SFX.up();render(true);}
const COMP=[['Nordfaser GmbH',0,1.0],['Eurodämm AG',2.1,1.3],['Holzwerke Süd',4.2,.8]];
function compStr(k){const t=now()/1000/600;return COMP[k][2]*(.7+.3*Math.sin(t+COMP[k][1]))*(1+Math.min(1,S.total/1e13)*.6);}
const compAvg=()=>(compStr(0)+compStr(1)+compStr(2))/3;
const mktIdx=()=>Math.max(.85,Math.min(1.15,1+.1*((Math.min(S.rep,60)/30+rl('qlab')*.15+quality())-1.2-compAvg()*.8)));
function finTick(dt){
 if(S.loan>0){const i=S.loan*LOANRATE*dt;if(S.money>=i){S.money-=i;S.stats.interest=(S.stats.interest||0)+i;}else{S.loan+=i;S.led=S.led||{};S.led.intAcc=(S.led.intAcc||0)+i;}}
 S.histT=(S.histT||0)+dt;if(S.histT>=30){S.histT=0;S.hist.push({i:income(),m:S.money,l:S.loan});if(S.hist.length>80)S.hist.shift();}}
const PBONUS=[0,.1,.2,.3,.4,.5];
const skv=id=>{const l=(S.sk&&S.sk[id])||0;return id==='cash'?(l?1e3*Math.pow(10,l-1)*10:0):l;};
function priceMult(){let m=(1+0.12*rl('price'))*(1+PBONUS[S.pl||0])*(1+0.05*skv('inc'))*(1+.03*rl('qlab'))*(1+0.02*Math.min(S.rep,60))*(1+0.015*Object.keys(S.goals).length);
 if(rl('fsc'))m*=1.15;if(rl('nat'))m*=1.25;if(rl('epd'))m*=1.4;if(now()<S.boostUntil)m*=2;return m*evMult()*qualityMult()*mktIdx();}
let _inc=0,_incV=-1,ECO_V=0;   // Cache wird zustandsbasiert (ECO_V) statt per Echtzeit ungültig
function ecoTouch(){ECO_V++;}
const incomeBase=()=>halted()?0:lineQ().q*(1-orderDiv())*TYPES[TI[lastProd()]].val*priceMult()*xM()*INC_SCALE*i4Mult();   // ohne Zahlungsrückstand
function income(){if(_incV===ECO_V)return _inc;_incV=ECO_V;_inc=arrearsF()*incomeBase()+i4Extra();return _inc;}
function dirty(){ECO_V++;_layDirty=true;}
/* Kasse (Füllkreis): Einnahmen laufen nur im Spiel auf, Auszahlung erst bei vollem Kreis */
const potT=()=>45*(1+0.5*rl('stock'))*(1+0.1*skv('pot'));
const potCap=()=>Math.max(income()*potT(),1);
const potFrac=()=>Math.min(1,S.pot/potCap());
function collect(){if(potFrac()<0.999)return SFX.err();const v=S.pot;S.pot=0;S.money+=v;S.run+=v;S.total+=v;S.stats.collects++;dirty();SFX.coin();FX.at(innerWidth/2,innerHeight*0.62,'+'+fmt(v),'#ffe45c');render(true);}
const upCost=(i,n)=>TY(i).upg*Math.pow(G_UP,S.u[i].lv)*(Math.pow(G_UP,n)-1)/(G_UP-1);
function maxBuy(i){const room=lvCap(i)-S.u[i].lv;let n=0,m=S.money,c=TY(i).upg*Math.pow(G_UP,S.u[i].lv);while(n<room&&n<1000&&m>=c){m-=c;c*=G_UP;n++;}return n;}
const modCost=i=>TY(i).upg*Math.pow(G_UP,lvCap(i))*(5+2*S.u[i].ct);
const modTime=i=>MODT[Math.min(S.u[i].ct,MODT.length-1)]*(1+S.u[i].t*.15);
const speedCost=sec=>Math.max(1,sec)*(income()*2.2+TYPES[0].upg);
/* Fortschritt: nächster Typ in Reihenfolge, Zusatzmaschinen */
function nextType(){for(const id of ORDER)if(!typeHas(TI[id]))return TI[id];return -1;}
const nextBuild=nextType;
const anyBuilding=()=>S.u.some((u,i)=>constructing(i));
const bestLv=t=>{let b=0;for(const i of unitsOf(t))b=Math.max(b,S.u[i].lv);return b;};
const startLevel=()=>Math.max(1,Math.floor(0.5*Math.max(...S.u.map(u=>u.lv))));
const extraCost=t=>TYPES[t].build*0.5*Math.pow(2.6,Math.max(0,unitsOf(t).length-1))+TYPES[t].upg*30;
/* Grundfläche in Feldern (fp:[Breite,Tiefe]). fit 0 = nur das Stammfeld (alte Stände, wenn der Nachbar belegt ist). */
function footCells(slot,rot,fp){if(!fp||slot<0||slot>=SLOTS.length)return null;const w=fp[0],h=fp[1],turns=rot>0?(rot-1)%4:0,col=slot%6,row=(slot/6)|0,cells=[slot];
 for(let dr=0;dr<h;dr++)for(let dc=0;dc<w;dc++){if(!dr&&!dc)continue;let c=dc,r=dr;if(turns===1){c=-dr;r=dc;}else if(turns===2){c=-dc;r=-dr;}else if(turns===3){c=dr;r=-dc;}
  const nc=col+c,nr=row+r;if(nc<0||nr<0||nc>5||nr>4)return null;cells.push(nr*6+nc);}return cells;}
function cellsAt(t,slot,rot,fit){if(!(slot>=0))return [];if(fit===0||!(TYPES[t]&&TYPES[t].fp))return [slot];const c=footCells(slot,rot||0,TYPES[t].fp);return c||[slot];}
function cellsOf(u){if(!u||u.stored||!(u.slot>=0))return [];return cellsAt(u.t,u.slot,u.rot,u.fit);}
function slotTaken(k,skip){for(let i=0;i<S.u.length;i++){if(i===skip)continue;const cs=cellsOf(S.u[i]);for(let j=0;j<cs.length;j++)if(cs[j]===k)return true;}return false;}
const slotFree=k=>!slotTaken(k);
function anchorOk(t,slot,rot,skip){if(!(slot>=0)||slot>=SLOTS.length)return false;const fp=TYPES[t]&&TYPES[t].fp;const cs=fp?footCells(slot,rot||0,fp):[slot];if(!cs)return false;
 for(let n=0;n<cs.length;n++){if(slotTaken(cs[n],skip))return false;}return true;}
const reservedSlots=()=>{const r=new Set();for(const tp of TYPES){const id=TI[tp.id];if(typeHas(id)||!slotFree(tp.slot))continue;r.add(tp.slot);const cs=cellsAt(id,tp.slot,0,1);for(let i=0;i<cs.length;i++)if(slotFree(cs[i]))r.add(cs[i]);}return r;};
function canPlace(t,slot,rot,skip){if(!anchorOk(t,slot,rot,skip))return false;const cs=cellsAt(t,slot,rot,TYPES[t]&&TYPES[t].fp?1:0);const mine=skip!=null?cellsOf(S.u[skip]):[];const rv=reservedSlots();
 for(let n=0;n<cs.length;n++){const k=cs[n];if(mine.indexOf(k)>=0)continue;if(slotLocked(k)||rv.has(k))return false;}return true;}
function placeSlots(t){const r=reservedSlots(),a=[];for(let k=0;k<SLOTS.length;k++)if(!slotLocked(k)&&!r.has(k)&&anchorOk(t,k,0,null))a.push(k);return a;}
function defSlot(t){const pref=TYPES[t].slot;if(anchorOk(t,pref,0,null))return pref;const r=reservedSlots();for(let k=0;k<SLOTS.length;k++)if(!slotLocked(k)&&!r.has(k)&&anchorOk(t,k,0,null))return k;return -1;}
const landRows=()=>3+(S.land||0);
const slotLocked=k=>Math.floor(k/6)>=landRows();
const landCost=()=>Math.max(2e7,income()*5400*Math.pow(3.2,S.land||0));
function buyLand(){if((S.land||0)>=2)return SFX.err();const c=landCost();if(S.money<c)return SFX.err();S.money-=c;S.land=(S.land||0)+1;dirty();SFX.build();toast('Grundstück erworben: neue Bauflächen frei');render(true);}
const freeSlots=()=>{const r=reservedSlots(),a=[];for(let k=0;k<SLOTS.length;k++)if(slotFree(k)&&!r.has(k)&&!slotLocked(k))a.push(k);return a;};
/* Gespeicherte Layouts: Position+Ausrichtung aller aufgestellten Anlagen */
function saveLayout(name){if(!S.layouts)S.layouts=[];if(S.layouts.length>=5)return SFX.err();const m={};S.u.forEach((u,i)=>{if(!u.stored&&u.lv>0)m[i]=[u.slot,u.rot];});S.layouts.push({n:name||('Layout '+(S.layouts.length+1)),m});dirty();SFX.up();render(true);}
function delLayout(k){S.layouts.splice(k,1);dirty();render(true);}
function layoutPlan(k){const L=S.layouts[k];if(!L)return null;const used=new Map(),list=[];let fee=0;
 for(const i in L.m){const u=S.u[i];if(!u||u.stored)continue;const [s,r]=L.m[i];if(used.has(s))return null;used.set(s,i);if(s!==u.slot){fee+=moveFee(+i);}list.push({i:+i,fs:u.slot,fr:u.rot,ts:s,tr:r});}
 for(let j=0;j<S.u.length;j++){const u=S.u[j];if(u.stored||L.m[j])continue;if(used.has(u.slot))return null;used.set(u.slot,j);}
 for(const e of list){if(e.ts!==e.fs&&slotLocked(e.ts))return null;}
 {const occ=[];for(let j=0;j<S.u.length;j++){const u=S.u[j];if(!u||u.stored)continue;const e=list.find(x=>x.i===j);const cs=cellsAt(u.t,e?e.ts:u.slot,e?e.tr:u.rot,u.fit);for(let n=0;n<cs.length;n++){if(occ.indexOf(cs[n])>=0)return null;occ.push(cs[n]);}}}
 return {list,fee};}
function applyLayout(k){const p=layoutPlan(k);if(!p)return toast('Layout passt nicht zum aktuellen Werk'),SFX.err();if(S.money<p.fee)return SFX.err();S.money-=p.fee;
 histPush({k:'multi',list:p.list,fee:p.fee});for(const e of p.list){S.u[e.i].slot=e.ts;S.u[e.i].rot=e.tr;}dirty();SFX.build();toast('Layout angewendet (−'+eur(p.fee)+')');render(true);}
const THEMES=[['Standard','#ffffff'],['Holz','#f0d9b0'],['Waldgrün','#bfe0b8'],['Stahlblau','#b8d0ea'],['Sand','#eadfc0'],['Schiefer','#b9bec9'],['Ziegel','#e6bfb0'],['Oliv','#d3d8a8'],['Kühl','#c8e4e8'],['Dämmerung','#cdbfe0']];
function setTheme(k){S.theme=k;dirty();render(true);}
const minLv=()=>Math.min(...S.u.filter(u=>u.lv>0).map(u=>u.lv));
const totW=()=>S.staff.length;
const totCt=()=>S.u.reduce((a,u)=>a+u.ct,0);
/* ---------- Ziele ---------- */
const GOALS=[];
ORDER.slice(1).forEach((id,k)=>GOALS.push({k:'b_'+id,o:10+k*10,t:'Baue: '+TYPES[TI[id]].n,chk:()=>typeBuilt(TI[id]),pr:()=>typeBuilt(TI[id])?1:0}));
[10,25,50,100,150,200,300,400,500,700,1000].forEach(L=>GOALS.push({k:'l'+L,o:4+L*0.35,t:'Alle Anlagen auf Level '+L,chk:()=>minLv()>=L,pr:()=>Math.min(1,minLv()/L)}));
[3,6,10,20,30,40,60].forEach(n=>GOALS.push({k:'w'+n,o:8+n*1.6,t:n+' Mitarbeiter einstellen',chk:()=>totW()>=n,pr:()=>totW()/n}));
[1e3,1e5,1e7,1e9,1e11,1e13,1e15,1e17,1e19].forEach((v,k)=>GOALS.push({k:'e'+k,o:6+k*14,t:'Verdiene insgesamt '+eur(v),chk:()=>S.run>=v,pr:()=>Math.min(1,Math.log10(1+S.run)/Math.log10(v))}));
[1,5,15,30,60].forEach(n=>GOALS.push({k:'o'+n,o:20+n*2,t:'Erfülle '+n+' Kundenaufträge',chk:()=>S.stats.orders>=n,pr:()=>Math.min(1,S.stats.orders/n)}));
[1,3,6,9].forEach(n=>GOALS.push({k:'m'+n,o:30+n*5,t:'Schließe '+n+' Modernisierungen ab',chk:()=>totCt()>=n,pr:()=>Math.min(1,totCt()/n)}));
[2,4,8,14].forEach(n=>GOALS.push({k:'x'+n,o:25+n*3,t:'Betreibe '+n+' Maschinen',chk:()=>S.u.filter((u,i)=>built(i)).length>=n,pr:()=>Math.min(1,S.u.filter((u,i)=>built(i)).length/n)}));
GOALS.sort((a,b)=>a.o-b.o);
const activeGoals=()=>GOALS.filter(g=>!S.goals[g.k]).slice(0,3);
function claimGoal(k){const g=GOALS.find(x=>x.k===k);if(!g||S.goals[k]||!g.chk())return;S.goals[k]=1;dirty();const r=Math.max(100,income()*600);S.money+=r;S.run+=r;S.total+=r;toast('Ziel erreicht! +'+eur(r)+' und +1,5 % dauerhaft');SFX.up();render(true);}
/* ---------- Sound ---------- */
let AC=null;
const SFX={
 _b(f,d,t,v,when){if(S&&S.mute||!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type=t||'sine';o.frequency.value=f;g.gain.value=0;const n=AC.currentTime+(when||0);g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v||.1,n+.01);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g);g.connect(AC.destination);o.start(n);o.stop(n+d+.02);},
 coin(){this._b(880,.12,'triangle',.08);this._b(1320,.15,'triangle',.07,.07);},
 up(){[523,659,784].forEach((f,i)=>this._b(f,.16,'square',.05,i*.06));},
 build(){[392,523,659,784].forEach((f,i)=>this._b(f,.22,'triangle',.08,i*.09));},
 err(){this._b(180,.18,'sawtooth',.06);},
 fix(){this._b(660,.1,'square',.05);this._b(990,.12,'square',.05,.08);}};
function unlockAudio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();}
/* ---------- Aktionen ---------- */
function toast(t){try{if(S){(S.notes=S.notes||[]).unshift({x:t});if(S.notes.length>30)S.notes.pop();}}catch(e){}const tb=$('toast');const d=document.createElement('div');d.textContent=t;tb.appendChild(d);while(tb.children.length>3)tb.firstChild.remove();setTimeout(()=>d.remove(),3700);}
function buy(i,mul){const u=S.u[i],room=lvCap(i)-u.lv;if(room<=0)return SFX.err();let n=mul==='max'?maxBuy(i):Math.min(mul,room);if(n<1)return SFX.err();const c=upCost(i,n);if(S.money<c)return SFX.err();
 const before=msMult(u.lv);S.money-=c;u.lv+=n;dirty();if(msMult(u.lv)>before){toast('Meilenstein: '+TY(i).n+' ×'+(msMult(u.lv)/before));SFX.build();}else SFX.up();
 FX.pop(i,'Lv '+u.lv,'#fff');render(true);}
function hire(i){openSheet('staff');}
function buildType(t){if(nextType()!==t||S.money<TYPES[t].build||anyBuilding())return SFX.err();S.money-=TYPES[t].build;const i=S.u.length;S.u.push(mkUnit(t,defSlot(t),startLevel(),now()+BT[ORDER.indexOf(TYPES[t].id)]*1000*(1-.1*skv('bld'))));S.u[i].ct=Math.max(0,LVCAP.findIndex(c=>c>=S.u[i].lv));dirty();SFX.build();toast('Bau gestartet: '+TYPES[t].n);FX.pop(i,'Bau!','#ffe45c');render(true);return i;}
const build=buildType;
function buildExtra(t,slot){if(!typeBuilt(t)||unitsOf(t).length>=TYPES[t].max||!canPlace(t,slot,0,null)||anyBuilding())return SFX.err();const c=extraCost(t);if(S.money<c)return SFX.err();S.money-=c;const i=S.u.length;const lv=Math.max(1,Math.floor(0.4*bestLv(t)));S.u.push(mkUnit(t,slot,lv,now()+Math.max(10,BT[ORDER.indexOf(TYPES[t].id)]*500)));S.u[i].ct=Math.max(0,LVCAP.findIndex(cp=>cp>=lv));dirty();SFX.build();toast('Neue Maschine: '+TYPES[t].n);FX.pop(i,'Neu!','#ffe45c');render(true);return i;}
function speedBuild(i){const sec=(S.u[i].bt-now())/1000;if(sec<=0)return;const c=speedCost(sec);if(S.money<c)return SFX.err();S.money-=c;S.u[i].bt=now();dirty();SFX.build();toast('Bau beschleunigt');render(true);}
function modernize(i){const u=S.u[i];if(u.lv<lvCap(i)||u.ct>=LVCAP.length-1||modernizing(i))return SFX.err();const c=modCost(i);if(S.money<c)return SFX.err();S.money-=c;u.ut=now()+modTime(i)*1000;dirty();SFX.build();toast('Modernisierung gestartet: '+TY(i).n);render(true);}
function speedMod(i){const sec=(S.u[i].ut-now())/1000;if(sec<=0)return;const c=speedCost(sec);if(S.money<c)return SFX.err();S.money-=c;S.u[i].ut=now();checkTimers();SFX.build();render(true);}
function repair(i){const u=S.u[i];if(!u.br)return;ppInit();const f=u.fault||(u.fault=mkFault(i));const fee=partCost(f.part||'v')*2;if(S.money<fee)return SFX.err();if(f.part&&!u.rstart&&!usePart(f.part)){const c2=partCost(f.part)*3;if(S.money<fee+c2)return SFX.err();S.money-=c2;S.stats.maint=(S.stats.maint||0)+c2;}S.money-=fee;S.stats.maint=(S.stats.maint||0)+fee;i4OnRepairPaid(i,fee);u.rstart=0;u.fault=null;u.rp=0;u.chk=0;S.u[i].br=0;dirty();SFX.fix();FX.pop(i,'repariert','#fff');render(true);}
const resSlots=()=>1+(S.aktien>=5?1:0);
function startRes(id){const r=RES.find(x=>x.id===id),l=rl(id);if(resLocked(r)||l>=r.max||S.rq.length>=resSlots()||S.rq.some(q=>q.id===id))return SFX.err();const c=r.c(l);if(S.money<c)return SFX.err();S.money-=c;{const T=r.t(l)*1000*(1-.08*skv('res'));S.rq.push({id,end:now()+T,dur:T});}dirty();SFX.up();toast('Forschung gestartet: '+r.n+' ('+formatDuration(r.t(l))+')');render(true);}
function speedRes(id){const q=S.rq.find(x=>x.id===id);if(!q)return;const sec=(q.end-now())/1000,c=speedCost(sec)*1.5;if(S.money<c)return SFX.err();S.money-=c;q.end=now();checkTimers();SFX.build();render(true);}
function checkTimers(){const t=now();
 for(let i=0;i<S.u.length;i++){const u=S.u[i];if(u.ut&&u.ut<=t){u.ut=0;u.ct=Math.min(u.ct+1,LVCAP.length-1);dirty();toast('Modernisierung abgeschlossen: '+TY(i).n+' – Level-Grenze '+LVCAP[u.ct]);SFX.build();FX.pop(i,'Fertig!','#ffe45c');render(true);}
  if(u.bt&&u.bt<=t){u.bt=0;dirty();toast('Fertiggestellt: '+TY(i).n);SFX.build();FX.pop(i,'Fertig!','#ffe45c');render(true);}}
 for(let k=S.rq.length-1;k>=0;k--){const q=S.rq[k];if(q.end<=t){const r=RES.find(x=>x.id===q.id);S.res[q.id]=rl(q.id)+1;S.rq.splice(k,1);dirty();toast('Forschung abgeschlossen: '+r.n+' → Stufe '+S.res[q.id]);SFX.up();render(true);}}}
function boost(){const t=now();if(t<S.boostCd)return;S.boostUntil=t+120000;S.boostCd=t+600000;dirty();SFX.build();toast('Schichtprämie: ×2 Einnahmen für 2 Minuten!');render(true);}

/* ---------- Engpass- und Ursachenanalyse (regelbasiert, lokal) ---------- */
function analyze(){const out=[];const lq=lineQ();const ch=chainTypes();
 const push=(sev,text,unit)=>out.push({sev,text,unit});
 for(const k of KINDS){if(S.halt[k])push(3,KN[k]+'-Silo unter 10 %: Die Produktion steht. Erhöhe Anlieferung (LKW-Upgrades) oder Silo-Ausbau.',firstUnit(TI[HOST[k]]));
  else if(logActive(k)&&siloFrac(k)<.3&&consumes(k))push(2,KN[k]+'-Silo nur '+Math.round(siloFrac(k)*100)+' % gefüllt – Anlieferung reicht knapp.',firstUnit(TI[HOST[k]]));
  if(logActive(k)){const f=S.fleet[k];const road=f.d.filter(d=>d.st==='queue'&&!d.lot).length;if(road>0)push(1,road+' LKW ('+KN[k]+') warten auf der Straße. Ein Parkplatz-Upgrade beseitigt die Verzögerung.',firstUnit(TI[HOST[k]]));}}
 S.u.forEach((u,i)=>{if(u.br)push(3,TY(i).n+' ist gestört (nur 30 % Leistung). Reparieren!',i);if(modernizing(i))push(1,TY(i).n+' wird umgebaut (40 % Leistung).',i);});
 if(ch.length>1){const caps=ch.map(t=>({t,c:typeCap(t)})).filter(x=>x.c>0);const mn=caps.reduce((a,b)=>a.c<b.c?a:b,caps[0]);
  if(mn){for(const x of caps){if(x.t!==mn.t&&x.c>mn.c*1.6){push(2,TYPES[mn.t].n+' ('+fmt(mn.c)+'/s) begrenzt die Linie: '+TYPES[x.t].n+' könnte '+fmt(x.c)+'/s.',firstUnit(mn.t));break;}}
   const pc=PRODCHAIN.map(id=>TI[id]).filter(t=>typeBuilt(t));for(let i=0;i<pc.length-1;i++){const a=typeCap(pc[i]),b=typeCap(pc[i+1]);if(a>b*2&&b>0){push(2,TYPES[pc[i]].n+' liefert mehr, als '+TYPES[pc[i+1]].n+' verarbeiten kann – Zwischenlager laufen voll.',firstUnit(pc[i+1]));break;}}}}
 const m=modeM(),inc=income();
 if(S.mode==='over'||S.mode==='full'){const base=inc/m.cap*(1-m.opex),cur=inc*(1-m.opex);const nrm=inc/m.cap*MODES.normal.cap*(1-MODES.normal.opex);if(cur<nrm)push(2,'Im Modus '+m.n+' sind Energiekosten und Störungen höher als der Mehrertrag – Normal ist rentabler.');}
 if(labActive()){if(latexLeft()<=0)push(3,'Kein Latex im Lager – Qualität −25 %. Im Labor nachbestellen!');else if(latexLeft()<300)push(2,'Latexvorrat nur noch '+formatDuration(latexLeft())+'.');if(quality()<0.85)push(2,'Produktqualität niedrig ('+Math.round(quality()*100)+' %), Hauptursache: '+weakest()+'.');}
 if(layoutExtra()>20)push(1,'Lange Rohr-/Bandwege (+'+Math.round(layoutExtra())+' m) kosten '+Math.round((1-layoutEff())*100)+' % Leistung. Im Baumodus Anlagen näher zusammenstellen.');
 const nt=nextType();if(nt>=0&&!anyBuilding()&&out.length<2)push(0,'Nächster Ausbau: '+TYPES[nt].n+' ('+eur(TYPES[nt].build)+').');
 out.sort((a,b)=>b.sev-a.sev);return out;}
const opexRate=()=>income()*modeM().opex*(1-.06*rl('eff'))*opexX()*i4OpexMult();
const opexRateRaw=()=>incomeBase()*modeM().opex*(1-.06*rl('eff'))*opexX()*i4OpexMult();

/* ---------- Rohrwege auf Gassen-Raster (kollisionsfrei) & Layout-Effizienz ---------- */
const S4=[[0,-1],[1,0],[0,1],[-1,0]];                       // Anschlussseiten: Nord, Ost, Süd, West
const LX=[],LZ=[];for(let c=-1;c<=5;c++)LX.push((c-2.5)*13+6.5);for(let r=-1;r<=4;r++)LZ.push((r-2)*13+6.5);
const RCACHE=new Map();
/* A* auf dem Gassen-Netz (Kreuzungen der Gassen zwischen den Rasterfeldern) mit Abbiege-Strafe */
function astarLanes(p0,p1){ // p0,p1 liegen auf einer Gasse (Punkt zwischen/auf Kreuzungen)
 const key=(i,j)=>i*100+j;const nodes=[];
 const onX=p=>LX.findIndex(x=>Math.abs(x-p[0])<.01),onZ=p=>LZ.findIndex(z=>Math.abs(z-p[1])<.01);
 // Start/Ziel als Pseudoknoten: verbinde mit angrenzenden Kreuzungen auf ihrer Gasse
 const nb=(p)=>{const out=[];const xi=onX(p),zi=onZ(p);
  if(xi>=0&&zi>=0)return [[xi,zi,0]];
  if(zi>=0){let lo=-1,hi=-1;for(let i=0;i<LX.length;i++){if(LX[i]<=p[0]+.01)lo=i;}hi=lo+1<LX.length?lo+1:-1;if(lo>=0)out.push([lo,zi,Math.abs(p[0]-LX[lo])]);if(hi>=0&&Math.abs(LX[hi]-p[0])>.01)out.push([hi,zi,Math.abs(LX[hi]-p[0])]);}
  else if(xi>=0){let lo=-1;for(let j=0;j<LZ.length;j++){if(LZ[j]<=p[1]+.01)lo=j;}const hi=lo+1<LZ.length?lo+1:-1;if(lo>=0)out.push([xi,lo,Math.abs(p[1]-LZ[lo])]);if(hi>=0&&Math.abs(LZ[hi]-p[1])>.01)out.push([xi,hi,Math.abs(LZ[hi]-p[1])]);}
  return out;};
 const starts=nb(p0),goals=nb(p1);if(!starts.length||!goals.length)return [p0,p1];
 // gleiche Gasse, Direktverbindung
 if((onZ(p0)>=0&&onZ(p0)===onZ(p1))||(onX(p0)>=0&&onX(p0)===onX(p1)&&onZ(p0)<0&&onZ(p1)<0))return [p0,p1];
 const open=new Map(),closed=new Set(),came=new Map(),gs=new Map();
 const h=(i,j)=>Math.abs(LX[i]-p1[0])+Math.abs(LZ[j]-p1[1]);
 for(const [i,j,d] of starts){const k=key(i,j)*10+5;gs.set(k,d);open.set(k,d+h(i,j));came.set(k,null);}
 const gset=new Map(goals.map(([i,j,d])=>[key(i,j),d]));
 let endK=null;
 while(open.size){let bk=null,bf=1e18;for(const [k,f] of open)if(f<bf){bf=f;bk=k;}open.delete(bk);
  const nk=Math.floor(bk/10),dir=bk%10;const i=Math.floor(nk/100),j=nk%100;
  if(gset.has(nk)){endK=bk;break;}closed.add(bk);
  for(const [dx,dz,dd] of [[1,0,0],[-1,0,1],[0,1,2],[0,-1,3]]){const ni=i+dx,nj=j+dz;if(ni<0||nj<0||ni>=LX.length||nj>=LZ.length)continue;const nkk=key(ni,nj)*10+dd;if(closed.has(nkk))continue;
   const step=Math.abs(LX[ni]-LX[i])+Math.abs(LZ[nj]-LZ[j]);const turn=(dir!==5&&dir!==dd)?4:0;const g2=gs.get(bk)+step+turn;if(!gs.has(nkk)||g2<gs.get(nkk)){gs.set(nkk,g2);came.set(nkk,bk);open.set(nkk,g2+h(ni,nj));}}}
 if(endK===null)return [p0,p1];
 const path=[];let c=endK;while(c!==null){const nk=Math.floor(c/10);path.unshift([LX[Math.floor(nk/100)],LZ[nk%100]]);c=came.get(c);}
 return [p0,...path,p1];}
function portPoint(S_,side){const d=S4[side];return {e:[S_[0]+d[0]*4.9,S_[1]+d[1]*4.9],l:[S_[0]+d[0]*6.5,S_[1]+d[1]*6.5]};}
function routeSlots(sa,sb,off,ra,rb){off=off||0;const A=SLOTS[sa],B=SLOTS[sb];if(sa===sb||!A||!B)return [];ra=ra||0;rb=rb||0;
 const ck=sa+','+sb+','+off+','+ra+','+rb;if(RCACHE.has(ck))return RCACHE.get(ck);
 const sidesA=ra>0?[ra-1]:[0,1,2,3],sidesB=rb>0?[(rb-1+2)%4]:[0,1,2,3];let best=null;
 for(const sA of sidesA)for(const sB of sidesB){const pa=portPoint(A,sA),pb=portPoint(B,sB);
  const l0=[pa.l[0]+(S4[sA][0]?0:0),pa.l[1]],l1=[pb.l[0],pb.l[1]];
  const mid=astarLanes(l0,l1);const pts=[pa.e,...mid,pb.e];
  const out=[];for(const q of pts){const l=out[out.length-1];if(!l||Math.abs(l[0]-q[0])>.01||Math.abs(l[1]-q[1])>.01)out.push(q);}
  let L=0;for(let k=1;k<out.length;k++)L+=Math.abs(out[k][0]-out[k-1][0])+Math.abs(out[k][1]-out[k-1][1]);
  if(!best||L<best.L)best={out,L};}
 // Parallel-Versatz auf Gassenlinien anwenden (Anschlusspunkte bleiben)
 const res=best.out.map((q,k)=>(k===0||k===best.out.length-1)?q:[q[0]+off,q[1]+off]);
 RCACHE.set(ck,res);if(RCACHE.size>4000)RCACHE.clear();return res;}
const routeLen=p=>{let L=0;for(let k=1;k<p.length;k++)L+=Math.hypot(p[k][0]-p[k-1][0],p[k][1]-p[k-1][1]);return L;};
const CONN=[['annahme','refiner'],['brennstoff','energie'],['refiner','trockner'],['trockner','evojet'],['evojet','form'],['form','presse'],['presse','saege'],['saege','profil'],['profil','verpack'],['verpack','lager']];

function layoutLen(useDefault){let L=0;for(const [a,b] of CONN){const ta=TI[a],tb=TI[b];let sa,sb;
  if(useDefault){sa=TYPES[ta].slot;sb=TYPES[tb].slot;}else{const ia=firstBuilt(ta),ib=firstBuilt(tb);if(ia<0||ib<0)continue;sa=S.u[ia].slot;sb=S.u[ib].slot;}
  L+=routeLen(routeSlots(sa,sb,0));}return L;}
function layoutEff(){if(_layBase===null)_layBase=0;if(_layDirty){_layDirty=false;let sum=0,base=0;for(const [a,b] of CONN){const ia=firstBuilt(TI[a]),ib=firstBuilt(TI[b]);if(ia<0||ib<0)continue;sum+=routeLen(routeSlots(S.u[ia].slot,S.u[ib].slot,0,S.u[ia].rot,S.u[ib].rot));base+=routeLen(routeSlots(TYPES[TI[a]].slot,TYPES[TI[b]].slot,0));}
  _lay=Math.max(.85,Math.min(1.02,1-0.0015*Math.max(0,sum-base)));_layBase=base;_layExtra=sum-base;}return _lay;}
let _layExtra=0;
const layoutExtra=()=>{layoutEff();return _layExtra;};
/* ---------- Baumodus: Verschieben, Drehen, Einlagern, Rückgängig ---------- */
const HIST=[],REDO=[];
const moveFee=i=>extraCost(S.u[i].t)*0.04;
function histPush(a){HIST.push(a);if(HIST.length>20)HIST.shift();REDO.length=0;}
function applyMove(i,slot){S.u[i].slot=slot;S.u[i].stored=false;dirty();}
function moveUnit(i,slot,noHist){const u=S.u[i];if(u.stored||!canPlace(u.t,slot,u.rot,i))return SFX.err();const f=moveFee(i);if(S.money<f)return SFX.err();S.money-=f;if(!noHist)histPush({k:'move',i,from:u.slot,to:slot,fee:f});applyMove(i,slot);SFX.build();toast(TY(i).n+' verschoben (−'+eur(f)+')');render(true);}
function rotUnit(i,noHist){const u=S.u[i];const nr=(u.rot+1)%5;if(u.fit!==0&&TYPES[u.t].fp&&!anchorOk(u.t,u.slot,nr,i))return SFX.err();u.rot=nr;dirty();if(!noHist)histPush({k:'rot',i});SFX.up();render(true);}
function storeUnit(i,noHist){const u=S.u[i];if(u.stored||constructing(i))return SFX.err();const from=u.slot;if(!noHist)histPush({k:'store',i,from});u.stored=true;u.slot=-1;
 // Silo-Bestände dürfen nach dem Einlagern die neue Kapazität nicht überschreiten (kein Duplizieren/Verschwinden von Geld)
 for(const k of KINDS){const c=siloCap(k);if(S.sil[k]>c)S.sil[k]=c;}dirty();SFX.up();toast(TY(i).n+' eingelagert (Level und Ausbau bleiben erhalten)');render(true);}
function restoreUnit(i,slot,noHist){const u=S.u[i];if(!u.stored||!canPlace(u.t,slot,u.rot,i))return SFX.err();const f=moveFee(i);if(S.money<f)return SFX.err();S.money-=f;if(!noHist)histPush({k:'restore',i,to:slot,fee:f});applyMove(i,slot);SFX.build();toast(TY(i).n+' wieder aufgestellt (−'+eur(f)+')');render(true);}
function undo(){const a=HIST.pop();if(!a)return SFX.err();if(a.k==='multi'){for(const e of a.list){S.u[e.i].slot=e.fs;S.u[e.i].rot=e.fr;}S.money+=a.fee;REDO.push(a);dirty();SFX.fix();return render(true);}if((a.k==='move'||a.k==='store')&&!slotFree(a.from)){HIST.push(a);toast('Rückgängig nicht möglich: Platz ist belegt');return SFX.err();}REDO.push(a);
 if(a.k==='move'){applyMove(a.i,a.from);S.money+=a.fee;}else if(a.k==='rot'){S.u[a.i].rot=(S.u[a.i].rot+4)%5;}
 else if(a.k==='store'){applyMove(a.i,a.from);}else if(a.k==='restore'){S.u[a.i].stored=true;S.u[a.i].slot=-1;S.money+=a.fee;}
 dirty();SFX.fix();render(true);}
function redo(){const a=REDO.pop();if(!a)return SFX.err();if(a.k==='multi'){if(S.money<a.fee){REDO.push(a);return SFX.err();}S.money-=a.fee;for(const e of a.list){S.u[e.i].slot=e.ts;S.u[e.i].rot=e.tr;}HIST.push(a);dirty();SFX.fix();return render(true);}if((a.k==='move'||a.k==='restore')&&!slotFree(a.to)){REDO.push(a);return SFX.err();}HIST.push(a);
 if(a.k==='move'){if(S.money>=a.fee){S.money-=a.fee;applyMove(a.i,a.to);}}else if(a.k==='rot'){S.u[a.i].rot=(S.u[a.i].rot+1)%5;}
 else if(a.k==='store'){S.u[a.i].stored=true;S.u[a.i].slot=-1;}else if(a.k==='restore'){if(S.money>=a.fee){S.money-=a.fee;applyMove(a.i,a.to);}}
 dirty();SFX.fix();render(true);}
const canUndo=()=>HIST.length>0,canRedo=()=>REDO.length>0;
/* ---------- Kundenaufträge ---------- */
const ORD_MAX=()=>2+(rl('ord')>=5?1:0);
const ORD_SH=0.3;                                    // Anteil des Durchsatzes, den ein aktiver Auftrag bindet
const orderDiv=()=>Math.min(.6,S.orders.length*ORD_SH);   // dieser Anteil erzeugt keine regulären Einnahmen
const VARIANTS=[{n:'Dämmplatte glatt',need:'presse',m:1},{n:'Dämmplatte mit Latex-Beschichtung',need:'presse',m:1.25},{n:'Dämmplatte mit Nut & Feder',need:'profil',m:1.4},{n:'Nut & Feder, Latex, palettiert',need:'verpack',m:1.7}];
function genOffer(){const lq=lineQ().q;if(lq<=0)return;const vs=VARIANTS.filter(v=>typeBuilt(TI[v.need]));if(!vs.length)return;const vr=vs[Math.floor(Math.random()*vs.length)];const hard=Math.random();const dur=Math.round((150+Math.random()*330));const f=1.2+hard*.7+0.02*rl('ord');
 const names=['Holzbau Huber','Baustoffhandel Nord','Sanierungs-GU','Baumarkt-Kette','Fertighaus Süd','Zimmerei Alpina'];
 const cl=CLASSES[Math.min(CLASSES.length-1,Math.floor(Math.random()*Math.random()*3*(1+rl('ord')/10)))],th=THICK[Math.floor(Math.random()*THICK.length)];
 const sh0=ORD_SH,tg=lq*dur*sh0*(.55+hard*.4),uRev=TYPES[TI[lastProd()]].val*priceMult()*xM()*INC_SCALE;
 S.offers.push({id:Math.random(),cust:names[Math.floor(Math.random()*names.length)],dur,target:tg,variant:vr.n+' '+th.mm+' mm',cls:cl.n,minq:cl.minq,reward:tg*uRev*(1.35+hard*.45)*vr.m*cl.m*th.m*(1+.08*rl('ord')),f:.9+hard*.9,exp:now()+150000});if(S.i4)i4AdjustOffer(S.offers[S.offers.length-1]);}
function acceptOffer(id){const k=S.offers.findIndex(o=>o.id===id);if(k<0||S.orders.length>=ORD_MAX())return SFX.err();const o=S.offers.splice(k,1)[0];o.end=now()+o.dur*1000;o.prog=0;o.ship=0;o.qs=0;S.bn=(S.bn||0)+1;o.bn=S.bn;S.orders.push(o);SFX.up();render(true);}
function declineOffer(id){S.offers=S.offers.filter(o=>o.id!==id);render(true);}
/* ---------- Fertigwarenlager, Reservierung, Abhol-LKW (V3 §17–18) ----------
   Auftragsproduktion landet im Lager (o.prog = reservierte Ware je Auftrag, o.ship = abgeholt).
   Ein Teil der freien Produktion (kein Auftrag) wird ebenfalls eingelagert (S.fgFree) und erst beim
   Lagerverkauf ausgezahlt – derselbe Betrag, der der Kasse entzogen wurde. Ist das Lager voll, stoppt die Auftragsproduktion.
   Bei 50 % (Teillieferung) bzw. 100 % bucht der Kunde einen Abhol-LKW; freie Ware bucht einen eigenen LKW.
   Bezahlt wird bei Abholung. t0 ist der Start der sichtbaren Zufahrt (nur Optik, Wirtschaft hängt an eta). */
const FG_KEEP=0.18;
let FG_HOLD=0,FG_INC=0;
const fgCap=()=>Math.max(60,lineQ().q*ORD_SH*300*(1+.5*(S.fgLv||0)));
const fgReserved=()=>S.orders.reduce((a,o)=>a+Math.max(0,(o.prog||0)-(o.ship||0)),0);
const fgStock=()=>fgReserved()+(S.fgFree||0);
const fgFreeMax=()=>fgCap()*0.22;
const fgUpCost=()=>Math.max(500,income()*600)*Math.pow(2.2,S.fgLv||0);
function fgUpgrade(){const c=fgUpCost();if((S.fgLv||0)>=5||S.money<c)return SFX.err();S.money-=c;S.fgLv=(S.fgLv||0)+1;dirty();SFX.up();render(true);}
/* Dieselben Verkäufer wie im Hackschnitzelhandel: sie verkürzen nur die Abholzeit, nicht den Lagererlös. */
const sellerWait=()=>1+(typeof SELL==='number'?SELL:0)+0.06*((S.trade&&S.trade.seller)||0);
const pickupDelay=()=>90/((1+.15*rl('trk'))*sellerWait());
const fgBookAt=()=>S.trade&&S.trade.auto?0.45:0.82;
function shipPay(o,amt){const sh=amt/o.target;let pay=o.reward*sh;const qa=o.prog>0&&o.qs?o.qs/o.prog:quality();let bad=false;
 if(o.minq&&labActive()&&qa<o.minq){bad=true;const f=Math.min(.6,(o.minq-qa)*3);complain('Charge C-'+(o.bn||0)+' · '+o.cust+': Qualitätsklasse '+o.cls+' nicht erreicht (Ø Q '+nf0(qa*100)+' % < '+nf0(o.minq*100)+' %)',0,o.why||weakest());S.stats.refunds+=pay*f;if(S.compl[0]){S.compl[0].amt=pay*f;S.compl[0].bn=o.bn||0;}toast('Rückerstattung '+eur(pay*f));pay*=1-f;}
 (S.blog=S.blog||[]).unshift({bn:o.bn||0,cust:o.cust,q:qa,minq:o.minq||0,amt,bad,why:bad?(o.why||''):'',free:0});if(S.blog.length>12)S.blog.pop();
 S.money+=pay;S.run+=pay;S.total+=pay;S.stats.shipped=(S.stats.shipped||0)+1;dirty();return pay;}
/* Freie Lagerware: FG_KEEP der freien Produktion (Wert) wird dem Pot entzogen und hier gebucht. Verkauf zahlt genau diesen Wert. */
function fgShip(tr){tr=tr||{};const have=S.fgFree||0;const amt=Math.min(tr.amt!=null?tr.amt:have,have);if(!(amt>1e-9))return 0;
 const val=have>1e-12?(S.fgFreeVal||0)*(amt/have):0;
 S.fgFree=have-amt;S.fgFreeVal=Math.max(0,(S.fgFreeVal||0)-val);if(S.fgFree<1e-8){S.fgFree=0;S.fgFreeVal=0;}
 let qa=quality(),bn=tr.bn||0,why='';const b=S.fgB;
 if(b&&b.qty>0){qa=b.qs/b.qty;bn=b.bn||bn;why=b.why||'';const take=Math.min(b.qty,amt);b.qty-=take;b.qs-=qa*take;if(b.qty<1e-6)S.fgB=null;}
 let pay=val,bad=false;
 if(labActive()&&qa<0.85&&pay>0){bad=true;const f=Math.min(.6,(0.85-qa)*3);const ref=pay*f;pay-=ref;noteComplaint('Charge C-'+bn+' · Lagerverkauf: Ø Q '+nf0(qa*100)+' % < 85 %',ref,why||weakest(),bn);}
 (S.blog=S.blog||[]).unshift({bn,cust:'Lagerverkauf',q:qa,minq:labActive()?0.85:0,amt,bad,why:bad?(why||''):'',free:1});if(S.blog.length>12)S.blog.pop();
 S.money+=pay;S.run+=pay;S.total+=pay;S.stats.fgSold=(S.stats.fgSold||0)+1;dirty();toast('Lagerverkauf: +'+eur(pay));SFX.coin();return pay;}
function fgSellNow(){if(!((S.fgFree||0)>1e-6))return SFX.err();S.fgTruck=null;const pay=fgShip({amt:S.fgFree,val:S.fgFreeVal,bn:S.fgB&&S.fgB.bn});render(true);return pay;}
function fgTick(dt){FG_HOLD=0;FG_INC=0;if(!(dt>0))return 0;const inc=income();FG_INC=inc*dt;const t=now();
 if(S.fgTruck&&t>=S.fgTruck.eta){const bn=S.fgTruck.bn;S.fgTruck=null;fgShip({amt:S.fgFree,bn});}
 if(!halted()){const qf=lineQ().q*(1-orderDiv());
  if(qf>1e-9&&inc>0){const room=Math.max(0,Math.min(fgFreeMax()-(S.fgFree||0),fgCap()-fgStock()));
   const add=Math.min(room,qf*FG_KEEP*dt);
   if(add>1e-12){const uv=incomeBase()/qf;let val=add*uv*arrearsF();val=Math.min(val,Math.max(0,FG_INC-FG_HOLD));
    S.fgFree=(S.fgFree||0)+add;S.fgFreeVal=(S.fgFreeVal||0)+val;FG_HOLD+=val;
    if(!S.fgB||!(S.fgB.qty>=0)){S.bn=(S.bn||0)+1;S.fgB={bn:S.bn,qty:0,qs:0,why:''};}
    const qq=quality();S.fgB.qty+=add;S.fgB.qs=(S.fgB.qs||0)+add*qq;if(labActive()&&qq<0.85&&!S.fgB.why)S.fgB.why=weakest();}}}
 if(!S.fgTruck&&(S.fgFree||0)>=Math.max(8,fgFreeMax()*fgBookAt()))S.fgTruck={eta:t+pickupDelay()*1000,t0:t,bn:S.fgB?S.fgB.bn:(S.bn||0)};
 return FG_HOLD;}
function ordersTick(dt,q,osh,t){
 const cap=fgCap();let stock=fgStock();
 for(let k=S.orders.length-1;k>=0;k--){const o=S.orders[k];o.ship=o.ship||0;
  if(o.prog<o.target){const add=Math.min(q*osh*dt,o.target-o.prog,Math.max(0,cap-stock));if(q*osh*dt>add+1e-9)S.stats.fgBlocked=(S.stats.fgBlocked||0)+(q*osh*dt-add);o.prog+=add;stock+=add;if(add>0){const qq=quality();o.qs=(o.qs||0)+add*qq;if(qq<(o.minq||0)&&!o.why)o.why=weakest();}}
  const pend=Math.min(o.prog,o.target)-o.ship;
  if(!o.truck&&pend>1e-9&&(o.prog>=o.target||pend>=o.target*.5)){o.truck={eta:t+pickupDelay()*1000,t0:t,amt:pend,fin:o.prog>=o.target};}
  if(o.truck&&t>=o.truck.eta){const amt=o.truck.amt,fin=o.truck.fin;o.truck=null;o.ship+=amt;const pay=shipPay(o,amt);toast((fin?'Abholung komplett: ':'Teillieferung: ')+o.cust+' +'+eur(pay));SFX.coin();
   if(fin||o.ship>=o.target-1e-9){S.orders.splice(k,1);S.rep++;S.stats.orders++;if(o.risk>0&&i4rnd()<o.risk)complain('Reklamation '+o.cust+(o.mk?' ('+I4MK[o.mk].n+')':''),o.reward*.25,'Qualität unter Marktanforderung');toast('Auftrag erfüllt: '+o.cust+' · Ruf '+S.rep);SFX.up();}render(true);continue;}
  if(t>o.end&&o.prog<o.target){const left=o.prog-o.ship;if(left>0){const pay=o.reward*(left/o.target)*.4;S.money+=pay;S.run+=pay;S.total+=pay;toast('Restware zum Notpreis verkauft: +'+eur(pay));}
   S.orders.splice(k,1);S.stats.fails++;toast('Auftrag verfehlt: '+o.cust);SFX.err();render(true);}}
}
/* Zahlungen: Löhne 'w' und Betriebskosten 'o' werden gebucht; fehlt Geld, entsteht ein Rückstand (S.owed), der zuerst beglichen wird.
   Folgen des Rückstands: Moral sinkt (Löhne), Produktion sinkt bis auf 25 % (Betriebskosten) – kein kostenloser Betrieb bei leerer Kasse. */
function owedInit(){if(!S.owed||typeof S.owed!=='object')S.owed={w:0,o:0};if(!(S.owed.w>=0))S.owed.w=0;if(!(S.owed.o>=0))S.owed.o=0;return S.owed;}
function payDue(kind,amount){const ow=owedInit();if(!(amount>=0))amount=0;const avail=Math.max(0,S.money);
 const settle=Math.min(avail,ow[kind]);if(settle>0){S.money-=settle;ow[kind]-=settle;S.stats[kind==='w'?'wages':'energy']=(S.stats[kind==='w'?'wages':'energy']||0)+settle;}
 const avail2=Math.max(0,S.money),paid=Math.min(avail2,amount);S.money-=paid;ow[kind]+=amount-paid;
 S.stats[kind==='w'?'wages':'energy']=(S.stats[kind==='w'?'wages':'energy']||0)+paid;if(ow[kind]<1e-9)ow[kind]=0;}
const owedMoraleHit=()=>(S.owed&&S.owed.w>0)?15:0;
const arrearsF=()=>{const o=S.owed&&S.owed.o>0?S.owed.o:0;if(!(o>0))return 1;const r=Math.max(1e-9,opexRateRaw()*120);return Math.max(.25,Math.min(1,1-o/r));};
function coreTick(dt){
 apTick(dt);labTick(dt);finTick(dt);exTick(dt);i4Tick(dt);
 staffTick(dt);applicantTick(dt);
 payDue('o',opexRate()*dt);
 const t=now();const q0=lineQ().q;logisticsTick(dt,halted()?0:q0);const q=halted()?0:q0;
 const osh=S.orders.length?orderDiv()/S.orders.length:0;
 ordersTick(dt,q,osh,t);
 fgTick(dt);
 S.offers=S.offers.filter(o=>o.exp>t);
 if(t>S.nextOffer){S.nextOffer=t+(180+Math.random()*240)*1000/(1+0.12*rl('ord'));if(S.offers.length<3){genOffer();toast('Neue Kundenanfrage – siehe Tab „Aufträge“');render(true);}}
 if(S.ev&&S.ev.end<=t){S.ev=null;dirty();toast('Marktlage normalisiert sich.');}
 if(!S.ev&&t>S.nextEv){S.nextEv=t+(480+Math.random()*480)*1000;const r=Math.random();
  S.ev=r<.4?{n:'Bauboom',m:1.5,end:t+150000}:r<.75?{n:'Holzpreis-Schock',m:.7,end:t+180000}:{n:'Energiepreis-Spitze',m:.8,end:t+120000};dirty();toast(S.ev.n+': Einnahmen ×'+String(S.ev.m).replace('.',',')+' für '+Math.round((S.ev.end-t)/60000*10)/10+' Min.');}
 checkTimers();}
function formatDuration(sec){sec=Math.max(0,Math.round(sec));const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+' h '+String(m).padStart(2,'0')+' m':m?m+' min '+String(s).padStart(2,'0')+' s':s+' s';}
/* HTML-Escaping für alle aus Spielstand/Eingabe stammenden Texte */
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function showModal(h){$('modal').innerHTML=`<div class="modal"><div class="box">${h}</div></div>`;}
const closeModal=()=>{$('modal').innerHTML='';};
/* Prestige: Aktien = Währung für Fähigkeitspunkte (kein Einnahmenmultiplikator). Dauerbonus nur über PBONUS (+10…+50 %). */
const aktienGain=()=>Math.floor(Math.sqrt(S.run/5e9));
const spGain=np=>np+Math.min(5,Math.floor(Math.sqrt(aktienGain())/2));
const PNEED=pl=>5e9*Math.pow(6,pl);
const PNAME=['Werksleiter','Betriebsleiter','Standortleiter','Werkdirektor','Geschäftsführer','Konzernchef'];
const CARRY=[0,0,1,2,3,5];                                   // übernehmbare Mitarbeiter je neuer Stufe
const SKILLS=[
 {id:'inc',n:'Verhandlungsgeschick',d:'+5 % Einnahmen je Stufe',max:5},
 {id:'pot',n:'Große Kasse',d:'+10 % Kassenfüllung je Stufe',max:5},
 {id:'res',n:'Forschungstempo',d:'−8 % Forschungszeit je Stufe',max:5},
 {id:'bld',n:'Bautrupp',d:'−10 % Bauzeit je Stufe',max:5},
 {id:'cash',n:'Startkapital',d:'Mehr Geld nach dem Neustart (10 k €, 100 k € …)',max:5}];
const skCost=l=>l+1;
function buySkill(id){const s=SKILLS.find(x=>x.id===id),l=(S.sk[id]||0);if(l>=s.max||S.sp<skCost(l))return SFX.err();S.sp-=skCost(l);S.sk[id]=l+1;dirty();SFX.up();render(true);}
/* Voraussetzungen: Umsatz, Ausbau (gebaute Anlagentypen), Ruf, Qualität (wenn Labor aktiv) */
function pReqs(){const np=(S.pl||0)+1,builtT=TYPES.filter((t,k)=>typeBuilt(k)).length;
 const r=[{t:'Umsatz '+eur(PNEED(S.pl||0)),ok:S.run>=PNEED(S.pl||0)},{t:'Anlagen gebaut: '+builtT+' / '+Math.min(TYPES.length,9+np),ok:builtT>=Math.min(TYPES.length,9+np)},{t:'Ruf ≥ '+np*4+' (jetzt '+S.rep+')',ok:S.rep>=np*4}];
 if(labActive())r.push({t:'Qualität ≥ 85 % (jetzt '+nf0(quality()*100)+' %)',ok:quality()>=.85});return r;}
const pReady=()=>(S.pl||0)<5&&aktienGain()>=1&&pReqs().every(x=>x.ok);
function carryList(){return (S.carry||[]).filter(id=>S.staff.some(e=>e.id===id));}
function toggleCarry(id){const np=(S.pl||0)+1;S.carry=S.carry||[];const k=S.carry.indexOf(id);if(k>=0)S.carry.splice(k,1);else if(S.carry.length<CARRY[np])S.carry.push(id);else return SFX.err();prestige(true);}
function prestige(re){if(!re&&!pReady())return;const g=aktienGain(),np=(S.pl||0)+1;if(!re)S.carry=[];
 const nc=CARRY[np];
 const carryH=nc>0?`<div class="kv">Mitarbeiter übernehmen<b>${carryList().length} / ${nc}</b></div>${S.staff.map(e=>`<div class="btnrow" style="margin:3px 0"><button class="btn ${carryList().includes(e.id)?'gr':''}" style="flex:1" onclick="toggleCarry(${e.id})">${carryList().includes(e.id)?'✓ ':''}${esc(e.name)} · ${ROLES[e.role].n} Stufe ${e.lvl}</button></div>`).join('')}`:'<div class="kv">Mitarbeiter<b>werden entlassen (ab Stufe 2 übernehmbar)</b></div>';
 showModal(`<h1>Stufe ${np}: ${PNAME[np]}</h1><p>Vorschau:</p><div class="card"><div class="kv">Aktien<b>+${g}</b></div><div class="kv">Dauerbonus Stufe ${np}<b>+${PBONUS[np]*100} % Einnahmen</b></div><div class="kv">Fähigkeitspunkte<b>+${spGain(np)}</b></div>${carryH}</div><p>Branche für das neue Werk:</p><div class="seg">${WORLDS.map((w,k)=>`<button class="${(S.nw!=null?S.nw:(S.world||0))===k?'on':''}" ${w.pl>np?'disabled':''} onclick="pickWorld(${k})">${w.n}</button>`).join('')}</div><p>Zurückgesetzt: Anlagen, Geld, Forschung (außer Zertifikate), Grundstück, Kredit, Layouts (sie beziehen sich auf die alten Anlagen), Lager und Ersatzteile. Es bleiben: Ziele, Ruf, Aktien, Zertifikate, Fähigkeiten, Prestige-Stufe, Farbschema, Branche.</p><div class="btnrow"><button class="btn gr" onclick="doPrestige()">Ja, Stufe ${np} starten</button><button class="btn" onclick="closeModal()">Abbrechen</button></div>`);}
function doPrestige(){if(!pReady())return closeModal();const g=aktienGain(),np=(S.pl||0)+1;
 try{saveSlotBackup&&saveSlotBackup('vor-prestige');}catch(e){}
 const keepIds=new Set(carryList());const pt0=S.pt||0;
 const carried=S.staff.filter(e=>keepIds.has(e.id)).slice(0,CARRY[np]).map(e=>Object.assign({},e,{unit:-1,absent:0,end:Math.max(e.end-pt0,3600),sh:null}));
 S=newState({aw:S.aw,res:{fsc:S.res.fsc||0,nat:S.res.nat||0,epd:S.res.epd||0},aktien:S.aktien+g,total:S.total,goals:S.goals,mute:S.mute,rep:S.rep,stats:S.stats,theme:S.theme,world:S.nw!=null?S.nw:(S.world||0),layouts:[],pl:np,sp:(S.sp||0)+spGain(np),sk:S.sk,staff:carried});
 S.pt=0;sanitizeState();closeModal();FX.clear();dirty();render(true);toast('Stufe '+np+': '+PNAME[np]+' · +'+g+' Aktien');}
function resetAll(){try{saveSlotBackup('vor-löschen');localStorage.removeItem(KEY);}catch(e){}S=newState();closeModal();FX.clear();dirty();render(true);}
