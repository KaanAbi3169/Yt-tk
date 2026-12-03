/* ---------- Visualisierung: Live-Verläufe (Leitwarte) und grafischer Forschungsbaum (V3 §25, §27) ---------- */
const TREND={a:[],acc:0,N:120};   // 120 Proben à 5 Sim-Sekunden = 10 min Verlauf (nicht gespeichert)
function trendTick(dt){TREND.acc+=dt;if(TREND.acc<5)return;TREND.acc=0;
 const inc=income(),ox=opexRate();let sc=0,sf=0;try{sc=siloFrac('chips');sf=siloFrac('fuel');}catch(e){}
 TREND.a.push({inc,net:inc-ox,q:labActive()?quality()*100:null,sc:sc*100,sf:sf*100,fg:fgCap()>0?fgStock()/fgCap()*100:0});
 if(TREND.a.length>TREND.N)TREND.a.shift();}
function spark(key,label,fmtv,col){
 const a=TREND.a.map(x=>x[key]).filter(v=>v!=null&&isFinite(v));
 if(a.length<2)return `<div class="kv">${label}<b>sammelt Daten …</b></div>`;
 const mn=Math.min(...a),mx=Math.max(...a),rg=(mx-mn)||1,W=300,H=44;
 const pts=a.map((v,i)=>(i/(a.length-1)*W).toFixed(1)+','+(H-3-(v-mn)/rg*(H-6)).toFixed(1)).join(' ');
 return `<div class="kv" style="margin-top:6px">${label}<b>${fmtv(a[a.length-1])}</b></div><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" style="background:#f2f5fa;border-radius:6px"><polyline fill="none" stroke="${col}" stroke-width="2" points="${pts}"/></svg><div class="ds" style="display:flex;justify-content:space-between"><span>min ${fmtv(mn)}</span><span>max ${fmtv(mx)}</span></div>`;}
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
  det=`<div class="card"><div class="nm">${r.n}</div><div class="ds">${r.d}${lk?'<br><b>Benötigt: '+RES.find(x=>x.id===r.req[0]).n+' Stufe '+r.req[1]+'</b>':''}</div><div class="kv">Stufe <b>${l}/${r.max}</b>${done?'':' · Dauer <b>'+fmtT(r.t(l))+'</b>'}</div><div class="btnrow"><button class="btn" ${lk||done||busy||!free||S.money<c?'disabled':''} onclick="startRes('${r.id}')">${lk?'Gesperrt':done?'Erledigt':busy?'In Arbeit':!free?'Alle Labore belegt':'Erforschen'}<small>${done||busy?'':eur(c)}</small></button></div></div>`;}}
 return `<div class="card"><div class="nm" style="font-size:14px">Forschungsbaum</div><div class="ds">Grün = abgeschlossen, gelb = in Arbeit, grau = gesperrt. Knoten antippen für Details.</div><div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${e}${n}</svg></div></div>${det}`;}
