/* ===== Industrial Simulation 4.0 – Spiellogik (an Produktion, Kasse, Personal, Störungen, Speicherstand angebunden) =====
   Zustand: S.i4 (versioniert, siehe i4Init/i4Sanitize). Alle Beträge sind in "Sekunden Einkommen" skaliert (i4C), damit sie in jeder
   Spielphase sinnvoll bleiben. Zufall: ausschließlich i4rnd() (gespeicherter xorshift-Zustand), Grafikzufall bleibt getrennt. */
const I4_V=1;
const I4BUS=new SIM4.EventBus();
const i4Cache={oee:{d:1,v:null},twin:{d:1,v:null},eco:{d:1,v:null}};
const i4Dirty=k=>{if(k)i4Cache[k]&&(i4Cache[k].d=1);else for(const c in i4Cache)i4Cache[c].d=1;};
const i4Cached=(k,f)=>{const e=i4Cache[k];if(e.d){e.v=f();e.d=0;}return e.v;};
['built','removed','upgraded','hired','fault','repaired','stock','order','state','mod'].forEach(ev=>I4BUS.on(ev,()=>i4Dirty()));
/* ---------- Zustand ---------- */
const I4_DEF=()=>({v:I4_V,rs:0x1f3a5c7,m:{},cons:{},al:1,autoStart:true,expert:false,plan:{q:'standard',pri:['presse','refiner','trockner','evojet','form','saege','profil','verpack','lager','annahme']},
 dep:{},en:{},red:{},ins:{},hist:[],bk:[],stage:1,rail:{lv:0,trains:[],next:0},mk:0,used:[],usedT:0,acq:[],subs:[],ai:{mode:0,budget:.2,log:[]},tw:{layer:'prod',on:false},cert:{},st:{ovh:0,rep:0,claims:0,exp:0}});
function i4Init(){if(!S.i4||typeof S.i4!=='object'||Array.isArray(S.i4))S.i4=I4_DEF();const d=I4_DEF();for(const k in d)if(S.i4[k]===undefined)S.i4[k]=d[k];if(!S.i4.rs)S.i4.rs=1;return S.i4;}
const i4rng=SIM4.rng(1);
function i4rnd(){i4Init();i4rng.setState(S.i4.rs);const v=i4rng.next();S.i4.rs=i4rng.getState();return v;}
const i4C=sec=>Math.max(2e3,income()*sec);
const i4Lv=(d)=>(S.i4&&S.i4.dep&&S.i4.dep[d])||0;
/* Freischaltung: schrittweise (41.32) */
const I4_GATE={hmi:2e3,oee:2e4,mods:2e5,ovh:2e5,red:2e6,plan:2e6,energy:2e7,dep:2e7,used:2e8,trade:2e8,ins:2e9,rail:2e10,twin:2e10,ai:2e11,acq:2e13};
const i4Open=k=>(S.total||0)>=(I4_GATE[k]||0);
/* ---------- Anlagenlaufzeit ---------- */
const MST=SIM4.MS;
function i4Mk(i,st){return {t:S.u[i]?S.u[i].t:-1,st:st||MST.RUNNING,since:now(),hrs:0,pl:0,run:0,out:0,ideal:0,good:0,dt:{fault:0,maint:0,ovh:0,start:0,idle:0},sp:1,mods:{},rel:0,job:null,hold:0,cm:-1,cmT:0,used:null,inv:0,rep:0,tr:[],pend:0};}
function mrt(i){i4Init();let m=S.i4.m[i];if(m&&S.u[i]&&m.t!==undefined&&m.t!==S.u[i].t)m=null;if(!m){m=S.i4.m[i]=i4Mk(i);}return m;}
const I4T={heat:{energie:24,trockner:16,presse:16,refiner:12},start:6,stop:4,maint:4,cm:[10,8,8,8,12]};
const I4_CM=['Montage','Anschluss','Funktionsprüfung','Testbetrieb','Produktionsfreigabe'];
const i4Eng=()=>1+.15*i4Lv('eng')+.1*S.staff.filter(e=>e.role==='technologist'&&!(e.absent>0)).length;
const i4Info={annahme:{sp:'Siebfeinheit',opt:1,el:.3,steam:0},brennstoff:{sp:'Beschickung',opt:1,el:.2,steam:0},energie:{sp:'Feuerungsleistung',opt:1,el:.3,steam:0},refiner:{sp:'Mahlspalt',opt:.95,el:1,steam:.8},
 trockner:{sp:'Trocknungstemperatur',opt:1.05,el:.6,steam:1},evojet:{sp:'Dosiermenge',opt:1,el:.4,steam:0},form:{sp:'Streugewicht',opt:1,el:.5,steam:0},presse:{sp:'Pressdruck',opt:1,el:.9,steam:1.2},
 wasser:{sp:'Eindampfleistung',opt:1,el:.5,steam:0},saege:{sp:'Schnittgeschwindigkeit',opt:1,el:.4,steam:0},profil:{sp:'Fräsvorschub',opt:1,el:.4,steam:0},verpack:{sp:'Taktung',opt:1,el:.3,steam:0},lager:{sp:'Umschlag',opt:1,el:.2,steam:0},filter:{sp:'Absaugleistung',opt:1.05,el:.7,steam:0}};
const i4Id=i=>TYPES[S.u[i].t].id;
const i4Needs=i=>I4T.heat[i4Id(i)]||0;
/* Dampf-/Energieversorgung: Anteil laufender Energieanlagen (+ Wärmerückgewinnung); ohne Energieanlage keine Abhängigkeit */
function i4SF(m){return m.st===MST.RUNNING?1:m.st===MST.REDUCED?.7:m.st===MST.FAULT?.3:0;}
function i4Steam(){const es=unitsOf(TI.energie).filter(built);if(!es.length)return 1;let ok=0;for(const i of es)ok+=i4SF(mrt(i));return Math.min(1,ok/es.length+.04*(S.i4.en.hr||0));}
const i4Fuel=()=>!S.halt.fuel;
function i4Prereq(i){const id=i4Id(i),m=mrt(i),r=[];if(i4Info[id].steam>0&&i4Steam()<.5)r.push('Dampf');if(id==='energie'&&!i4Fuel())r.push('Brennstoff');if(S.u[i].wr>=.99)r.push('Zustand');if(m.hold)r.push('Sperre');return r;}
/* Schreibzugriff auf Zustand nur über transition() (Tabelle + Kontext) */
function i4Go(i,to){const m=mrt(i),a={state:m.st};const ok=SIM4.transition(a,to,{time:now(),canTransition:(mm,nx)=>!(nx==='heating'||nx==='starting')||i4Prereq(i).filter(x=>x!=='Sperre').length===0});if(ok){m.st=a.state;m.since=a.stateChangedAt;i4Dirty();I4BUS.emit('state',{i,to});}return ok;}
/* Kapazitätsfaktor einer Anlage (Zustand, Fahrweise, Modernisierungen, Gebraucht-Effizienz, Redundanz) */
function i4Cap(i){if(!S.i4)return 1;const u=S.u[i];if(!u||!built(i))return 1;const m=mrt(i),id=i4Id(i);let f;
 switch(m.st){case MST.RUNNING:f=1;break;case MST.REDUCED:f=m.rf||.7;break;case MST.FAULT:f=1;break;default:f=(m.cm===3?.5:0);}
 if(f<=0)return 0;
 const info=i4Info[id];if(info.steam>0&&i4Steam()<1)f*=.35+.65*i4Steam();
 f*=Math.pow(m.sp,.55);f*=1+i4ModCap(m);if(m.used)f*=m.used.eff;
 if(m.st===MST.FAULT){const r=i4RedCover(i);if(r>.3&&m.redOn)f*=r/.3;}
 return Math.max(0,f);}
