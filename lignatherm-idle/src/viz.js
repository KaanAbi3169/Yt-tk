/* ---------- Visualisierung: Live-Verläufe (Leitwarte) und grafischer Forschungsbaum (V3 §25, §27) ---------- */
const TREND={a:[],acc:0,N:120};   // 120 Proben à 5 Sim-Sekunden = 10 min Verlauf (nicht gespeichert)
function trendTick(dt){TREND.acc+=dt;if(TREND.acc<5)return;TREND.acc=0;awardTick();
 const inc=income(),ox=opexRate();let sc=0,sf=0;try{sc=siloFrac('chips');sf=siloFrac('fuel');}catch(e){}
 TREND.a.push({inc,net:inc-ox,q:labActive()?quality()*100:null,sc:sc*100,sf:sf*100,fg:fgCap()>0?fgStock()/fgCap()*100:0});
 if(TREND.a.length>TREND.N)TREND.a.shift();}
function spark(key,label,fmtv,col){
 const a=TREND.a.map(x=>x[key]).filter(v=>v!=null&&isFinite(v));
 if(a.length<2)return `<div class="kv">${label}<b>sammelt Daten …</b></div>`;
 const mn=Math.min(...a),mx=Math.max(...a),rg=(mx-mn)||1,W=300,H=44;
 const pts=a.map((v,i)=>(i/(a.length-1)*W).toFixed(1)+','+(H-3-(v-mn)/rg*(H-6)).toFixed(1)).join(' ');
 return `<div class="kv" style="margin-top:6px">${label}<b>${fmtv(a[a.length-1])}</b></div><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" style="background:#f2f5fa;border-radius:6px"><polyline fill="none" stroke="${col}" stroke-width="2" points="${pts}"/></svg><div class="ds" style="display:flex;justify-content:space-between"><span>min ${fmtv(mn)}</span><span>max ${fmtv(mx)}</span></div>`;}
function schemaCard(){const lq=lineQ(),q=lq.q,nodes=PRODCHAIN.map(id=>{const t=TI[id],on=typeBuilt(t),c=typeCap(t);return {id,t,n:TYPES[t].n,on,u:on&&c>0?Math.min(1,q/c):0,hot:on&&lq.who===t,i:firstUnit(t)};});
 const W=nodes.length*88,H=72;let svg='';
 nodes.forEach((nd,i)=>{const x=i*88;if(i)svg+=`<line x1="${x-10}" y1="30" x2="${x}" y2="30" stroke="${nd.on?'#2f8a46':'#c5cad3'}" stroke-width="3"/>`;
  const col=!nd.on?'#e4e7ee':nd.hot?'#f0c14a':nd.u>.8?'#8fd0a4':'#b9d4f5';
  svg+=`<g ${nd.i>=0?`onclick="selectStation(${nd.i})" style="cursor:pointer"`:''}><rect x="${x}" y="8" width="78" height="44" rx="7" fill="${col}" stroke="#243044" stroke-width="1"/><text x="${x+39}" y="26" text-anchor="middle" font-size="8" font-weight="700" fill="#1a2744">${esc(nd.n.length>14?nd.n.slice(0,13)+'…':nd.n)}</text><text x="${x+39}" y="42" text-anchor="middle" font-size="9" fill="#333">${nd.on?nf0(nd.u*100)+' %':'fehlt'}</text></g>`;});
 return `<div class="card"><div class="nm" style="font-size:14px">Anlagen-Schaltbild</div><div class="ds">Kette von der Annahme bis zum Lager. Gelb ist der Engpass, die Zahl ist Durchsatz durch Kapazität. Antippen öffnet die Anlage.</div><div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${svg}</svg></div></div>`;}
function chartsCard(){const p=v=>nf0(v)+' %';
 return `<div class="card"><div class="nm" style="font-size:14px">Live-Verläufe (letzte ${Math.round(TREND.a.length*5/60)} min)</div>${spark('inc','Einnahmen/s',v=>eur(v),'#2f8a46')}${spark('net','Netto/s',v=>eur(v),'#2a64d0')}${spark('q','Qualität',p,'#b86b00')}${spark('sc','Hackschnitzel-Silo',p,'#8a5a2b')}${spark('sf','Brennstoff-Silo',p,'#c1281d')}${spark('fg','Fertigwarenlager',p,'#6c3fb5')}</div>`;}
