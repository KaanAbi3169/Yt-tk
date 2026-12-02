'use strict';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rnd=Math.random;
const SUF=['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc'];
function fmt(n){if(!isFinite(n))return '∞';if(n<1000)return n<10?n.toFixed(2).replace('.',','):n<100?n.toFixed(1).replace('.',','):String(Math.floor(n));
 const e=Math.floor(Math.log10(n)/3);if(e>=SUF.length)return n.toExponential(2).replace('.',',').replace('e+','e');const v=n/Math.pow(10,e*3);return v.toFixed(v<10?2:v<100?1:0).replace('.',',')+' '+SUF[e];}
const eur=n=>fmt(n)+' €';
/* ---------- Stationen (nach euren Anlagen) ---------- */
const ST=[
 {id:'annahme',n:'Hackschnitzel-Annahme',gx:0,gy:0,build:0,upg:20,val:8,prod:'Hackschnitzel',d:'LKW kippen ab, das Walzensieb trennt den Überlauf. Silos 1–3 puffern das Holz (Rinde < 0,5 %).'},
 {id:'energie',n:'Energieanlage (Rostfeuerung)',gx:0,gy:2,build:1.5e3,upg:30,d:'Dampfkessel mit 23,1 MW und 31,7 t/h Dampf bei 20 bar. Verfeuert Rinde, Restholz und Altholz A3.'},
 {id:'refiner',n:'Druckzerfaserung (Refiner)',gx:2,gy:0,build:12e3,upg:250,val:40,prod:'Fasern',d:'ANDRITZ: Vordämpfer, Kocher (ca. 4 min unter Druck) und Refiner bis 1.600 kW – 3 bis 10 t Faser pro Stunde.'},
 {id:'trockner',n:'Trockner & Leimdosierung',gx:4,gy:0,build:250e3,upg:4e3,val:140,prod:'Trockenfasern',d:'Fasertrocknung (ca. 10,3 MW Wärme), Filter F1–F4 und Leimdosierung.'},
 {id:'form',n:'Formstation & Vorpresse',gx:6,gy:0,build:6e6,upg:80e3,val:480,prod:'Fasermatten',d:'Streuen der Fasermatte, Faserbandwaage und Vorpresse auf dem Formstrang.'},
 {id:'wasser',n:'Eindampfanlage & Wasser (GEA)',gx:4,gy:4,build:60e6,upg:2.5e6,d:'Presswasser wird eingedampft: Kondensat für den Prozessdampf, Konzentrat zum Kessel. Dazu Umkehrosmose.'},
 {id:'presse',n:'Dampfpresse',gx:6,gy:2,build:1.2e9,upg:60e6,val:2200,prod:'Rohplatten',d:'Härtet die Matte mit Prozessdampf (16 bar) zur Rohplatte aus. Das Presswasser geht in die Eindampfanlage.'},
 {id:'saege',n:'Diagonalsäge & Profilierer',gx:4,gy:2,build:30e9,upg:2.2e9,val:10000,prod:'Profilierte Platten',d:'Besäumt die Platten und fräst Nut & Feder. Der Verschnitt wandert in den Kessel.'},
 {id:'lager',n:'Lager & LKW-Verladung',gx:2,gy:2,build:600e9,upg:90e9,val:50000,prod:'Dämmplatten (LKW)',d:'Fertige Dämmplatten werden gelagert und auf LKW verladen – hier wird das Geld verdient.'}];
const ORDER=['annahme','energie','refiner','trockner','form','wasser','presse','saege','lager'];
const PRODCHAIN=['annahme','refiner','trockner','form','presse','saege','lager'];
const IDX=Object.fromEntries(ST.map((s,i)=>[s.id,i]));
const MS=[[10,2],[25,2],[50,2],[100,3],[200,3],[300,3],[400,5],[500,5],[600,5],[800,5],[1000,10]];
const G_UP=1.11;
const RES=[
 {id:'price',n:'Verkaufsverhandlung',ic:'🤝',d:'+15 % Verkaufspreise je Stufe',max:30,c:l=>4e3*Math.pow(3,l)},
 {id:'flow',n:'Prozessoptimierung',ic:'📈',d:'+10 % Kapazität aller Anlagen je Stufe',max:30,c:l=>1.5e4*Math.pow(3.2,l)},
 {id:'offline',n:'Nachtschicht',ic:'🌙',d:'+10 % Ertrag, während du weg bist (Basis 50 %)',max:5,c:l=>2e5*Math.pow(8,l)},
 {id:'auto',n:'Instandhaltungsteam',ic:'🛠️',d:'Störungen werden automatisch behoben',max:1,c:l=>3e5},
 {id:'fsc',n:'FSC/PEFC-Zertifikat',ic:'🌳',d:'+15 % Einnahmen',max:1,c:l=>2e6},
 {id:'nat',n:'natureplus-Zeichen',ic:'🌿',d:'+25 % Einnahmen',max:1,c:l=>8e8},
 {id:'epd',n:'EPD (Umweltdeklaration)',ic:'📄',d:'+40 % Einnahmen',max:1,c:l=>5e11}];