function i4ModCap(m){let p=1;for(const c in m.mods){const d=I4MODS_BY[c];if(d)p*=1-d.cap;}return Math.min(.6,1-p);}
/* ---------- Modernisierungen (je Kategorie eine Komponente, keine identischen Stapel) ---------- */
const I4G=[{id:'sens',n:'Verbesserte Sensorik',cat:'sensor',cost:900,time:60,maint:.01,cap:.02,q:.04,en:0},{id:'reg',n:'Verbesserte Prozessregelung',cat:'regel',cost:1400,time:80,maint:.01,cap:.03,q:.05,en:-.03,req:'sens'},{id:'drv',n:'Energieeffizientere Antriebe',cat:'antrieb',cost:1800,time:90,maint:.015,cap:.02,q:0,en:-.08}];
const I4MODS={refiner:[{id:'r_mot',n:'Verbesserter Elektromotor',cat:'antrieb',cost:2000,time:90,maint:.02,cap:.08,q:0,en:.03},{id:'r_disc',n:'Hochwertige Mahlscheiben',cat:'mechanik',cost:1600,time:80,maint:.012,cap:.03,q:.08,en:-.02},{id:'r_sens',n:'Verbesserte Sensorik',cat:'sensor',cost:900,time:60,maint:.01,cap:.02,q:.05,en:0},{id:'r_hyd',n:'Modernisierte Hydraulik',cat:'hydraulik',cost:1500,time:80,maint:.01,cap:.04,q:.02,en:-.02},{id:'r_drv',n:'Energieeffizienter Antrieb',cat:'antrieb2',cost:2200,time:100,maint:.012,cap:.02,q:0,en:-.1,req:'r_mot'},{id:'r_reg',n:'Verbesserte Prozessregelung',cat:'regel',cost:1400,time:80,maint:.01,cap:.03,q:.06,en:-.03,req:'r_sens'}],
 energie:[{id:'e_kes',n:'Größere Kesselkapazität',cat:'kessel',cost:3000,time:120,maint:.02,cap:.1,q:0,en:.02},{id:'e_fe',n:'Verbesserte Feuerung',cat:'feuerung',cost:2200,time:100,maint:.012,cap:.04,q:0,en:-.08},{id:'e_pu',n:'Effizientere Pumpen',cat:'pumpe',cost:1200,time:70,maint:.01,cap:.02,q:0,en:-.06},{id:'e_wr',n:'Verbesserte Wärmerückgewinnung',cat:'wr',cost:2400,time:110,maint:.012,cap:.03,q:0,en:-.1,req:'e_fe'},{id:'e_ww',n:'Optimierte Wasseraufbereitung',cat:'wasser',cost:1000,time:70,maint:.008,cap:.01,q:.02,en:-.02}],
 presse:[{id:'p_hyd',n:'Verbesserte Hydraulik',cat:'hydraulik',cost:2400,time:110,maint:.015,cap:.05,q:.04,en:-.02},{id:'p_aut',n:'Höhere Automatisierung',cat:'regel',cost:2000,time:100,maint:.012,cap:.04,q:.05,en:-.02},{id:'p_foe',n:'Schnellere Fördertechnik',cat:'antrieb',cost:1600,time:80,maint:.01,cap:.06,q:0,en:.02},{id:'p_tmp',n:'Verbesserte Temperaturregelung',cat:'temp',cost:1800,time:90,maint:.01,cap:.02,q:.08,en:-.04,req:'p_aut'}]};
const I4MODS_BY={};Object.values(I4MODS).flat().concat(I4G).forEach(d=>I4MODS_BY[d.id]=d);
const i4ModList=i=>{const id=i4Id(i);return I4MODS[id]||I4G;};
function i4ModAvail(i,d){const m=mrt(i);if(m.mods[d.id])return 'installiert';if(!i4Open('mods'))return 'noch gesperrt';if(Object.keys(m.mods).some(c=>I4MODS_BY[c].cat===d.cat))return 'Kategorie belegt';if(d.req&&!m.mods[d.req])return 'benötigt '+I4MODS_BY[d.req].n;if(d.id==='e_kes'&&S.u[i].lv<10)return 'ab Level 10';if(m.job)return 'Anlage ausgelastet';return '';}
const i4ModCost=(i,d)=>i4C(d.cost)*(1+.02*S.u[i].lv);
function i4Install(i,id){const d=I4MODS_BY[id],m=mrt(i);if(!d||!built(i))return false;const why=i4ModAvail(i,d);if(why)return false;const c=i4ModCost(i,d);if(S.money<c)return false;S.money-=c;m.inv+=c;
 const dur=d.time/i4Eng()*1000;if(m.st===MST.OVERHAUL){m.mods[id]=1;I4BUS.emit('mod',{i});dirty();return true;}
 m.job={k:'mod',id,end:0,dur};m.hold=1;if([MST.RUNNING,MST.REDUCED,MST.READY].includes(m.st)){if(m.st===MST.READY)i4Go(i,MST.OFF);else i4Go(i,MST.STOPPING);}dirty();return true;}
/* Wartungsbedarf: laufende Mehrkosten durch Komponenten (Anteil am Wartungs-/Betriebsaufwand) */
const i4MaintRate=()=>{let r=0;for(const k in S.i4.m){if(!S.u[+k]||!built(+k))continue;for(const c in S.i4.m[k].mods)r+=I4MODS_BY[c].maint;}return r*.02;};
const i4ModEn=m=>{let e=0;for(const c in m.mods)e+=I4MODS_BY[c].en;return Math.max(-.4,Math.min(.3,e));};
const i4ModQ=m=>{let q=0;for(const c in m.mods)q+=I4MODS_BY[c].q;return Math.min(.25,q);};
/* ---------- Generalrevision / Inbetriebnahme ---------- */
const i4OvhCost=i=>i4C(2400)*(1+.03*S.u[i].lv);const i4OvhDur=i=>(180+S.u[i].lv)/i4Eng();
function i4Overhaul(i){const m=mrt(i);if(!built(i)||m.job||!i4Open('ovh')||S.u[i].br)return false;const c=i4OvhCost(i);if(S.money<c)return false;S.money-=c;m.inv+=c;m.job={k:'ovh',end:0,dur:i4OvhDur(i)*1000};m.hold=1;
 if(m.st===MST.READY)i4Go(i,MST.OFF);else if(m.st!==MST.OFF)i4Go(i,MST.STOPPING);dirty();return true;}
function i4JobDone(i,m){const j=m.job;m.job=null;if(j.k==='mod'){m.mods[j.id]=1;I4BUS.emit('mod',{i});toast('Modernisierung eingebaut: '+I4MODS_BY[j.id].n);}
 else if(j.k==='ovh'){S.u[i].wr=0;m.rel=Math.min(.6,m.rel+.25);m.hrs=0;S.i4.st.ovh++;i4Hist('ovh','Erste Generalrevision',true);i4Hist('ovh'+S.i4.st.ovh,'Generalrevision: '+TY(i).n);toast('Generalrevision abgeschlossen: '+TY(i).n);}}
/* ---------- Redundanz ---------- */
const I4RED=[{id:'pump',n:'Ersatzpumpe',types:['energie','wasser'],cost:1500,up:.004,cover:.85,sw:6},{id:'conv',n:'Zusätzliche Förderanlage',types:['annahme','form','verpack','lager','saege','profil'],cost:2200,up:.005,cover:.85,sw:8},{id:'fan',n:'Reserveventilator',types:['trockner','refiner'],cost:1800,up:.004,cover:.85,sw:6},{id:'pwr',n:'Zweite Energieversorgung',types:['energie','presse','refiner','trockner'],cost:6000,up:.01,cover:.9,sw:4},{id:'flt',n:'Zusätzliche Filterkapazität',types:['brennstoff','wasser'],cost:2400,up:.005,cover:.8,sw:6},{id:'buf',n:'Puffersilo',types:['evojet','form','presse'],cost:3000,up:.006,cover:.75,sw:3}];
const i4RedCost=d=>i4C(d.cost);
function i4RedBuy(id){const d=I4RED.find(x=>x.id===id);if(!d||!i4Open('red'))return false;const r=S.i4.red[id]||(S.i4.red[id]={n:0,wear:0});if(r.n>=3)return false;const c=i4RedCost(d);if(S.money<c)return false;S.money-=c;r.n++;dirty();return true;}
function i4RedCover(i){const id=i4Id(i);let best=0,pick=null;for(const d of I4RED){const r=S.i4.red[d.id];if(r&&r.n>0&&r.wear<1&&d.types.includes(id)&&d.cover>best){best=d.cover;pick=d;}}mrt(i).redBy=pick?pick.id:null;return best;}
const i4RedUpkeep=()=>{let r=0;for(const d of I4RED){const x=S.i4.red[d.id];if(x)r+=x.n*d.up;}return r*.02;};
/* ---------- Betriebsdaten: OEE ---------- */
const OEE_DECAY=Math.pow(.5,1/1800);   // Halbwertszeit 30 Spielminuten
function i4Idle(i){const m=mrt(i);return cap(i);}
function i4Account(i,dt){const m=mrt(i),k=Math.pow(OEE_DECAY,dt);for(const x of ['pl','run','out','ideal','good'])m[x]*=k;for(const x in m.dt)m.dt[x]*=k;
 m.pl+=dt;const running=m.st===MST.RUNNING||m.st===MST.REDUCED||m.st===MST.FAULT&&false;
 if(m.st===MST.RUNNING||m.st===MST.REDUCED){m.run+=dt;const c=cap(i);m.out+=c*dt;m.ideal+=idealRate(i)*dt;m.good+=c*dt*Math.min(1,Math.max(0,.6+.4*i4Qual(i)));}
 if(m.st===MST.FAULT)m.dt.fault+=dt;else if(m.st===MST.MAINTENANCE)m.dt.maint+=dt;else if(m.st===MST.OVERHAUL)m.dt.ovh+=dt;else if([MST.HEATING,MST.STARTING,MST.STOPPING].includes(m.st))m.dt.start+=dt;else if(m.st===MST.OFF||m.st===MST.READY)m.dt.idle+=dt;
 m.hrs+=dt/3600;}
