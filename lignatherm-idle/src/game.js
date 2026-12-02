'use strict';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rnd=Math.random;
const SUF=['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc'];
function fmt(n){if(!isFinite(n))return '∞';if(n<1000)return n<10?n.toFixed(2).replace('.',','):n<100?n.toFixed(1).replace('.',','):String(Math.floor(n));
 const e=Math.floor(Math.log10(n)/3);if(e>=SUF.length)return n.toExponential(2).replace('.',',').replace('e+','e');const v=n/Math.pow(10,e*3);return v.toFixed(v<10?2:v<100?1:0).replace('.',',')+' '+SUF[e];}
const eur=n=>fmt(n)+' €';
/* ---------- Stationen (nach euren Anlagen) ---------- */
const ST=[
 {id:'annahme',n:'Hackschnitzel-Annahme',gx:0,gy:0,build:0,upg:20,val:8,prod:'Hackschnitzel',d:'LKW kippen ab, das Walzensieb trennt den Überlauf. Silos 1–3 puffern das Holz (Rinde < 0,5 %).'},
 {id:'energie',n:'Energieanlage (Rostfeuerung)',gx:0,gy:2,build:8e3,upg:30,d:'Dampfkessel mit 23,1 MW und 31,7 t/h Dampf bei 20 bar. Verfeuert Rinde, Restholz und Altholz A3.'},
 {id:'refiner',n:'Druckzerfaserung (Refiner)',gx:2,gy:0,build:1.5e5,upg:250,val:40,prod:'Fasern',d:'ANDRITZ: Vordämpfer, Kocher (ca. 4 min unter Druck) und Refiner bis 1.600 kW – 3 bis 10 t Faser pro Stunde.'},
 {id:'trockner',n:'Trockner & Leimdosierung',gx:4,gy:0,build:6e6,upg:4e3,val:140,prod:'Trockenfasern',d:'Fasertrocknung (ca. 10,3 MW Wärme), Filter F1–F4 und Leimdosierung.'},
 {id:'form',n:'Formstation & Vorpresse',gx:6,gy:0,build:1.2e8,upg:80e3,val:480,prod:'Fasermatten',d:'Streuen der Fasermatte, Faserbandwaage und Vorpresse auf dem Formstrang.'},
 {id:'wasser',n:'Eindampfanlage & Wasser (GEA)',gx:4,gy:4,build:1.5e9,upg:2.5e6,d:'Presswasser wird eingedampft: Kondensat für den Prozessdampf, Konzentrat zum Kessel. Dazu Umkehrosmose.'},
 {id:'presse',n:'Dampfpresse',gx:6,gy:2,build:1.2e10,upg:60e6,val:2200,prod:'Rohplatten',d:'Härtet die Matte mit Prozessdampf (16 bar) zur Rohplatte aus. Das Presswasser geht in die Eindampfanlage.'},
 {id:'saege',n:'Diagonalsäge & Profilierer',gx:4,gy:2,build:1.2e11,upg:2.2e9,val:10000,prod:'Profilierte Platten',d:'Besäumt die Platten und fräst Nut & Feder. Der Verschnitt wandert in den Kessel.'},
 {id:'lager',n:'Lager & LKW-Verladung',gx:2,gy:2,build:1.5e12,upg:90e9,val:50000,prod:'Dämmplatten (LKW)',d:'Fertige Dämmplatten werden gelagert und auf LKW verladen – hier wird das Geld verdient.'}];