/* ---------- Zustand ---------- */
const KEY='lignatherm_idle_v2';
let S=null;
function newState(keep){
 const s={v:2,saved:Date.now(),money:25,run:0,total:0,lv:ST.map((x,i)=>i===0?1:0),wk:ST.map(()=>0),broken:ST.map(()=>0),
  res:{},aktien:0,boostUntil:0,boostCd:0,buyMul:1,tab:'a',goals:{},mute:false,nextBreak:Date.now()+60000,nextBonus:Date.now()+40000};
 if(keep){s.res=keep.res;s.aktien=keep.aktien;s.total=keep.total;s.goals=keep.goals;s.mute=keep.mute;}
 return s;}
const built=i=>S.lv[i]>0;
const rl=id=>S.res[id]||0;
function msMult(L){let m=1;for(const [l,f] of MS)if(L>=l)m*=f;return m;}
function cap(i){if(!built(i))return 0;const L=S.lv[i];let c=L*msMult(L)*(1+0.25*S.wk[i])*(1+0.1*rl('flow'));if(S.broken[i])c*=0.3;return c;}
function lastProd(){let p=0;PRODCHAIN.forEach((id,k)=>{if(built(IDX[id]))p=k;});return PRODCHAIN[p];}
function lineQ(){ // weiches Minimum: die schwächste Anlage bremst am meisten, jede Verbesserung hilft etwas
 let sum=0,who=-1,mn=Infinity,n=0;const ids=[];
 for(const id of PRODCHAIN){const i=IDX[id];if(!built(i))break;ids.push(i);}
 for(const id of ['energie','wasser']){const i=IDX[id];if(built(i))ids.push(i);}
 for(const i of ids){const c=cap(i);sum+=Math.pow(c,-2);n++;if(c<mn){mn=c;who=i;}}
 return {q:n?Math.pow(sum,-0.5):0,who};}