/* Forschungsbaum: Spalten nach Abhängigkeitstiefe */
function resDepth(r,m){if(m[r.id]!=null)return m[r.id];const par=r.req?RES.find(x=>x.id===r.req[0]):null;return m[r.id]=par?resDepth(par,m)+1:0;}
function resLayout(){const m={};RES.forEach(r=>resDepth(r,m));const cols=[];RES.forEach(r=>{(cols[m[r.id]]=cols[m[r.id]]||[]).push(r);});
 const pos={};cols.forEach((c,ci)=>c.forEach((r,ri)=>pos[r.id]={x:ci,y:ri}));return{cols,pos};}
let RTSEL=null;
function resTree(){const {cols,pos}=resLayout();const CW=128,RH=54,NW=112,NH=42,W=cols.length*CW,H=Math.max(...cols.map(c=>c.length))*RH+6;
 let e='',n='';
 RES.forEach(r=>{if(!r.req)return;const a=pos[r.req[0]],b=pos[r.id];e+=`<path d="M${a.x*CW+NW},${a.y*RH+NH/2+3} C${a.x*CW+NW+14},${a.y*RH+NH/2+3} ${b.x*CW-14},${b.y*RH+NH/2+3} ${b.x*CW},${b.y*RH+NH/2+3}" fill="none" stroke="${resLocked(r)?'#b9c0cf':'#2f8a46'}" stroke-width="2"/>`;});
 RES.forEach(r=>{const p=pos[r.id],l=rl(r.id),done=l>=r.max,busy=S.rq.some(q=>q.id===r.id),lk=resLocked(r);
  const fill=done?'#cfeed8':busy?'#ffe9a8':lk?'#e4e7ee':'#ffffff',st=done?'#2f8a46':busy?'#b86b00':lk?'#aab1c2':'#2a64d0';
  n+=`<g onclick="RTSEL='${r.id}';render(true)" style="cursor:pointer"><rect x="${p.x*CW}" y="${p.y*RH+3}" width="${NW}" height="${NH}" rx="8" fill="${fill}" stroke="${RTSEL===r.id?'#000':st}" stroke-width="${RTSEL===r.id?3:2}"/><text x="${p.x*CW+6}" y="${p.y*RH+20}" font-size="10.5" font-weight="700" fill="#222">${r.n.length>17?r.n.slice(0,16)+'…':r.n}</text><text x="${p.x*CW+6}" y="${p.y*RH+36}" font-size="10" fill="#555">${lk?'🔒 gesperrt':busy?'läuft …':'Stufe '+l+'/'+r.max}</text></g>`;});
 let det='';if(RTSEL){const r=RES.find(x=>x.id===RTSEL);if(r){const l=rl(r.id),done=l>=r.max,busy=S.rq.some(q=>q.id===r.id),lk=resLocked(r),c=done?0:r.c(l),free=S.rq.length<resSlots();
  det=`<div class="card"><div class="nm">${r.n}</div><div class="ds">${r.d}${lk?'<br><b>Benötigt: '+RES.find(x=>x.id===r.req[0]).n+' Stufe '+r.req[1]+'</b>':''}</div><div class="kv">Stufe <b>${l}/${r.max}</b>${done?'':' · Dauer <b>'+formatDuration(r.t(l))+'</b>'}</div><div class="btnrow"><button class="btn" ${lk||done||busy||!free||S.money<c?'disabled':''} onclick="startRes('${r.id}')">${lk?'Gesperrt':done?'Erledigt':busy?'In Arbeit':!free?'Alle Labore belegt':'Erforschen'}<small>${done||busy?'':eur(c)}</small></button></div></div>`;}}
 return `<div class="card"><div class="nm" style="font-size:14px">Forschungsbaum</div><div class="ds">Grün = abgeschlossen, gelb = in Arbeit, grau = gesperrt. Knoten antippen für Details.</div><div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${e}${n}</svg></div></div>${det}`;}