/* idealer Durchsatz: Anlage im Normalbetrieb ohne Störung/Reduktion (Rate ist Anlagenpotenzial bei Eco-Modus ausgenommen) */
function idealRate(i){const u=S.u[i];return u.lv*msMult(u.lv)*(1+opBonus(i))*techBonus()*(1+.08*rl('flow'))*modeM().cap;}
function i4Oee(i){const m=mrt(i);return SIM4.oee({plannedTime:m.pl,runningTime:m.run,totalOutput:m.out,goodOutput:m.good,idealOutputRate:m.run>0?m.ideal/m.run:0});}
function i4LineOee(){return i4Cached('oee',()=>{const per=[];for(const id of PRODCHAIN){const ids=unitsOf(TI[id]).filter(built);if(!ids.length)break;const ms=ids.map(mrt);per.push({runningTime:Math.max(...ms.map(m=>m.run)),totalOutput:ms.reduce((a,m)=>a+m.out,0),goodOutput:ms.reduce((a,m)=>a+m.good,0),idealOutputRate:ids.reduce((a,j)=>a+idealRate(j),0),pl:Math.max(...ms.map(m=>m.pl))});}
 if(!per.length)return SIM4.oee(null);const pt=Math.max(...per.map(p=>p.pl));return SIM4.lineOee(per.map(p=>({...p})),pt);});}
function i4Losses(){const L={fault:0,maint:0,ovh:0,start:0,speed:0,quality:0,idle:0};let pl=0;for(let i=0;i<S.u.length;i++){if(!built(i))continue;const m=mrt(i);pl+=m.pl;for(const k in m.dt)L[k]+=m.dt[k];L.speed+=Math.max(0,m.ideal-m.out);L.quality+=Math.max(0,m.out-m.good);}return {...L,pl};}
/* ---------- Qualität (Fahrweise, Komponenten, Planungsklasse) ---------- */
function i4Qual(i){const m=mrt(i),id=i4Id(i),o=i4Info[id].opt;const dev=Math.abs(m.sp-o)/.5;return Math.max(.2,Math.min(1.25,1-dev*dev*.35+i4ModQ(m)-(S.u[i].wr||0)*.15));}
function i4QMult(){let s=0,n=0;for(let i=0;i<S.u.length;i++){if(!built(i)||!i4Info[i4Id(i)])continue;s+=i4Qual(i);n++;}const q=n?s/n:1;const pq=S.i4.plan.q==='premium'?1.12:S.i4.plan.q==='eco'?.95:1;return Math.max(.8,Math.min(1.3,(.9+.1*q)*pq*(S.i4.cert.iso?1.04:1)));}
/* Fahrweise: Durchsatz ~ sp^0.55, Energie ~ sp^2, Verschleiß ~ sp^1.5; optimale Qualität bei sp = opt */
const i4SetSp=(i,v)=>{const m=mrt(i);m.sp=Math.max(.7,Math.min(1.3,+v||1));i4Dirty();dirty();};
const i4EnMult=()=>{let s=0,n=0;for(let i=0;i<S.u.length;i++){if(!built(i)||!i4Info[i4Id(i)])continue;const m=mrt(i);s+=Math.pow(m.sp,2)*(1+i4ModEn(m));n++;}return n?s/n:1;};
/* ---------- Störungswahrscheinlichkeit (Hazard) & vorausschauende Wartung ---------- */
function i4Haz(i){const m=mrt(i),u=S.u[i];const mq=Math.max(0,Math.min(1,1-(u.wr||0)*.5+m.rel*.5-(m.rep>2?.1:0)));const matQ=quality()<.8?.15:0;
 return {wear:Math.min(1,(u.wr||0)),load:Math.max(0,modeM().cap*m.sp*(1+matQ)-.0),maintenanceQuality:Math.min(1,mq),baseFaultRate:1/1800*(1-Math.min(.5,m.rel))*(1+Math.min(.5,m.hrs/60*.1))*(1+(m.used?(1-m.used.eff)*2:0))};}
const i4Risk=i=>{const h=i4Haz(i);return SIM4.faultProb(h,600);};
/* Vorhersage: wahre Gefahr + Rauschen, das mit Sensorik/Qualität/IT sinkt – kein garantierter Treffer */
function i4Pred(i){const r=i4Risk(i);const lv=i4Lv('it')+(S.i4.al>=3?2:0)+(mrt(i).mods.sens||mrt(i).mods.r_sens?1:0);if(lv<=0)return null;const sd=.3/(1+lv*.6);const seed=((i*7919+Math.floor((S.gt||0)/60))*2654435761>>>0)/4294967296-.5;return Math.max(0,Math.min(1,r*(1+seed*2*sd)));}
/* Auswahl der gestörten Anlage in gameTick: gewichtet nach Hazard statt nur Verschleiß; deterministisch seeded */
function i4PickFault(cand){const w=cand.map(k=>.05+i4Risk(k)*6),tot=w.reduce((a,b)=>a+b,0);let r=i4rnd()*tot,c=0;while(c<cand.length-1&&r>w[c]){r-=w[c];c++;}return cand[c];}
const i4Producing=i=>{const m=mrt(i);return m.st===MST.RUNNING||m.st===MST.REDUCED;};
/* ---------- Energie (elektrisch · Wärme/Dampf · getrennt) ---------- */
const I4EN=[{id:'solar',n:'Solaranlage',cost:2000,run:.002,cover:.18,emis:-.1,d:'Strom nach Tageszeit und Wetter'},{id:'bio',n:'Biomasse-Blockheizkraftwerk',cost:5000,run:.012,cover:.3,emis:-.05,d:'Strom aus Rinde/Altholz, braucht Brennstoff'},{id:'rest',n:'Energetische Reststoffverwertung',cost:3200,run:.006,cover:.1,emis:-.08,d:'Strom aus Schleifstaub und Reststoffen'},{id:'hr',n:'Wärmerückgewinnung',cost:2600,run:.004,cover:0,emis:-.07,d:'spart Dampf (Wärme) – ersetzt keinen Strom'},{id:'bat',n:'Stromspeicher',cost:3500,run:.003,cover:0,emis:0,d:'glättet Netzspitzen, begrenzte Kapazität'},{id:'grid',n:'Externer Strombezug',cost:0,run:0,cover:1,emis:.1,d:'immer verfügbar, Preis schwankt'}];
const i4Day=()=>{const t=(S.gt||0)%1200/1200;return Math.max(0,Math.sin(Math.PI*(t*1.25-.1)));};  // 20 Spielminuten = ein Tag
const i4GridPrice=()=>1+.25*Math.sin((S.gt||0)/400)+(S.ev&&S.ev.n==='Energiepreis-Spitze'&&S.ev.end>now()?.3:0);
/* Filteranlage: Anteil wirksamer Filter (laufend, Verschmutzung = Verschleiß) → senkt Emissionen; verschmutzte Filter erhöhen den Differenzdruck/Energiebedarf */
function i4Filter(){const ids=unitsOf(TI.filter).filter(built);if(!ids.length)return {eff:0,dp:0,dirt:0};let e=0,d=0,n=0;for(const i of ids){const m=mrt(i);if(m.st!==MST.RUNNING&&m.st!==MST.REDUCED)continue;const dirt=S.u[i].wr||0;e+=Math.max(0,1-dirt*.6)*Math.min(1,m.sp/1.0);d+=dirt;n++;}const dirt=n?d/n:0;return {eff:Math.min(1,e/ids.length),dp:Math.round((8+dirt*14)*10)/10,dirt};}   // Verschmutzung/Differenzdruck nur laufender Filter; Wirkung relativ zu allen gebauten
const i4FilterBuilt=()=>unitsOf(TI.filter).some(built);
function i4Energy(){return i4Cached('eco',()=>{const e=S.i4.en;const sol=(e.solar||0)>0?Math.min(1,(e.solar)*I4EN[0].cover*(1+.3*0)*i4Day()*(weather().n==='klar'?1:.45)):0;const bio=(e.bio||0)>0&&i4Fuel()?Math.min(.4,e.bio*I4EN[1].cover):0,rest=(e.rest||0)>0?Math.min(.2,e.rest*I4EN[2].cover*(1+.5*i4Filter().eff)):0;
 const own=Math.min(1,sol+bio+rest);const bat=(e.bat||0)>0?Math.min(.15,e.bat*.05)*(own<1?1:0):0;const grid=Math.max(0,1-own-bat);
 const F=i4Filter();const emis=1+Math.max(-.7,Math.min(.4,(e.solar||0)*-.04+(e.bio||0)*-.02+(e.rest||0)*-.03+(e.hr||0)*-.03+grid*.2-.2-.15*F.eff));
 const costMult=.5+.5*(grid*i4GridPrice()+own*.35+bat*.5);   // 50 % Dampf/Brennstoff-Kosten, 50 % Strom
 return {sol,bio,rest,bat,grid,costMult:Math.max(.35,costMult*(1+.06*F.dirt)),emis,steam:i4Steam(),filter:F};});}