function priceMult(){let m=(1+0.15*rl('price'))*(1+0.1*S.aktien);if(rl('fsc'))m*=1.15;if(rl('nat'))m*=1.25;if(rl('epd'))m*=1.4;if(Date.now()<S.boostUntil)m*=2;return m;}
let _inc=0,_incT=0;
function income(){const n=performance.now();if(n-_incT<120)return _inc;_incT=n;_inc=lineQ().q*ST[IDX[lastProd()]].val*priceMult();return _inc;}
function dirty(){_incT=0;}
const upCost=(i,n)=>ST[i].upg*Math.pow(G_UP,S.lv[i])*(Math.pow(G_UP,n)-1)/(G_UP-1);
function maxBuy(i){let n=0,m=S.money,c=ST[i].upg*Math.pow(G_UP,S.lv[i]);while(n<1000&&m>=c){m-=c;c*=G_UP;n++;}return n;}
const wkCost=i=>ST[i].upg*40*Math.pow(5,S.wk[i]);
function nextBuild(){for(const id of ORDER)if(!built(IDX[id]))return IDX[id];return -1;}
const startLevel=()=>Math.max(1,Math.floor(0.7*Math.max(...S.lv)));
const minLv=()=>Math.min(...S.lv.filter(l=>l>0));
const totW=()=>S.wk.reduce((a,b)=>a+b,0);
/* ---------- Ziele ---------- */
const GOALS=[];
ORDER.slice(1).forEach((id,k)=>GOALS.push({k:'b_'+id,o:10+k*10,t:'Baue: '+ST[IDX[id]].n,chk:()=>built(IDX[id]),pr:()=>built(IDX[id])?1:0}));
[10,25,50,100,150,200,300,400,500,700,1000].forEach(L=>GOALS.push({k:'l'+L,o:4+L*0.35,t:'Alle Anlagen auf Level '+L,chk:()=>minLv()>=L,pr:()=>Math.min(1,minLv()/L)}));
[3,6,10,20,30,40].forEach(n=>GOALS.push({k:'w'+n,o:8+n*1.6,t:n+' Mitarbeiter einstellen',chk:()=>totW()>=n,pr:()=>totW()/n}));
[1e3,1e5,1e7,1e9,1e11,1e13,1e15].forEach((v,k)=>GOALS.push({k:'e'+k,o:6+k*14,t:'Verdiene insgesamt '+eur(v),chk:()=>S.run>=v,pr:()=>Math.min(1,Math.log10(1+S.run)/Math.log10(v))}));
GOALS.sort((a,b)=>a.o-b.o);
const activeGoals=()=>GOALS.filter(g=>!S.goals[g.k]).slice(0,3);
function claimGoal(k){const g=GOALS.find(x=>x.k===k);if(!g||S.goals[k]||!g.chk())return;S.goals[k]=1;const r=Math.max(100,income()*300);S.money+=r;S.run+=r;S.total+=r;toast('🎯 Ziel erreicht! +'+eur(r));SFX.up();render(true);}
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
function buy(i,mul){const n=mul==='max'?maxBuy(i):mul;if(n<1)return;const c=upCost(i,n);if(S.money<c)return SFX.err();
 const before=msMult(S.lv[i]);S.money-=c;S.lv[i]+=n;dirty();if(msMult(S.lv[i])>before){toast('🏆 Meilenstein: '+ST[i].n+' ×'+(msMult(S.lv[i])/before));SFX.build();}else SFX.up();
 FX.pop(i,'Lv '+S.lv[i],'#fff');render(true);}
function hire(i){if(S.wk[i]>=5||S.money<wkCost(i))return SFX.err();S.money-=wkCost(i);S.wk[i]++;dirty();SFX.up();toast('👷 Mitarbeiter eingestellt');render(true);}
function build(i){if(nextBuild()!==i||S.money<ST[i].build)return SFX.err();S.money-=ST[i].build;S.lv[i]=startLevel();dirty();SFX.build();toast('🏗️ '+ST[i].n+' gebaut!');FX.pop(i,'NEU!','#ffe45c');render(true);}
function repair(i){if(!S.broken[i])return;S.broken[i]=0;dirty();SFX.fix();FX.pop(i,'repariert','#fff');render(true);}
function buyRes(id){const r=RES.find(x=>x.id===id),l=rl(id);if(l>=r.max)return;const c=r.c(l);if(S.money<c)return SFX.err();S.money-=c;S.res[id]=l+1;dirty();SFX.up();toast(r.ic+' '+r.n+' → Stufe '+(l+1));render(true);}
function boost(){const now=Date.now();if(now<S.boostCd)return;S.boostUntil=now+120000;S.boostCd=now+600000;dirty();SFX.build();toast('⚡ Schichtprämie: ×2 Einnahmen für 2 Minuten!');render(true);}
const aktienGain=()=>Math.floor(Math.sqrt(S.run/1e12));
function showModal(h){$('modal').innerHTML=`<div class="modal"><div class="box">${h}</div></div>`;}
const closeModal=()=>{$('modal').innerHTML='';};
function prestige(){const g=aktienGain();if(g<1)return;showModal(`<h1>📈 Neues Werk gründen?</h1><p>Du verkaufst dein Werk an Investoren und erhältst <b>${g} Aktien</b> (je +10 % Einnahmen, dauerhaft). Anlagen und Geld werden zurückgesetzt, Forschung, Zertifikate und Ziele bleiben.</p><div class="btnrow"><button class="btn gr" onclick="doPrestige()">Ja, neues Werk</button><button class="btn" onclick="closeModal()">Abbrechen</button></div>`);}
function doPrestige(){const g=aktienGain();S=newState({res:S.res,aktien:S.aktien+g,total:S.total,goals:S.goals,mute:S.mute});closeModal();FX.clear();dirty();render(true);toast('🎉 Neues Werk! +'+g+' Aktien');}
function resetAll(){try{localStorage.removeItem(KEY);}catch(e){}S=newState();closeModal();FX.clear();dirty();render(true);}