const ORDER=['annahme','energie','refiner','trockner','form','wasser','presse','saege','lager'];
const PRODCHAIN=['annahme','refiner','trockner','form','presse','saege','lager'];
const IDX=Object.fromEntries(ST.map((s,i)=>[s.id,i]));
const MS=[[10,2],[25,2],[50,2],[100,2],[200,3],[350,3],[500,4],[700,4],[1000,5]];
const G_UP=1.095;
const LVCAP=[25,50,100,200,350,600,1000];                 // Level-Obergrenzen je Ausbaustufe (Modernisierung)
const BT=[0,30,120,600,2400,7200,14400,28800,43200];   // Bauzeit je Station (s)
const MODT=[90,600,2400,7200,18000,43200];                // Dauer der Modernisierungen (s)
const RES=[
 {id:'price',n:'Verkaufsverhandlung',d:'+12 % Verkaufspreise je Stufe',max:30,c:l=>6e3*Math.pow(3.1,l),t:l=>45*Math.pow(1.55,l)},
 {id:'flow',n:'Prozessoptimierung',d:'+8 % Kapazität aller Anlagen je Stufe',max:30,c:l=>2.5e4*Math.pow(3.3,l),t:l=>70*Math.pow(1.55,l)},
 {id:'offline',n:'Nachtschicht',d:'+10 % Ertrag, während du weg bist (Basis 50 %)',max:5,c:l=>4e5*Math.pow(9,l),t:l=>900*Math.pow(3,l)},
 {id:'auto',n:'Instandhaltungsteam',d:'Störungen werden automatisch behoben',max:1,c:l=>1.5e6,t:l=>1500},
 {id:'ord',n:'Vertriebsnetz',d:'Mehr und besser bezahlte Kundenaufträge je Stufe',max:10,c:l=>8e5*Math.pow(4,l),t:l=>400*Math.pow(1.9,l)},
 {id:'fsc',n:'FSC/PEFC-Zertifikat',d:'+15 % Einnahmen',max:1,c:l=>6e6,t:l=>2400},
 {id:'nat',n:'natureplus-Zeichen',d:'+25 % Einnahmen',max:1,c:l=>4e10,t:l=>21600},
 {id:'epd',n:'EPD (Umweltdeklaration)',d:'+40 % Einnahmen',max:1,c:l=>9e12,t:l=>64800}];
/* ---------- Zustand ---------- */
const KEY='lignatherm_idle_v3';
let S=null,CLOCK=null;
const now=()=>CLOCK!==null?CLOCK:Date.now();
function newState(keep){
 const t=now();
 const s={v:3,saved:t,money:25,run:0,total:0,lv:ST.map((x,i)=>i===0?1:0),wk:ST.map(()=>0),broken:ST.map(()=>0),ct:ST.map(()=>0),bt:ST.map(()=>0),ut:ST.map(()=>0),
  res:{},rq:[],aktien:0,rep:0,boostUntil:0,boostCd:0,buyMul:1,goals:{},mute:false,nextBreak:t+80000,nextBonus:t+60000,
  offers:[],orders:[],nextOffer:t+90000,ev:null,nextEv:t+420000,stats:{orders:0,fails:0}};
 if(keep){s.res=keep.res;s.aktien=keep.aktien;s.total=keep.total;s.goals=keep.goals;s.mute=keep.mute;s.rep=keep.rep||0;s.stats=keep.stats||s.stats;}
 return s;}
const constructing=i=>S.bt[i]>now();
const modernizing=i=>S.ut[i]>now();
const built=i=>S.lv[i]>0&&!constructing(i);
const rl=id=>S.res[id]||0;
function msMult(L){let m=1;for(const [l,f] of MS)if(L>=l)m*=f;return m;}
const lvCap=i=>LVCAP[S.ct[i]];
function cap(i){if(!built(i))return 0;const L=S.lv[i];let c=L*msMult(L)*(1+0.25*S.wk[i])*(1+0.08*rl('flow'));if(S.broken[i])c*=0.3;if(modernizing(i))c*=0.4;return c;}
function lastProd(){let p=0;PRODCHAIN.forEach((id,k)=>{if(built(IDX[id]))p=k;});return PRODCHAIN[p];}
function lineQ(){ // weiches Minimum: die schwächste Anlage bremst am meisten, jede Verbesserung hilft etwas
 let sum=0,who=-1,mn=Infinity,n=0;const ids=[];
 for(const id of PRODCHAIN){const i=IDX[id];if(!built(i))break;ids.push(i);}
 for(const id of ['energie','wasser']){const i=IDX[id];if(built(i))ids.push(i);}
 for(const i of ids){const c=cap(i);sum+=Math.pow(c,-2);n++;if(c<mn){mn=c;who=i;}}
 return {q:n?Math.pow(sum,-0.5):0,who};}
const evMult=()=>S.ev&&S.ev.end>now()?S.ev.m:1;
function priceMult(){let m=(1+0.12*rl('price'))*(1+0.1*S.aktien)*(1+0.02*Math.min(S.rep,60))*(1+0.015*Object.keys(S.goals).length);
 if(rl('fsc'))m*=1.15;if(rl('nat'))m*=1.25;if(rl('epd'))m*=1.4;if(now()<S.boostUntil)m*=2;return m*evMult();}