function i4EnBuy(id){const d=I4EN.find(x=>x.id===id);if(!d||id==='grid'||!i4Open('energy'))return false;const n=(S.i4.en[id]||0);if(n>=5)return false;const c=i4C(d.cost)*(1+n*.8);if(S.money<c)return false;S.money-=c;S.i4.en[id]=n+1;i4Dirty('eco');dirty();return true;}
const i4EnRun=()=>{let r=0;for(const d of I4EN)r+=(S.i4.en[d.id]||0)*d.run;return r*.02;};
/* Lastmanagement: bei Strom-/Dampfmangel zuerst Verbraucher niedriger Priorität drosseln */
function i4Load(){const pri=S.i4.plan.pri,st=i4Steam();const dem=[];for(let i=0;i<S.u.length;i++)if(built(i)&&i4Info[i4Id(i)]){dem.push({i,el:i4Info[i4Id(i)].el*Math.sqrt(S.u[i].lv)*S.i4.m[i]?.sp||1});}
 const total=dem.reduce((a,x)=>a+(x.el||0),0)||1;const cut=Math.max(0,1-Math.min(1,st));return {total,cut,order:dem.sort((a,b)=>pri.indexOf(i4Id(b.i))-pri.indexOf(i4Id(a.i)))};}
/* ---------- Abteilungen ---------- */
const I4DEP=[{id:'buy',n:'Einkauf',gate:'dep',d:'Lieferantenvergleich, Mengenrabatt, automatische Rohstoffbestellung'},{id:'sell',n:'Verkauf',gate:'dep',d:'Kundenakquise: mehr Anfragen, Marktanalysen, internationale Kunden'},{id:'hr',n:'Personalwesen',gate:'dep',d:'automatische Bewerberauswahl, Vertragsverwaltung, Schichtplanung'},{id:'eng',n:'Engineering',gate:'mods',d:'schnellere Modernisierung/Inbetriebnahme, weniger Inbetriebnahme-Fehler'},{id:'it',n:'IT & Automation',gate:'twin',d:'Sensorik, Prozessüberwachung, Automatisierungslevel, Digital Twin'},{id:'qm',n:'Qualitätsmanagement',gate:'plan',d:'Chargenüberwachung, Ursachenanalyse, Zertifizierungen, weniger Reklamationen'},{id:'fin',n:'Finanzen',gate:'ins',d:'Budgetplanung, Kreditzins, Rentabilitätsanalyse'},{id:'saf',n:'Arbeitssicherheit',gate:'dep',d:'weniger Krankheitsausfall, Inspektionen, Schulungen'},{id:'env',n:'Umweltmanagement',gate:'energy',d:'Emissionen, Recycling, Umweltzertifikate'},{id:'wl',n:'Werkleitung',gate:'ai',d:'Management-KI, Delegation, automatische Planung'}];
const i4DepCost=(d,l)=>i4C(1800)*Math.pow(3.2,l);
function i4DepBuy(id){const d=I4DEP.find(x=>x.id===id);if(!d||!i4Open(d.gate))return false;const l=i4Lv(id);if(l>=5)return false;const c=i4DepCost(d,l);if(S.money<c)return false;S.money-=c;S.i4.dep[id]=l+1;i4Hist('dep_'+id,'Abteilung gegründet: '+d.n,true);dirty();return true;}
const i4DepUpkeep=()=>{let r=0;for(const d of I4DEP)r+=i4Lv(d.id)*.004;return r*.02;};
/* konkrete Funktionen der Abteilungen */
const i4BuyDisc=()=>Math.max(.7,1-.04*i4Lv('buy'));                      // Einkaufspreisfaktor (Hackschnitzel/Brennstoff)
const i4Claim=()=>Math.max(.3,1-.12*i4Lv('qm')-(S.i4.cert.iso?.1:0));    // Reklamationsfaktor
const i4AbsF=()=>Math.max(.4,1-.1*i4Lv('saf'));                          // Krankheitsfaktor
const i4Cert={iso:{n:'Qualitätszertifikat (ISO 9001)',sec:6000,need:['qm',2]},env:{n:'Umweltzertifikat (ISO 14001)',sec:7000,need:['env',2]}};
function i4CertBuy(k){const c=i4Cert[k];if(!c||S.i4.cert[k]||i4Lv(c.need[0])<c.need[1])return false;if(k==='env'&&!i4FilterBuilt())return false;   // Umweltzertifikat setzt eine gebaute Filteranlage voraus
const p=i4C(c.sec);if(S.money<p)return false;S.money-=p;S.i4.cert[k]=1;i4Hist('cert_'+k,'Zertifizierung: '+c.n,true);i4Hist('cert1','Erste Zertifizierung',true);return true;}
/* ---------- Automatisierung ---------- */
const I4AL=[{n:'Manueller Betrieb',sec:0,d:'Du fährst Anlagen selbst an, stellst Fahrweisen ein und priorisierst Wartung.'},{n:'Teilautomatisierung',sec:3000,d:'Anfahrautomatik; Operatoren stellen die Fahrweise in sicheren Grenzen nach.'},{n:'Vernetzte Produktion',sec:30000,need:['it',1],d:'Anlagen tauschen Daten aus, Materialflüsse und Lastmanagement passen sich an.'},{n:'Intelligente Fabrik',sec:3e5,need:['it',3],d:'Wartung, Personal und Planung werden optimiert (Management-KI Stufe 2).'},{n:'Autonome Industrie',sec:3e6,need:['wl',3],d:'Management-KI koordiniert alle Bereiche in deinem Budgetrahmen.'}];
function i4AlBuy(){const l=S.i4.al;if(l>=5)return false;const d=I4AL[l];if(d.need&&i4Lv(d.need[0])<d.need[1])return false;const c=i4C(d.sec);if(S.money<c)return false;S.money-=c;S.i4.al=l+1;i4Hist('al'+S.i4.al,'Automatisierung: '+I4AL[l].n,true);dirty();return true;}
const i4AutoStart=()=>S.i4.al>=2||(S.total||0)<1e8;   // Einsteiger: Anlagen fahren nach Störungen selbst an (41.32)
/* ---------- Gebrauchtmaschinen ---------- */
const i4Cond=m=>Math.max(.05,1-(m.u?m.u.wear:0));
function i4UsedGen(){const r=i4rnd;const ids=TYPES.map((t,k)=>k).filter(k=>typeBuilt(k)&&unitsOf(k).length<TYPES[k].max);if(!ids.length)return;const t=ids[Math.floor(r()*ids.length)];const age=1+Math.floor(r()*18),hrs=Math.floor(r()*age*900),wear=Math.min(.9,.1+r()*.7),maint=r(),tech=Math.max(0,1-age/25-r()*.1),eff=Math.max(.7,.95-wear*.2+tech*.05);
 const lv=Math.max(1,Math.floor(Math.max(1,bestLv(t))*(.5+r()*.4)));const val=extraCost(t);S.i4.used.push({id:Math.floor(r()*1e9),t,age,hrs,wear,maint,tech,eff,lv,rem:Math.round((1-wear)*100),price:val*(.35+.4*(1-wear)),ins:0});if(S.i4.used.length>5)S.i4.used.shift();}