/* ---------- Meilensteine / Awards (V3 §35): einmalig, Belohnung = +1 Ruf, kein Geld ---------- */
const AWARDS=[
 {id:'a_cash',n:'Erste Auszahlung',d:'Kasse einmal auszahlen',ok:()=>S.stats.collects>=1},
 {id:'a_ord10',n:'Zuverlässiger Lieferant',d:'10 Aufträge erfüllen',ok:()=>S.stats.orders>=10,pr:()=>S.stats.orders/10},
 {id:'a_ship25',n:'Spedition läuft',d:'25 Abholungen durchführen',ok:()=>(S.stats.shipped||0)>=25,pr:()=>(S.stats.shipped||0)/25},
 {id:'a_t6',n:'Erste Million',d:'1 Mio. € Gesamtverdienst',ok:()=>S.total>=1e6,pr:()=>Math.log10(Math.max(1,S.total))/6},
 {id:'a_t9',n:'Milliardär',d:'1 Mrd. € Gesamtverdienst',ok:()=>S.total>=1e9,pr:()=>Math.log10(Math.max(1,S.total))/9},
 {id:'a_t12',n:'Industriekonzern',d:'1 Bio. € Gesamtverdienst',ok:()=>S.total>=1e12,pr:()=>Math.log10(Math.max(1,S.total))/12},
 {id:'a_all',n:'Vollausbau',d:'Alle Anlagentypen gebaut',ok:()=>TYPES.every((x,i)=>typeBuilt(i)),pr:()=>TYPES.filter((x,i)=>typeBuilt(i)).length/TYPES.length},
 {id:'a_rep25',n:'Guter Ruf',d:'25 Ruf erreichen',ok:()=>S.rep>=25,pr:()=>S.rep/25},
 {id:'a_q',n:'Qualitätsführer',d:'Qualität ≥ 100 % bei aktivem Labor',ok:()=>labActive()&&quality()>=1},
 {id:'a_staff',n:'Starkes Team',d:'10 Mitarbeiter beschäftigen',ok:()=>S.staff.length>=10,pr:()=>S.staff.length/10},
 {id:'a_res',n:'Forscherdrang',d:'20 Forschungsstufen insgesamt',ok:()=>Object.values(S.res||{}).reduce((a,b)=>a+b,0)>=20,pr:()=>Object.values(S.res||{}).reduce((a,b)=>a+b,0)/20},
 {id:'a_p1',n:'Neuanfang',d:'Erste Prestigestufe erreichen',ok:()=>(S.pl||0)>=1},
 {id:'a_p3',n:'Werkbetreiber',d:'Prestigestufe 3 erreichen',ok:()=>(S.pl||0)>=3,pr:()=>(S.pl||0)/3}];
function awardTick(){S.aw=S.aw||{};for(const a of AWARDS){if(S.aw[a.id])continue;let ok=false;try{ok=a.ok();}catch(e){}if(ok){S.aw[a.id]=Math.floor(now()/1000);S.rep++;try{toast('🏆 Meilenstein: '+a.n+' (+1 Ruf)');SFX.up();}catch(e){}}}}
function awardCard(){S.aw=S.aw||{};const n=AWARDS.filter(a=>S.aw[a.id]).length;
 return `<h3>Meilensteine (${n}/${AWARDS.length})</h3><div class="card">${AWARDS.map(a=>{const got=S.aw[a.id];const p=got?1:Math.max(0,Math.min(1,a.pr?a.pr():0));return `<div class="kv" style="margin-top:6px">${got?'🏆':'○'} ${a.n}<b>${got?'erreicht':nf0(p*100)+' %'}</b></div><div class="ds">${a.d}</div>${got?'':`<div class="pb y"><i style="width:${p*100}%"></i></div>`}`;}).join('')}<div class="ds">Belohnung je Meilenstein: +1 Ruf (kein Geld).</div></div>`;}