let _inc=0,_incT=0;
function income(){const n=performance.now();if(n-_incT<120)return _inc;_incT=n;_inc=lineQ().q*ST[IDX[lastProd()]].val*priceMult();return _inc;}
function dirty(){_incT=0;}
const upCost=(i,n)=>ST[i].upg*Math.pow(G_UP,S.lv[i])*(Math.pow(G_UP,n)-1)/(G_UP-1);
function maxBuy(i){const room=lvCap(i)-S.lv[i];let n=0,m=S.money,c=ST[i].upg*Math.pow(G_UP,S.lv[i]);while(n<room&&n<1000&&m>=c){m-=c;c*=G_UP;n++;}return n;}
const wkCost=i=>ST[i].upg*60*Math.pow(6,S.wk[i]);
const modCost=i=>ST[i].upg*Math.pow(G_UP,lvCap(i))*(9+3*S.ct[i]);
const modTime=i=>MODT[Math.min(S.ct[i],MODT.length-1)]*(1+i*.3);
const speedCost=(sec)=>Math.max(1,sec)*(income()*2.2+ST[IDX.annahme].upg);
function nextBuild(){for(const id of ORDER)if(!S.lv[IDX[id]])return IDX[id];return -1;}
const anyBuilding=()=>ST.some((s,i)=>constructing(i));
const startLevel=()=>Math.max(1,Math.floor(0.5*Math.max(...S.lv)));
const minLv=()=>Math.min(...S.lv.filter(l=>l>0));
const totW=()=>S.wk.reduce((a,b)=>a+b,0);
/* ---------- Ziele ---------- */
const GOALS=[];
ORDER.slice(1).forEach((id,k)=>GOALS.push({k:'b_'+id,o:10+k*10,t:'Baue: '+ST[IDX[id]].n,chk:()=>built(IDX[id]),pr:()=>built(IDX[id])?1:0}));
[10,25,50,100,150,200,300,400,500,700,1000].forEach(L=>GOALS.push({k:'l'+L,o:4+L*0.35,t:'Alle Anlagen auf Level '+L,chk:()=>minLv()>=L,pr:()=>Math.min(1,minLv()/L)}));
[3,6,10,20,30,40].forEach(n=>GOALS.push({k:'w'+n,o:8+n*1.6,t:n+' Mitarbeiter einstellen',chk:()=>totW()>=n,pr:()=>totW()/n}));
[1e3,1e5,1e7,1e9,1e11,1e13,1e15,1e17,1e19].forEach((v,k)=>GOALS.push({k:'e'+k,o:6+k*14,t:'Verdiene insgesamt '+eur(v),chk:()=>S.run>=v,pr:()=>Math.min(1,Math.log10(1+S.run)/Math.log10(v))}));
[1,5,15,30,60].forEach(n=>GOALS.push({k:'o'+n,o:20+n*2,t:'Erfülle '+n+' Kundenaufträge',chk:()=>S.stats.orders>=n,pr:()=>Math.min(1,S.stats.orders/n)}));
[1,3,6,9].forEach(n=>GOALS.push({k:'m'+n,o:30+n*5,t:'Schließe '+n+' Modernisierungen ab',chk:()=>S.ct.reduce((a,b)=>a+b,0)>=n,pr:()=>Math.min(1,S.ct.reduce((a,b)=>a+b,0)/n)}));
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
function toast(t){const tb=$('toast');const d=document.createElement('div');d.textContent=t;tb.appendChild(d);while(tb.children.length>3)tb.firstChild.remove();setTimeout(()=>d.remove(),3700);}
function buy(i,mul){const room=lvCap(i)-S.lv[i];if(room<=0)return SFX.err();let n=mul==='max'?maxBuy(i):Math.min(mul,room);if(n<1)return SFX.err();const c=upCost(i,n);if(S.money<c)return SFX.err();
 const before=msMult(S.lv[i]);S.money-=c;S.lv[i]+=n;dirty();if(msMult(S.lv[i])>before){toast('Meilenstein: '+ST[i].n+' ×'+(msMult(S.lv[i])/before));SFX.build();}else SFX.up();
 FX.pop(i,'Lv '+S.lv[i],'#fff');render(true);}