function i4UsedBuy(id){const o=S.i4.used.find(x=>x.id===id);if(!o||!i4Open('used'))return false;const slot=freeSlots()[0];if(slot===undefined||anyBuilding()||unitsOf(o.t).length>=TYPES[o.t].max)return false;const p=o.ins?o.price:o.price*1.08;if(S.money<p)return false;S.money-=p;const i=S.u.length;S.u.push(mkUnit(o.t,slot,o.lv,0));S.u[i].ct=Math.max(0,LVCAP.findIndex(c=>c>=o.lv));S.u[i].wr=o.wear;S.i4.used=S.i4.used.filter(x=>x!==o);
 const m=S.i4.m[i]=i4Mk(i,MST.READY);m.used={age:o.age,eff:o.eff,tech:o.tech,hrs0:o.hrs,price:p};m.inv=p;m.cm=3;m.cmT=0;dirty();I4BUS.emit('built',{i});return true;}
const i4UsedInspect=id=>{const o=S.i4.used.find(x=>x.id===id);if(!o||o.ins)return false;const c=o.price*.04;if(S.money<c)return false;S.money-=c;o.ins=1;return true;};
/* Wiederverkauf: nur Zusatzmaschinen; nie mehr als die nachweisbaren Investitionen (inkl. Kaufpreis) × Zustand × 0,6 */
const i4SellValue=i=>{const m=mrt(i);const cond=Math.max(.1,1-(S.u[i].wr||0)*.7);const base=extraCost(S.u[i].t)*.5;return Math.min(.6*Math.max(m.inv,base*.5)*cond,.6*(m.inv||base));};
function i4Sell(i){const u=S.u[i];if(!u||!built(i)||u.stored||unitsOf(u.t).filter(j=>built(j)&&!S.u[j].stored).length<2||u.t===0)return false;const v=i4SellValue(i);u.stored=true;u.lv=Math.max(u.lv,1);S.money+=v;delete S.i4.m[i];S.stats.resale=(S.stats.resale||0)+v;dirty();I4BUS.emit('removed',{i});return v;}
/* ---------- Märkte / Handel ---------- */
const I4MK=[{n:'Lokaler Markt',price:1,q:.5,tr:0,lead:1,comp:.2,cert:null,gate:0},{n:'Regionaler Markt',price:1.12,q:.7,tr:.03,lead:1.3,comp:.35,cert:null,gate:1e6},{n:'Nationaler Markt',price:1.25,q:.85,tr:.06,lead:1.7,comp:.5,cert:'iso',gate:2e8},{n:'Europäischer Markt',price:1.4,q:.95,tr:.1,lead:2.3,comp:.65,cert:'iso',gate:2e10},{n:'Internationaler Markt',price:1.6,q:1.05,tr:.16,lead:3.2,comp:.8,cert:'env',gate:2e12}];
const i4MkOk=k=>(S.total||0)>=I4MK[k].gate&&(!I4MK[k].cert||S.i4.cert[I4MK[k].cert]);
function i4SetMk(k){if(!I4MK[k]||!i4MkOk(k))return false;S.i4.mk=k;return true;}
/* Angebote anpassen (nach genOffer): Preis ↑, Mindestqualität ↑, Lieferzeit ↑, Transportkosten & Reklamationsrisiko wirken netto */
function i4AdjustOffer(o){const m=I4MK[S.i4.mk||0];if(!m||o.i4)return;o.i4=1;o.mk=S.i4.mk||0;const tr=m.tr*(S.i4.rail.lv>0?.8:1);o.reward=o.reward*m.price*(1-tr);o.minq=Math.max(o.minq||0,m.q*.9);o.dur=Math.round(o.dur*m.lead);o.risk=Math.max(0,Math.min(.5,(m.q-quality())*.6))*i4Claim();}
/* ---------- Versicherungen ---------- */
const I4INS=[{id:'mach',n:'Maschinenschaden',prem:.0025,ded:.2,cap:20,d:'erstattet Reparaturkosten abzüglich Selbstbeteiligung'},{id:'out',n:'Produktionsausfall',prem:.004,ded:.3,cap:60,d:'erstattet 40 % des Einnahmeausfalls ab 60 s Stillstand'},{id:'veh',n:'Fahrzeugschäden',prem:.0012,ded:.2,cap:10,d:'Teilerstattung bei LKW-/Zugschäden'},{id:'sup',n:'Lieferprobleme',prem:.0015,ded:.3,cap:12,d:'Teilerstattung bei Rohstoffmangel'},{id:'bi',n:'Betriebsunterbrechung',prem:.005,ded:.35,cap:90,d:'Pauschale bei Totalstillstand'}];
const I4INS_TERM=1800,I4INS_WAIT=120;
const i4Prem=d=>{let wear=0,n=0;for(let i=0;i<S.u.length;i++)if(built(i)){wear+=S.u[i].wr||0;n++;}wear=n?wear/n:0;return i4C(1)*d.prem*(1+wear*.8+(S.i4.st.claims||0)*.05)*(1-.04*i4Lv('fin'));};
function i4InsBuy(id){const d=I4INS.find(x=>x.id===id);if(!d||!i4Open('ins'))return false;const p=S.i4.ins[id];if(p&&p.end>now())return false;S.i4.ins[id]={start:now(),end:now()+I4INS_TERM*1000,paid:0,used:0};return true;}
const i4InsActive=id=>{const p=S.i4.ins[id];return p&&p.end>now()&&now()-p.start>=I4INS_WAIT*1000?p:null;};
function i4Claim1(id,loss,why){const d=I4INS.find(x=>x.id===id),p=i4InsActive(id);if(!p||loss<=0)return 0;
 if(d.id==='mach'&&why&&why.wear>=.95)return 0;   // Ausschluss: grobe Vernachlässigung
 const room=i4C(d.cap)-p.used;if(room<=0)return 0;const pay=Math.min(room,Math.max(0,loss*(id==='out'?.4:1)-(id==='out'?0:loss*d.ded)));if(pay<=0)return 0;
 p.used+=pay;S.money+=pay;S.i4.st.claims++;S.i4.st.exp=(S.i4.st.exp||0);S.stats.insured=(S.stats.insured||0)+pay;return pay;}
function i4InsTick(dt){for(const d of I4INS){const p=S.i4.ins[d.id];if(!p)continue;if(p.end<=now()){delete S.i4.ins[d.id];continue;}const c=i4Prem(d)*dt;if(S.money>=c){S.money-=c;p.paid+=c;S.stats.premium=(S.stats.premium||0)+c;}else p.end=now();}}
/* ---------- Bahn ---------- */
const I4RAIL=[{n:'Gleisanschluss',sec:1.5e5,d:'Gleise ans Werk'},{n:'Verladebahnhof',sec:5e5,d:'Be-/Entladung, Lagerfläche'},{n:'Güterwaggons',sec:1e6,d:'je Zug mehr Ladung'}];
const i4RailCap=()=>S.i4.rail.lv>=3?3:S.i4.rail.lv>=2?2:1;
function i4RailBuy(){const l=S.i4.rail.lv;if(l>=3||!i4Open('rail'))return false;const c=i4C(I4RAIL[l].sec);if(S.money<c)return false;S.money-=c;S.i4.rail.lv=l+1;i4Hist('rail'+S.i4.rail.lv,'Bahn: '+I4RAIL[l].n);dirty();return true;}
/* Zug: Fahrplan alle 6 Spielminuten; liefert Hackschnitzel/Brennstoff ins Silo, bezahlt wie ein LKW (Bargeld, Rest Lieferantenrechnung); Ladung nur wenn Silo Platz hat */
const RAIL_PER=360;
function i4RailTick(dt){const r=S.i4.rail;if(r.lv<1||!logActive('chips'))return;r.next-=dt;
 for(let k=r.trains.length-1;k>=0;k--){const t=r.trains[k];t.p+=dt/(t.ph==='in'?25:t.ph==='unload'?20:25);if(t.p>=1){t.p=0;if(t.ph==='in'){t.ph='unload';}else if(t.ph==='unload'){i4RailUnload(t);t.ph='out';}else{r.trains.splice(k,1);}}}
 if(r.next<=0&&r.trains.length<1&&r.lv>=2){r.next=RAIL_PER;const kind=(S.sil.fuel>=0&&siloFrac('fuel')<siloFrac('chips')&&logActive('fuel'))?'fuel':'chips';r.trains.push({id:Math.floor(i4rnd()*1e9),k:kind,ph:'in',p:0,done:0});}
 else if(r.next<=0)r.next=30;}
function i4RailUnload(t){if(t.done)return;t.done=1;const k=t.k,cap=siloCap(k),un=unitCost(k)*.8;const load=truckLoad(k)*(6+3*(i4RailCap()-1));let add=Math.min(load,Math.max(0,cap-S.sil[k]));const afford=(Math.max(0,S.money)+Math.max(0,apLimit()-apOpen()))/Math.max(un,1e-12);add=Math.min(add,afford);if(add<=0)return;
 const cost=add*un,cash=Math.min(Math.max(0,S.money),cost);S.money-=cash;S.stats.spent+=cash;if(cost-cash>1e-9)S.apq.push({amt:cost-cash,due:now()+300000});S.sil[k]+=add;S.stats.rail=(S.stats.rail||0)+add;I4BUS.emit('stock',{k,add});
 if(!S.i4.st.rail1){S.i4.st.rail1=1;i4Hist('rail_first','Erster Zug entladen',true);}}
/* ---------- Übernahmen ---------- */
const I4ACQN=['Nordholz Faserwerke','Alpenplatte AG','Baltic Dämmstoffe','Rheinfaser GmbH','Donau-Werke','Küstenholz KG'];
function i4AcqGen(){const L=i4rnd;const n=I4ACQN[Math.floor(L()*I4ACQN.length)]+' '+(1+Math.floor(L()*98));const cap=.04+.12*L(),cond=.35+.5*L(),debt=L()*.5;S.i4.acq.push({id:Math.floor(L()*1e9),n,cap,cond,debt,staff:2+Math.floor(L()*14),rep:.3+.6*L(),stock:L(),val:i4C(9000)*(.6+cap*6)*(.5+cond)});if(S.i4.acq.length>3)S.i4.acq.shift();}
function i4AcqBuy(id){const o=S.i4.acq.find(x=>x.id===id);if(!o||!i4Open('acq')||(S.pl||0)<1)return false;const c=o.val*(1+o.debt*.3);if(S.money<c)return false;S.money-=c;S.i4.acq=S.i4.acq.filter(x=>x!==o);S.i4.subs.push({id:o.id,n:o.n,cap:o.cap,cond:o.cond,debt:o.debt*o.val,integ:0,staff:o.staff,rep:o.rep});i4Hist('acq1','Erste Unternehmensübernahme: '+o.n,true);i4Hist('acq_'+o.id,'Übernahme: '+o.n);dirty();return true;}
function i4SubImprove(id){const s=S.i4.subs.find(x=>x.id===id);if(!s||s.cond>=.98)return false;const c=i4C(4000)*(1+s.cap*8);if(S.money<c)return false;S.money-=c;s.cond=Math.min(1,s.cond+.15);dirty();return true;}
function i4SubIntegrate(id){const s=S.i4.subs.find(x=>x.id===id);if(!s||s.integ>=1)return false;const c=i4C(6000);if(S.money<c)return false;S.money-=c;s.integ=1;dirty();return true;}
/* Beitrag der Tochterunternehmen: Anteil des Werkeinkommens, begrenzt durch Zustand/Integration; Schulden werden aus dem Ertrag bedient (kein Geld aus dem Nichts) */
const i4SubIncome=()=>{let r=0;for(const s of S.i4.subs)r+=incomeBase()*s.cap*s.cond*(.6+.4*s.integ);return r;};
/* ---------- Unternehmensgeschichte & Statistik (komprimiert) ---------- */
function i4Hist(k,txt,once){const h=S.i4.hist;if(h.some(x=>x.k===k))return;if(h.length>=150)h.splice(1,1);h.push({k,t:Math.floor(S.pt||0),m:Math.floor(S.total||0),x:String(txt).slice(0,80)});}
function i4Milestones(){const R=i4Hist;R('found','Firmengründung');if(S.u.length>1)R('first','Erste Anlage');if(S.stats.collects>0)R('profit','Erster Gewinn');if(S.staff.length>0)R('staff1','Erster Mitarbeiter');if(S.total>=1e6)R('mio','Erste Million');if(chainTypes().length>=PRODCHAIN.length)R('line','Erste vollständige Produktionslinie');if((S.pl||0)>0)R('pl'+S.pl,'Prestige '+S.pl);if((S.world||0)>0)R('w'+S.world,'Neue Industriewelt erschlossen');if(S.stats.rail>0)R('exp','Erste Bahnlieferung');if(S.i4.mk>=3)R('intl','Erste internationale Lieferung');}
function i4Bucket(dt){const b=S.i4.bk;S.i4._bt=(S.i4._bt||0)+dt;if(S.i4._bt>=600){S.i4._bt=0;const L=i4LineOee();b.push([Math.floor(S.pt||0),Math.round(S.total),Math.round(income()*100)/100,L.insufficientData?0:Math.round(L.oee*100)]);if(b.length>144)b.splice(0,b.length-144);}}
/* Unternehmensstufe: bestimmt sichtbare Gebäude/Entwicklung */
function i4StageNow(){const t=S.total||0,al=S.i4.al,r=S.i4.rail.lv;return t>=1e13&&al>=4?5:t>=1e11?4:t>=1e9?3:t>=2e6?2:1;}
/* ---------- Management-KI ---------- */
const I4AI_MODE=['Nur Empfehlungen','Routineaufgaben','Innerhalb Budget','Autonom'];
function i4AiTasks(){const machines=[];for(let i=0;i<S.u.length;i++){if(!built(i))continue;const m=mrt(i);const wear=S.u[i].wr||0;machines.push({id:i,state:S.u[i].br?'fault':m.st===MST.MAINTENANCE||m.st===MST.OVERHAUL?'maintenance':m.st,wear});}
 const resources=[];for(const k of KINDS)if(logActive(k))resources.push({id:k,stock:S.sil[k],minimumStock:siloCap(k)*.3});
 const T=SIM4.prioritize({machines,resources});for(const t of T){if(t.type==='repair'){const f=S.u[t.targetId].fault;t.cost=partCost((f&&f.part)||'v')*2;}else if(t.type==='maintenance')t.cost=partCost('v')*2;else t.cost=0;}
 for(let i=0;i<S.u.length;i++){const m=S.i4.m[i];if(m&&built(i)&&m.st===MST.READY&&!S.u[i].br)T.push({type:'start',targetId:i,priority:90,cost:0});if(m&&built(i)&&(S.u[i].wr||0)>.9&&!m.job&&i4Open('ovh'))T.push({type:'overhaul',targetId:i,priority:55,cost:i4OvhCost(i)});}
 return T.sort((a,b)=>b.priority-a.priority);}
function i4AiRun(){const ai=S.i4.ai;const T=i4AiTasks();const mode=ai.mode;const free=S.staff.filter(e=>e.role==='mechanic'&&!(e.absent>0)).length+1;const budget=Math.max(0,S.money*ai.budget);
 const allow=k=>mode>=1&&(k.type==='start'||k.type==='repair'||k.type==='maintenance'||k.type==='restock'||(k.type==='overhaul'&&mode>=3));
 const r=SIM4.assign(T,{budget:mode>=2?budget:mode>=1?budget*.5:0,staff:free,allow});const done=[];
 for(const k of r.assigned){let ok=false;if(k.type==='start')ok=i4Cmd(k.targetId,'start');else if(k.type==='repair'){const b=S.money;repair(k.targetId);ok=S.money<b||!S.u[k.targetId].br;}else if(k.type==='maintenance'){const b=S.money;maintain(k.targetId);ok=S.money<=b;}else if(k.type==='overhaul')ok=i4Overhaul(k.targetId);else if(k.type==='restock')ok=false;
  if(ok)done.push(k);}
 const adv=T.filter(t=>!done.includes(t)).slice(0,5);ai.rec=adv.map(t=>({type:t.type,targetId:t.targetId,priority:t.priority}));
 for(const k of done){ai.log.unshift({t:Math.floor(S.pt||0),x:k.type+': '+(typeof k.targetId==='number'?TY(k.targetId).n:k.targetId)});}if(ai.log.length>20)ai.log.length=20;return {done,tasks:T};}