function hire(i){if(S.wk[i]>=5||S.money<wkCost(i))return SFX.err();S.money-=wkCost(i);S.wk[i]++;dirty();SFX.up();toast('Mitarbeiter eingestellt');render(true);}
function build(i){if(nextBuild()!==i||S.money<ST[i].build||anyBuilding())return SFX.err();S.money-=ST[i].build;S.lv[i]=startLevel();S.ct[i]=Math.max(0,LVCAP.findIndex(c=>c>=S.lv[i]));S.bt[i]=now()+BT[i]*1000;dirty();SFX.build();toast('Bau gestartet: '+ST[i].n+(BT[i]?' ('+fmtT(BT[i])+')':''));FX.pop(i,'Bau!','#ffe45c');render(true);}
function speedBuild(i){const sec=(S.bt[i]-now())/1000;if(sec<=0)return;const c=speedCost(sec);if(S.money<c)return SFX.err();S.money-=c;S.bt[i]=now();dirty();SFX.build();toast('Bau beschleunigt');render(true);}
function modernize(i){if(S.lv[i]<lvCap(i)||S.ct[i]>=LVCAP.length-1||modernizing(i))return SFX.err();const c=modCost(i);if(S.money<c)return SFX.err();S.money-=c;S.ut[i]=now()+modTime(i)*1000;dirty();SFX.build();toast('Modernisierung gestartet: '+ST[i].n);render(true);}
function speedMod(i){const sec=(S.ut[i]-now())/1000;if(sec<=0)return;const c=speedCost(sec);if(S.money<c)return SFX.err();S.money-=c;S.ut[i]=now();checkTimers();SFX.build();render(true);}
function repair(i){if(!S.broken[i])return;S.broken[i]=0;dirty();SFX.fix();FX.pop(i,'repariert','#fff');render(true);}
const resSlots=()=>1+(S.aktien>=5?1:0);
function startRes(id){const r=RES.find(x=>x.id===id),l=rl(id);if(l>=r.max||S.rq.length>=resSlots()||S.rq.some(q=>q.id===id))return SFX.err();const c=r.c(l);if(S.money<c)return SFX.err();S.money-=c;S.rq.push({id,end:now()+r.t(l)*1000,dur:r.t(l)*1000});dirty();SFX.up();toast('Forschung gestartet: '+r.n+' ('+fmtT(r.t(l))+')');render(true);}
function speedRes(id){const q=S.rq.find(x=>x.id===id);if(!q)return;const sec=(q.end-now())/1000,c=speedCost(sec)*1.5;if(S.money<c)return SFX.err();S.money-=c;q.end=now();checkTimers();SFX.build();render(true);}
function checkTimers(){const t=now();
 for(let i=0;i<ST.length;i++){if(S.ut[i]&&S.ut[i]<=t){S.ut[i]=0;S.ct[i]=Math.min(S.ct[i]+1,LVCAP.length-1);dirty();toast('Modernisierung abgeschlossen: '+ST[i].n+' – Level-Grenze '+LVCAP[S.ct[i]]);SFX.build();FX.pop(i,'Fertig!','#ffe45c');render(true);}
  if(S.bt[i]&&S.bt[i]<=t){S.bt[i]=0;dirty();toast('Fertiggestellt: '+ST[i].n);SFX.build();FX.pop(i,'Fertig!','#ffe45c');render(true);}}
 for(let k=S.rq.length-1;k>=0;k--){const q=S.rq[k];if(q.end<=t){const r=RES.find(x=>x.id===q.id);S.res[q.id]=rl(q.id)+1;S.rq.splice(k,1);dirty();toast('Forschung abgeschlossen: '+r.n+' → Stufe '+S.res[q.id]);SFX.up();render(true);}}}