/* ---------- Bedienung ---------- */
function i4Cmd(i,c){const m=mrt(i);if(!built(i))return false;if(c==='start'){if(m.job)return false;m.hold=0;m.go=1;if(m.st===MST.OFF){return i4Go(i,MST.READY);}return m.st===MST.READY;}
 if(c==='stop'){if(m.st===MST.RUNNING||m.st===MST.REDUCED){m.hold=1;return i4Go(i,MST.STOPPING);}if(m.st===MST.READY){m.hold=1;return i4Go(i,MST.OFF);}return false;}return false;}
function i4StartAll(){let n=0;for(let i=0;i<S.u.length;i++)if(built(i)){const m=mrt(i);if(m.job)continue;m.hold=0;m.go=1;if(m.st===MST.OFF&&i4Go(i,MST.READY))n++;else if(m.st===MST.READY)n++;}return n;}
/* ---------- Haupttick ---------- */
const I4HT={t:0,a:0};
function i4Tick(dt){i4Init();const t=now();const s4=S.i4;
 for(const k of Object.keys(s4.m))if(!(+k<S.u.length))delete s4.m[k];
 for(let i=0;i<S.u.length;i++){const u=S.u[i];
  if(constructing(i)){s4.cons[i]=1;continue;}
  if(!built(i)){continue;}
  let m=s4.m[i];if(m&&m.t!==undefined&&m.t!==u.t){delete s4.m[i];m=null;}   // Anlage an diesem Platz wurde ersetzt (Welt-/Prestigewechsel, Tests)
  if(!m){m=s4.m[i]=i4Mk(i,s4.cons[i]?MST.READY:MST.RUNNING);if(s4.cons[i]){m.cm=0;m.cmT=0;delete s4.cons[i];I4BUS.emit('built',{i});}}
  i4Step(i,m,dt,t);i4Account(i,dt);
  if((I4HT.a+=0)===0&&m.tr.length<60&&(m.trT=(m.trT||0)+dt)>=5){m.trT=0;m.tr.push([Math.round(m.sp*100)/100,Math.round(cap(i)/Math.max(1e-9,idealRate(i))*100)/100,m.st===MST.FAULT?1:0]);}}
 i4Seq(dt);
 /* Kosten: Wartung der Modernisierungen, Reserveaggregate, Energiequellen, Abteilungen */
 const upkeep=(i4MaintRate()+i4RedUpkeep()+i4EnRun()+i4DepUpkeep())*incomeBase();if(upkeep>0)payDue('o',upkeep*dt);
 for(const k in s4.red){const r=s4.red[k];if(r&&r.n>0)r.wear=Math.min(1,r.wear+dt/7200);}
 i4InsTick(dt);i4RailTick(dt);
 I4HT.t+=dt;if(I4HT.t>=5){I4HT.t=0;s4.stage=i4StageNow();i4Milestones();i4Bucket(5);i4Dirty('twin');i4Dirty('eco');if(typeof W3!=='undefined'&&W3.i4sync)W3.i4sync();
  if(i4Open('used')){s4.usedT+=5;if(s4.usedT>=240||!s4.used.length){s4.usedT=0;i4UsedGen();}}
  if(i4Open('acq')&&(S.pl||0)>=1&&s4.acq.length<3&&i4rnd()<.05)i4AcqGen();
  if(S.i4.ai.mode>=1&&(S.i4.al>=3||S.i4.ai.mode>=1&&i4Lv('wl')>=1))i4AiRun();else i4AiRun.last=0;
  /* Tochterunternehmen bedienen Schulden aus eigenem Ertrag */
  for(const sb of s4.subs){if(sb.debt>0){const pay=Math.min(sb.debt,incomeBase()*sb.cap*sb.cond*.2*5);sb.debt-=pay;}}}
 if(!i4Tick.once){i4Tick.once=1;}}
function i4Seq(dt){}
function i4Step(i,m,dt,t){const u=S.u[i],age=(t-m.since)/1000,eng=i4Eng();
 if(u.br&&m.st!==MST.FAULT&&m.st!==MST.MAINTENANCE&&m.st!==MST.OVERHAUL&&m.st!==MST.OFF){if(SIM4.canGo(m.st,MST.FAULT))i4Go(i,MST.FAULT);else m.st=MST.FAULT,m.since=t;I4BUS.emit('fault',{i});}
 else if(!u.br&&m.st===MST.FAULT){m.rep++;S.i4.st.rep++;i4Go(i,MST.MAINTENANCE);I4BUS.emit('repaired',{i});}
 switch(m.st){
  case MST.MAINTENANCE:{const j=m.job;
   if(j&&j.k==='ovh'){if(age>=I4T.maint){i4Go(i,MST.OVERHAUL);j.end=t+j.dur;}break;}
   if(j&&!j.end)j.end=t+j.dur;
   if(j?t>=j.end:age>=I4T.maint/eng){if(j){i4JobDone(i,m);m.go=1;}m.hold=0;i4Go(i,MST.OFF);i4Go(i,MST.READY);}
   break;}
  case MST.OVERHAUL:{if(!m.job){i4Go(i,MST.OFF);break;}if(t>=m.job.end){i4JobDone(i,m);m.hold=0;m.go=1;i4Go(i,MST.OFF);i4Go(i,MST.READY);}break;}
  case MST.OFF:{if(m.job)i4Go(i,MST.MAINTENANCE);else if(m.shut&&!m.hold){m.shut=0;i4Go(i,MST.READY);}break;}
  case MST.READY:{
   if(m.cm>=0&&m.cm<5){m.cmT+=dt*(1+(m.used?0:0));const need=I4T.cm[m.cm]/eng;if(m.cmT>=need){m.cmT=0;m.cm++;if(m.cm===3&&i4rnd()<Math.max(.02,.25-.06*i4Lv('eng')-.1*(S.staff.some(e=>e.role==='technologist')?1:0))){u.br=1;u.fault=mkFault(i);u.bt0=t;u.rp=0;u.rstart=0;toast('Inbetriebnahme-Fehler an '+TY(i).n+' – bitte beheben');m.cm=3;}}
    if(m.cm<5)break;m.cm=-1;m.go=1;i4Hist('cm_'+i4Id(i),'Inbetriebnahme: '+TY(i).n);}
   if(m.hold)break;
   if(!(i4AutoStart()||m.go)){if(!m.noted){m.noted=1;toast(TY(i).n+' wartet auf Freigabe – Betriebsleitung öffnen.');}break;}
   const pr=i4Prereq(i).filter(x=>x!=='Sperre');if(pr.length)break;
   m.noted=0;if(I4T.heat[i4Id(i)]){i4Go(i,MST.HEATING);}else i4Go(i,MST.STARTING);if(m.st!==MST.READY)m.go=0;break;}
  case MST.HEATING:{if(i4Prereq(i).filter(x=>x!=='Sperre').length){if(age>5){m.shut=1;i4Go(i,MST.STOPPING);}break;}const d=(I4T.heat[i4Id(i)]||12)/eng;if(age>=d)i4Go(i,MST.STARTING);break;}
  case MST.STARTING:{if(age>=I4T.start/eng)i4Go(i,MST.RUNNING);break;}
  case MST.STOPPING:{if(age>=I4T.stop)i4Go(i,MST.OFF);break;}
  case MST.RUNNING:case MST.REDUCED:{
   const id=i4Id(i),st=i4Steam();const sh=i4Info[id].steam>0&&st<.25;
   if(sh){m.hold=0;m.shut=1;i4Go(i,MST.STOPPING);break;}
   const f=i4Info[id].steam>0?Math.max(.35,.35+.65*st):1;m.rf=f;
   if(f<.95&&m.st===MST.RUNNING)i4Go(i,MST.REDUCED);else if(f>=.95&&m.st===MST.REDUCED)i4Go(i,MST.RUNNING);
   break;}
  case MST.FAULT:{if(S.i4.red&&i4RedCover(i)>0&&!m.redOn){m.redT=(m.redT||0)+dt;const d=I4RED.find(x=>x.id===m.redBy);if(d&&m.redT>=d.sw){m.redOn=1;const r=S.i4.red[d.id];r.wear=Math.min(1,r.wear+.1);toast('Reserveaggregat übernimmt: '+d.n);}}break;}}
 if(m.st!==MST.FAULT){m.redOn=0;m.redT=0;}}