function boost(){const t=now();if(t<S.boostCd)return;S.boostUntil=t+120000;S.boostCd=t+600000;dirty();SFX.build();toast('Schichtprämie: ×2 Einnahmen für 2 Minuten!');render(true);}
/* ---------- Kundenaufträge ---------- */
const ORD_MAX=()=>2+(rl('ord')>=5?1:0);
function genOffer(){const lq=lineQ().q;if(lq<=0)return;const hard=Math.random();const dur=Math.round((150+Math.random()*330));const f=1.2+hard*.7+0.02*rl('ord');
 const names=['Holzbau Huber','Baustoffhandel Nord','Sanierungs-GU','Baumarkt-Kette','Fertighaus Süd','Zimmerei Alpina'];
 S.offers.push({id:Math.random(),cust:names[Math.floor(Math.random()*names.length)],dur,target:lq*dur*f,reward:income()*dur*(2.4+f*2.2)*(1+.08*rl('ord')),f,exp:now()+150000});}
function acceptOffer(id){const k=S.offers.findIndex(o=>o.id===id);if(k<0||S.orders.length>=ORD_MAX())return SFX.err();const o=S.offers.splice(k,1)[0];o.end=now()+o.dur*1000;o.prog=0;S.orders.push(o);SFX.up();render(true);}
function declineOffer(id){S.offers=S.offers.filter(o=>o.id!==id);render(true);}
function coreTick(dt){
 const t=now();const q=lineQ().q;
 // Aufträge
 for(let k=S.orders.length-1;k>=0;k--){const o=S.orders[k];o.prog+=q*dt;
  if(o.prog>=o.target){S.orders.splice(k,1);S.money+=o.reward;S.run+=o.reward;S.total+=o.reward;S.rep++;S.stats.orders++;dirty();toast('Auftrag erfüllt: '+o.cust+' +'+eur(o.reward)+' · Ruf '+S.rep);SFX.up();render(true);}
  else if(t>o.end){S.orders.splice(k,1);S.stats.fails++;toast('Auftrag verfehlt: '+o.cust);SFX.err();render(true);}}
 S.offers=S.offers.filter(o=>o.exp>t);
 if(t>S.nextOffer){S.nextOffer=t+(150+Math.random()*210)*1000/(1+0.12*rl('ord'));if(S.offers.length<3){genOffer();toast('Neue Kundenanfrage – siehe Tab „Aufträge“');render(true);}}
 // Marktereignisse
 if(S.ev&&S.ev.end<=t){S.ev=null;dirty();toast('Marktlage normalisiert sich.');}
 if(!S.ev&&t>S.nextEv){S.nextEv=t+(420+Math.random()*420)*1000;const r=Math.random();
  S.ev=r<.4?{n:'Bauboom',m:1.5,end:t+150000}:r<.75?{n:'Holzpreis-Schock',m:.7,end:t+180000}:{n:'Energiepreis-Spitze',m:.8,end:t+120000};dirty();toast(S.ev.n+': Einnahmen ×'+String(S.ev.m).replace('.',',')+' für '+Math.round((S.ev.end-t)/60000*10)/10+' Min.');}
 checkTimers();}
function fmtT(sec){sec=Math.max(0,Math.round(sec));const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+' h '+String(m).padStart(2,'0')+' m':m?m+' min '+String(s).padStart(2,'0')+' s':s+' s';}
const aktienGain=()=>Math.floor(Math.sqrt(S.run/5e9));
function showModal(h){$('modal').innerHTML=`<div class="modal"><div class="box">${h}</div></div>`;}
const closeModal=()=>{$('modal').innerHTML='';};
function prestige(){const g=aktienGain();if(g<1)return;showModal(`<h1>📈 Neues Werk gründen?</h1><p>Du verkaufst dein Werk an Investoren und erhältst <b>${g} Aktien</b> (je +10 % Einnahmen, dauerhaft). Anlagen, Geld und Forschung werden zurückgesetzt, Ziele, Ruf und Aktien bleiben.</p><div class="btnrow"><button class="btn gr" onclick="doPrestige()">Ja, neues Werk</button><button class="btn" onclick="closeModal()">Abbrechen</button></div>`);}
function doPrestige(){const g=aktienGain();S=newState({res:{fsc:S.res.fsc||0,nat:S.res.nat||0,epd:S.res.epd||0},aktien:S.aktien+g,total:S.total,goals:S.goals,mute:S.mute,rep:S.rep,stats:S.stats});closeModal();FX.clear();dirty();render(true);toast('🎉 Neues Werk! +'+g+' Aktien');}
function resetAll(){try{localStorage.removeItem(KEY);}catch(e){}S=newState();closeModal();FX.clear();dirty();render(true);}