/* ---------- Verknüpfung der Ereignisse mit Geld/Versicherung ---------- */
function i4OnRepairPaid(i,fee){const w=S.u[i].wr||0;i4Claim1('mach',fee,{wear:w});}
/* ---------- Ableitungen für Wirtschaft ---------- */
const i4Mult=()=>S.i4?i4QMult()*(S.i4.plan.q==='eco'?1:1):1;
const i4OpexMult=()=>S.i4?Math.max(.3,i4Energy().costMult*i4EnMult()*(S.i4.plan.q==='premium'?1.08:S.i4.plan.q==='eco'?.9:1)):1;
const i4Extra=()=>S.i4?i4SubIncome():0;
/* ---------- Speicherstand ---------- */
function i4Sanitize(){i4Init();const s=S.i4,f=(v,d,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:d));
 s.v=I4_V;s.rs=(Number.isFinite(s.rs)&&s.rs>0)?Math.floor(s.rs)>>>0||1:1;s.al=Math.floor(f(s.al,1,1,5));s.mk=Math.floor(f(s.mk,0,0,4));s.stage=Math.floor(f(s.stage,1,1,5));s.autoStart=!!s.autoStart;s.expert=!!s.expert;
 for(const k of['m','cons','dep','en','red','ins','cert','st','tw','ai','rail','plan'])if(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k]))s[k]=I4_DEF()[k];
 for(const k of['hist','bk','used','acq','subs'])if(!Array.isArray(s[k]))s[k]=[];
 s.hist=s.hist.filter(x=>x&&typeof x.k==='string').slice(-150).map(x=>({k:String(x.k).slice(0,30),t:f(x.t,0,0,1e12),m:f(x.m,0,0,1e30),x:String(x.x||'').slice(0,80)}));
 s.bk=s.bk.filter(Array.isArray).slice(-144).map(a=>a.slice(0,4).map(v=>f(v,0,0,1e30)));
 s.used=s.used.filter(o=>o&&TYPES[o.t]).slice(0,5).map(o=>({id:f(o.id,0,0,1e12),t:Math.floor(f(o.t,0,0,TYPES.length-1)),age:f(o.age,1,0,60),hrs:f(o.hrs,0,0,1e7),wear:f(o.wear,.5,0,1),maint:f(o.maint,.5,0,1),tech:f(o.tech,.5,0,1),eff:f(o.eff,.85,.5,1.05),lv:Math.floor(f(o.lv,1,1,1e6)),rem:f(o.rem,50,0,100),price:f(o.price,1,0,1e30),ins:o.ins?1:0}));
 s.acq=s.acq.filter(o=>o&&typeof o.n==='string').slice(0,3).map(o=>({id:f(o.id,0,0,1e12),n:String(o.n).slice(0,40),cap:f(o.cap,.05,0,.5),cond:f(o.cond,.5,0,1),debt:f(o.debt,0,0,10),staff:Math.floor(f(o.staff,3,0,99)),rep:f(o.rep,.5,0,1),stock:f(o.stock,.5,0,1),val:f(o.val,1,0,1e30)}));
 s.subs=s.subs.filter(o=>o&&typeof o.n==='string').slice(0,12).map(o=>({id:f(o.id,0,0,1e12),n:String(o.n).slice(0,40),cap:f(o.cap,.05,0,.5),cond:f(o.cond,.5,0,1),debt:f(o.debt,0,0,1e30),integ:o.integ?1:0,staff:Math.floor(f(o.staff,3,0,99)),rep:f(o.rep,.5,0,1)}));
 for(const k of Object.keys(s.m)){const i=+k;if(!(i>=0&&i<S.u.length)||!s.m[k]||typeof s.m[k]!=='object'){delete s.m[k];continue;}const m=s.m[k],d=i4Mk(i);
  if(!Object.values(MST).includes(m.st))m.st=MST.RUNNING;for(const x of['since','hrs','pl','run','out','ideal','good','rel','inv','rep','cm','cmT','pend']){m[x]=f(m[x],d[x],-1,1e30);}
  m.t=Math.floor(f(m.t,S.u[i].t,-1,TYPES.length));if(m.t!==S.u[i].t)m.t=S.u[i].t;m.since=f(m.since,now(),0,1e16);m.sp=f(m.sp,1,.7,1.3);m.rel=f(m.rel,0,0,.6);m.hold=m.hold?1:0;if(!m.dt||typeof m.dt!=='object')m.dt=d.dt;for(const x in d.dt)m.dt[x]=f(m.dt[x],0,0,1e30);
  const mods={};if(m.mods&&typeof m.mods==='object')for(const c in m.mods)if(I4MODS_BY[c]&&m.mods[c])mods[c]=1;m.mods=mods;
  if(m.job&&(typeof m.job!=='object'||!['mod','ovh'].includes(m.job.k)||(m.job.k==='mod'&&!I4MODS_BY[m.job.id])))m.job=null;if(m.job){m.job.end=f(m.job.end,0,0,1e16);m.job.dur=f(m.job.dur,1e4,1e3,1e8);}
  if(m.used&&typeof m.used==='object')m.used={age:f(m.used.age,5,0,60),eff:f(m.used.eff,.85,.5,1.05),tech:f(m.used.tech,.5,0,1),hrs0:f(m.used.hrs0,0,0,1e7),price:f(m.used.price,0,0,1e30)};else m.used=null;
  m.tr=Array.isArray(m.tr)?m.tr.filter(Array.isArray).slice(-60).map(a=>[f(a[0],1,0,3),f(a[1],1,0,5),a[2]?1:0]):[];
  if(m.st===MST.FAULT&&!S.u[i].br)m.st=MST.MAINTENANCE;if(S.u[i].br&&m.st===MST.RUNNING)m.st=MST.FAULT;}
 for(const k in s.cons)if(!(+k>=0&&+k<S.u.length))delete s.cons[k];
 for(const d of I4DEP)s.dep[d.id]=Math.floor(f(s.dep[d.id],0,0,5));for(const d of I4EN)if(s.en[d.id]!==undefined)s.en[d.id]=Math.floor(f(s.en[d.id],0,0,5));
 for(const d of I4RED){const r=s.red[d.id];if(r)s.red[d.id]={n:Math.floor(f(r.n,0,0,3)),wear:f(r.wear,0,0,1)};}
 for(const d of I4INS){const p=s.ins[d.id];if(p)s.ins[d.id]={start:f(p.start,0,0,1e16),end:f(p.end,0,0,1e16),paid:f(p.paid,0,0,1e30),used:f(p.used,0,0,1e30)};}
 s.rail.lv=Math.floor(f(s.rail.lv,0,0,3));s.rail.next=f(s.rail.next,0,0,1e5);s.rail.trains=(Array.isArray(s.rail.trains)?s.rail.trains:[]).slice(0,3).map(t=>({id:f(t&&t.id,0,0,1e12),k:t&&t.k==='fuel'?'fuel':'chips',ph:['in','unload','out'].includes(t&&t.ph)?t.ph:'in',p:f(t&&t.p,0,0,1),done:t&&t.done?1:0}));
 s.plan.q=['eco','standard','premium'].includes(s.plan.q)?s.plan.q:'standard';const ids=TYPES.map(t=>t.id);s.plan.pri=(Array.isArray(s.plan.pri)?s.plan.pri:[]).filter((x,k,a)=>ids.includes(x)&&a.indexOf(x)===k);for(const id of ids)if(!s.plan.pri.includes(id))s.plan.pri.push(id);
 s.ai.mode=Math.floor(f(s.ai.mode,0,0,3));s.ai.budget=f(s.ai.budget,.2,.01,.9);s.ai.log=(Array.isArray(s.ai.log)?s.ai.log:[]).slice(0,20).map(l=>({t:f(l&&l.t,0,0,1e12),x:String(l&&l.x||'').slice(0,60)}));
 s.tw.layer=String(s.tw.layer||'prod').slice(0,16);s.tw.on=!!s.tw.on;for(const k in s.cert)s.cert[k]=s.cert[k]?1:0;for(const k of['ovh','rep','claims','exp'])s.st[k]=f(s.st[k],0,0,1e9);i4Dirty();}
