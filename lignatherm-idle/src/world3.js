/* Teil 3: Szene (Einheiten, Netze, Fahrzeuge), Arbeiter, Partikel, Kamera, Qualität, Vorschaubilder */
(function(){
const {renderer,scene,cam,sun,MB,COL}=W3;
const SL=W3.SLOTS;const posOf=i=>SL[S.u[i].slot]||[0,-400];W3.posOf=posOf;
const V3=THREE.Vector3;
const sObj=[];W3.sObj=sObj;
const clampf=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const firstUnit=t=>S.u.findIndex(u=>u.t===t);
const firstBuilt=t=>S.u.findIndex((u,i)=>u.t===t&&built(i));
W3.firstUnit=firstUnit;W3.firstBuilt=firstBuilt;
/* gibt nur EIGENE Ressourcen frei; gemeinsam genutzte (W3.share, W3.MAT) bleiben erhalten */
const TEXKEYS=['map','emissiveMap','normalMap','roughnessMap','metalnessMap','aoMap','alphaMap'];
function disposeGroup(g){g.traverse(o=>{if(o.geometry&&!W3.isShared(o.geometry))o.geometry.dispose();
 (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(!m||m===W3.MAT||W3.isShared(m))return;TEXKEYS.forEach(k=>{const t=m[k];if(t&&!W3.isShared(t))t.dispose();});m.dispose();});});}
/* ---------- Förderband-Texturen ---------- */
function beltTexture(rev){const c=document.createElement('canvas');c.width=64;c.height=32;const g=c.getContext('2d');g.fillStyle='#3a4150';g.fillRect(0,0,64,32);g.fillStyle='#4d566a';for(let i=0;i<4;i++){g.beginPath();g.moveTo(i*16,0);g.lineTo(i*16+8,16);g.lineTo(i*16,32);g.lineTo(i*16+4,32);g.lineTo(i*16+12,16);g.lineTo(i*16+4,0);g.fill();}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
const beltTexF=W3.share(beltTexture()),beltMatF=W3.share(new THREE.MeshLambertMaterial({map:beltTexF}));
/* ---------- Einheiten (Maschinen) ---------- */
const hitGeo=new THREE.BoxGeometry(1,1,1),hitMat=new THREE.MeshBasicMaterial({visible:false});
W3.hits=[];
let lastU=null;
const sigOf=i=>(S.u[i].stored?'s':built(i)?'b'+tierOf(S.u[i].lv)+(modernizing(i)?'m':''):'c')+'@'+S.u[i].slot+'r'+(S.u[i].rot||0);
function ensure(i){while(sObj.length<=i)sObj.push({grp:null,ctx:null,sig:'',hit:null,fill:.5});}
function clearUnits(){for(const o of sObj){if(o.grp){scene.remove(o.grp);disposeGroup(o.grp);}if(o.hit){scene.remove(o.hit);}}sObj.length=0;W3.hits.length=0;W3.netDirty=true;if(palletInst){scene.remove(palletInst);palletInst.dispose();palletInst=null;}}
function buildStation(i){
 ensure(i);const o=sObj[i],u=S.u[i];if(o.grp){scene.remove(o.grp);disposeGroup(o.grp);}
 const isB=built(i),t=isB?tierOf(u.lv):0;
 const ctx=isB?W3.MODELS[TYPES[u.t].id](t):W3.MODELS.plot(true);
 const p=posOf(i);ctx.grp.position.set(p[0],0,p[1]);ctx.grp.rotation.y=u.rot>0?(u.rot-1)*Math.PI/2:0;ctx.grp.visible=!u.stored;scene.add(ctx.grp);o.grp=ctx.grp;o.ctx=ctx;o.sig=sigOf(i);o.tier=t;o.type=u.t;
 if(W3.fitUnit)W3.fitUnit(ctx,u,i);
 if(isB){ctx.grp.add(W3.aoMesh(10.4,10.4,.04));}
 ctx.anim.forEach(a=>{a.ph=Math.random()*6;});
 if(!o.hit){o.hit=new THREE.Mesh(hitGeo,hitMat);scene.add(o.hit);W3.hits.push(o.hit);}
 o.hit.userData={unit:i};o.hit.visible=!u.stored;
 const h=Math.max(6,Math.min(ctx.top,24));o.hit.scale.set(9.2,h,9.2);o.hit.position.set(p[0],h/2,p[1]);o.hit.updateMatrixWorld();
 if(ctx.palletSpots&&firstUnit(TI.lager)===i)buildPallets(i,ctx);
 W3.netDirty=true;W3.framePending=true;W3.shadowDirty=true;}
/* ---------- Dekor (Fässer/Kisten/Kästen): global aus dem Spielzustand abgeleitet, nie an Stationen gebunden ---------- */
const DECOR=[['prop_Barrel_01',.9,.9,1.3],['prop_Barrel_01',.9,.9,1.3],['prop_plastic_crate_03',1.1,.8,.7],['prop_utility_box_02',1.2,.7,1.5]];
const decorGrp=new THREE.Group();scene.add(decorGrp);W3.decorGrp=decorGrp;
const hash=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x);};
const segDist=(px,pz,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;let t=L?((px-a[0])*dx+(pz-a[1])*dz)/L:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-(a[0]+t*dx),pz-(a[1]+t*dz));};
/* frei = innerhalb Zaun, außerhalb ALLER Anlagenflächen (auch leerer Plätze), abseits der Förderbänder und anderer Dekorobjekte */
W3.decorFree=function(x,z,r,placed){if(Math.abs(x)>38.7-r||Math.abs(z)>31.7-r)return false;
 for(const s of SL){if(Math.abs(x-s[0])<5.05+r&&Math.abs(z-s[1])<5.05+r)return false;}
 for(const pl of W3.beltPolys||[])for(let k=1;k<pl.length;k++)if(segDist(x,z,pl[k-1],pl[k])<1.0+r)return false;
 for(const p of placed)if(Math.hypot(x-p[0],z-p[1])<r+p[2]+.3)return false;return true;};
W3.rebuildDecor=function(){while(decorGrp.children.length)decorGrp.remove(decorGrp.children[0]);const placed=[];let miss=false;
 S.u.forEach((u,i)=>{if(!built(i)||u.stored)return;const c=posOf(i),cand=[];[-3.4,-1.1,1.2,3.5].forEach(t=>{cand.push([c[0]+5.55,c[1]+t],[c[0]+t,c[1]+5.55]);});
  const off=Math.floor(hash(i,u.t)*cand.length);const n=1+Math.floor(hash(i,7)*3);
  for(let k=0;k<n;k++){const d=DECOR[(i+k)%DECOR.length],r=Math.max(d[1],d[2])*.5;
   if(W3.assetState[d[0]]==='loading'||W3.assetState[d[0]]==='unloaded'){miss=true;continue;}
   const m=W3.cloneFit(d[0],d[1],d[2],d[3]);if(!m)continue;
   for(let q=0;q<cand.length;q++){const p=cand[(off+k*3+q)%cand.length];if(!W3.decorFree(p[0],p[1],r,placed))continue;
    m.position.set(p[0],0,p[1]);m.rotation.y=hash(i,k+3)*6.28;decorGrp.add(m);placed.push([p[0],p[1],r]);break;}}});
 W3.decorMiss=miss;W3.decorCount=placed.length;W3.shadowDirty=true;};
W3.decorDirty=true;W3.glbHooks.push(()=>{W3.decorDirty=true;});
W3.stationTop=i=>(sObj[i]&&sObj[i].ctx?sObj[i].ctx.top:8);
/* Baustellen-Vorschau für den nächsten Anlagentyp + Platzier-Markierungen */
let nextPlot=null,nextSig='';
function syncNextPlot(){const nt=nextType();const want=nt>=0&&!anyBuilding()?nt:-1;const sig=want+'';if(sig===nextSig)return;nextSig=sig;
 if(nextPlot){scene.remove(nextPlot.grp);disposeGroup(nextPlot.grp);nextPlot=null;}
 if(want>=0){const ctx=W3.MODELS.plot(true);const p=SL[TYPES[want].slot];ctx.grp.position.set(p[0],0,p[1]);scene.add(ctx.grp);nextPlot={grp:ctx,ctx,anim:ctx.anim,type:want};ctx.grp.traverse?0:0;nextPlot.grp=ctx.grp;nextPlot.ctx=ctx;ctx.anim.forEach(a=>{a.ph=0;});
  nextPlot.hit=nextPlot.hit||null;const cs=cellsAt(want,TYPES[want].slot,0,1);cs.forEach(k=>{if(k===TYPES[want].slot)return;const q=SL[k];const m=new THREE.Mesh(footGeo(),footMat);m.position.set(q[0],.18,q[1]);m.rotation.x=-Math.PI/2;m.scale.set(9.0,9.0,1);ctx.grp.add(m);});}
 W3.shadowDirty=true;}
const markers=[];let placing=null;
function initMarkers(){const geo=new THREE.BoxGeometry(9.2,.25,9.2);for(let k=0;k<SL.length;k++){const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:'#3ddc6a',transparent:true,opacity:.5,depthWrite:false}));m.position.set(SL[k][0],.2,SL[k][1]);m.visible=false;m.userData={slot:k};scene.add(m);markers.push(m);}}
let lockMeshes=[],lockRows=-1;
function updLand(){const lr=landRows();if(lr===lockRows)return;lockRows=lr;lockMeshes.forEach(m=>scene.remove(m));lockMeshes=[];
 {const st=[];for(let k=0;k<SL.length;k++)st[k]=slotLocked(k)?0:1;W3._st=st;}}
W3.updLand=updLand;
W3.setTheme=function(k){const c=new THREE.Color(THEMES[k||0][1]);W3.themeU.value.copy(c);};
W3.setCut=function(on){W3.cutU.value=on?1:0;W3.cutOn=!!on;};
W3.camGet=function(){return {tx:CS.gtx,tz:CS.gtz,zoom:CS.gzoom,az:CS.gaz};};
W3.camSet=function(c){if(!c||![c.tx,c.tz,c.zoom,c.az].every(Number.isFinite))return false;W3.userMoved=true;CS.gtx=c.tx;CS.gtz=c.tz;CS.gzoom=clampf(c.zoom,0.5,4.5);CS.gaz=c.az;return true;};
W3.setPlacing=function(t){placing=t;const fs=t==null?[]:(typeof placeSlots==='function'?placeSlots(t):freeSlots());markers.forEach((m,k)=>{m.visible=fs.indexOf(k)>=0;});syncFoots();};
W3.getPlacing=()=>placing;
const selRing=new THREE.Mesh(new THREE.RingGeometry(6.4,7.0,40),new THREE.MeshBasicMaterial({color:'#ffcb2e',transparent:true,opacity:.9,side:THREE.DoubleSide}));selRing.rotation.x=-Math.PI/2;selRing.position.y=.3;selRing.visible=false;scene.add(selRing);
W3.selectRing=function(i){if(i==null||i<0||!S.u[i]||S.u[i].stored){selRing.visible=false;return;}const p=posOf(i);selRing.position.set(p[0],.3,p[1]);selRing.visible=true;};
const footMat=new THREE.MeshBasicMaterial({color:'#f0c14a',transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide});
let footGeoInst=null;function footGeo(){if(!footGeoInst){footGeoInst=new THREE.PlaneGeometry(1,1);if(W3.share)W3.share(footGeoInst);}return footGeoInst;}
if(W3.share)W3.share(footMat);
const footGrp=new THREE.Group();scene.add(footGrp);let footSig='';
function syncFoots(){let sig='p'+(placing==null?'':placing);if(S)S.u.forEach(u=>{if(!u.stored&&u.slot>=0)sig+=u.slot+'.'+(u.rot||0)+'.'+(u.fit||0)+';';});if(sig===footSig)return;footSig=sig;
 while(footGrp.children.length)footGrp.remove(footGrp.children[0]);
 if(!S)return;
 const add=(k)=>{const q=SL[k];if(!q)return;const m=new THREE.Mesh(footGeo(),footMat);m.position.set(q[0],.16,q[1]);m.rotation.x=-Math.PI/2;m.scale.set(9.0,9.0,1);m.renderOrder=2;footGrp.add(m);};
 S.u.forEach(u=>{if(u.stored||!(u.slot>=0))return;const cs=cellsOf(u);if(cs.length<2)return;for(let n=1;n<cs.length;n++)add(cs[n]);});
 if(placing!=null&&typeof placeSlots==='function'){const s=placeSlots(placing)[0];if(s!=null){const cs=cellsAt(placing,s,0,1);for(let n=0;n<cs.length;n++)add(cs[n]);}}
}
/* Paletten (Instancing, Anzahl = Lagerfüllstand) */
let palletInst=null;
function buildPallets(i,ctx){
 if(palletInst){scene.remove(palletInst);palletInst.dispose();}
 const g=new THREE.BoxGeometry(.85,.9,.85);g.translate(0,.45,0);
 const m=new THREE.MeshLambertMaterial({color:'#ffffff'});
 palletInst=new THREE.InstancedMesh(g,m,ctx.palletSpots.length);palletInst.castShadow=true;palletInst.receiveShadow=true;palletInst.frustumCulled=false;
 const col=new THREE.Color();const cs=['#e8d4a8','#f2f5f9','#dcb978'];
 ctx.palletSpots.forEach((s,k)=>{col.set(cs[k%3]);palletInst.setColorAt(k,col);});
 palletInst.instanceColor.needsUpdate=true;palletInst.userData.i=i;scene.add(palletInst);W3.pallets=palletInst;
}
function placePallets(fill){
 const i=firstBuilt(TI.lager);if(!palletInst||i<0||!sObj[i]||!sObj[i].ctx||!sObj[i].ctx.palletSpots)return;const n=palletInst.count,vis=Math.round(fill*n),m=new THREE.Matrix4(),pos=posOf(i);
 const spots=sObj[i].ctx.palletSpots;const freeR=fgStock()>1e-9?Math.max(0,Math.min(1,(S.fgFree||0)/fgStock())):0;const nFree=Math.round(vis*freeR);
 const col=new THREE.Color();
 for(let k=0;k<n;k++){const s=spots[k];if(k>=vis){m.makeScale(0,0,0);}else{m.makeTranslation(pos[0]+s[0],0,pos[1]+s[1]);col.set(k<nFree?'#d5e4f6':'#e8d4a8');palletInst.setColorAt(k,col);}palletInst.setMatrixAt(k,m);}
 palletInst.instanceMatrix.needsUpdate=true;if(palletInst.instanceColor)palletInst.instanceColor.needsUpdate=true;}
/* ---------- Leitungsnetz: Förderbänder, Blowlines, Dampf- und Wasserrohre ---------- */
const NET={belts:[['annahme','refiner','#d9a85a'],['brennstoff','energie','#8a6a4a'],['form','presse','#f0e2b8'],['presse','saege','#d9c28a'],['saege','profil','#e0cd9a'],['profil','verpack','#e0cd9a'],['verpack','lager','#eadfc0']],
 blow:[['refiner','trockner'],['trockner','evojet'],['evojet','form']]};
let netGrp=null,crates=null,dots=null;const travB=[],travP=[];
const mkPoly=pts=>{let L=0;const seg=[];for(let k=1;k<pts.length;k++){const l=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);seg.push(l);L+=l;}return {pts,seg,L};};
function atPoly(pl,u){let d=u*pl.L;for(let k=0;k<pl.seg.length;k++){if(d<=pl.seg[k]||k===pl.seg.length-1){const t=pl.seg[k]?d/pl.seg[k]:0,a=pl.pts[k],b=pl.pts[k+1];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}d-=pl.seg[k];}return pl.pts[pl.pts.length-1];}
function route(a,b,off){return routeSlots(S.u[a].slot,S.u[b].slot,off||0,S.u[a].rot,S.u[b].rot);}
function pipe3(mb,pts,r,col){for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k];mb.P_(a[0],a[1],a[2],b[0],b[1],b[2],r,col,10);mb.C(b[0],b[1]-r,b[2],r*1.05,r*2,col,10);}
 const f=W3.kit.sh(col,-.25);for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1],L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);for(let t=1.5;t<L-.4;t+=3){const u=t/L;const x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u,z=a[2]+(b[2]-a[2])*u;const dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,dz=(b[2]-a[2])/L;mb.P_(x-dx*.06,y-dy*.06,z-dz*.06,x+dx*.06,y+dy*.06,z+dz*.06,r*1.4,f,10);}}}
function posts(mb,pts2,y,every){for(let k=1;k<pts2.length;k++){const a=pts2[k-1],b=pts2[k],L=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.max(1,Math.round(L/every));for(let i=0;i<=n;i++){const t=i/n;mb.B(a[0]+(b[0]-a[0])*t,0,a[1]+(b[1]-a[1])*t,.22,y-.1,.22,'#6c7a8f');}}}
const TRV={};/* gemeinsame Geometrie/Material der Reisenden (Kisten, Leuchtpunkte): einmal erzeugt, nie pro Neuaufbau */
function rebuildNet(){
 if(netGrp){scene.remove(netGrp);disposeGroup(netGrp);}netGrp=new THREE.Group();travB.length=0;travP.length=0;W3.beltPolys=[];const mb=new MB();const K=W3.kit;
 const A=id=>firstBuilt(TI[id]);
 // Förderbänder (Boden) mit Seitenschienen
 NET.belts.forEach(([ia,ib,col])=>{const a=A(ia),b=A(ib);if(a<0||b<0)return;const pts=route(a,b,0);W3.beltPolys.push(pts.map(q=>[q[0],q[1]]));
  for(let k=1;k<pts.length;k++){const p0=pts[k-1],p1=pts[k];const horiz=Math.abs(p1[0]-p0[0])>Math.abs(p1[1]-p0[1]);const L=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]);if(L<.2)continue;const cx=(p0[0]+p1[0])/2,cz=(p0[1]+p1[1])/2;
   mb.B(cx,.95,cz,horiz?L:1.0,.2,horiz?1.0:L,'#59606d');for(const s of [-1,1])mb.B(cx+(horiz?0:s*.5),1.1,cz+(horiz?s*.5:0),horiz?L:.1,.34,horiz?.1:L,'#f2c12a');
   const geo=new THREE.PlaneGeometry(horiz?L:.8,horiz?.8:L);geo.rotateX(-Math.PI/2);const uv=geo.attributes.uv;for(let q=0;q<uv.count;q++){if(horiz)uv.setX(q,uv.getX(q)*L);else uv.setY(q,uv.getY(q)*L);}
   const m=new THREE.Mesh(geo,beltMatF);m.position.set(cx,1.07,cz);m.receiveShadow=true;netGrp.add(m);
   for(let s=-L/2+1;s<=L/2;s+=3)mb.B(horiz?cx+s:cx,0,horiz?cz:cz+s,.22,.95,.22,'#6c7a8f');}
  travB.push({pl:mkPoly(pts),ta:S.u[a].t,tb:S.u[b].t,col,ph:Math.random()});});
 // Blowlines (isolierte Rohre auf Gestell)
 NET.blow.forEach(([ia,ib])=>{const a=A(ia),b=A(ib);if(a<0||b<0)return;const pts=route(a,b,-1.0);const y=3.6;const p3=[[pts[0][0],2.4,pts[0][1]]];pts.forEach(p=>p3.push([p[0],y,p[1]]));const lp=pts[pts.length-1];p3.push([lp[0],2.4,lp[1]]);
  pipe3(mb,p3,.42,'#c9d0da');posts(mb,pts,y-.4,6);travP.push({pl:mkPoly(pts),y:y+.55,ta:S.u[a].t,tb:S.u[b].t,col:'#fff1b8',ph:Math.random()});});
 // Dampfnetz: Energie → Refiner, Trockner, Presse (eigene Trasse auf den Gassen, kollisionsfrei)
 const e=A('energie');if(e>=0){const cons=['refiner','trockner','presse'].map(A).filter(i=>i>=0);
  cons.forEach(c=>{const pts=route(e,c,1.2);if(pts.length<2)return;const yh=6.2;const p3=[[pts[0][0],2.2,pts[0][1]]];pts.forEach(p=>p3.push([p[0],yh,p[1]]));const lp=pts[pts.length-1];p3.push([lp[0],2.4,lp[1]]);
   pipe3(mb,p3,.26,'#ffb347');posts(mb,pts,yh-.3,7);const mid=pts[Math.floor(pts.length/2)];K.valve(mb,mid[0],yh+.1,mid[1],'#d83a2a');
   travP.push({pl:mkPoly(pts),y:yh+.55,ta:TI.energie,tb:S.u[c].t,col:'#ffffff',ph:Math.random()});});
  const w2=A('wasser'),pr=A('presse');if(w2>=0&&pr>=0){const pts=route(pr,w2,-1.2);if(pts.length>1){const yh=5.0;const p3=[[pts[0][0],2.4,pts[0][1]]];pts.forEach(p=>p3.push([p[0],yh,p[1]]));const lp=pts[pts.length-1];p3.push([lp[0],2.4,lp[1]]);pipe3(mb,p3,.2,'#4a8dbd');posts(mb,pts,yh-.3,8);}}}
 netGrp.add(mb.mesh());scene.add(netGrp);
 // Reisende: Kisten (Bänder) und Leuchtpunkte (Rohre)
 if(crates){scene.remove(crates);crates.dispose();}if(dots){scene.remove(dots);dots.dispose();}
 if(!TRV.cg){TRV.cg=W3.share(new THREE.BoxGeometry(.75,.5,.75));TRV.cg.translate(0,.25,0);TRV.cm=W3.share(new THREE.MeshLambertMaterial({color:'#ffffff'}));TRV.dg=W3.share(new THREE.SphereGeometry(.24,8,6));TRV.dm=W3.share(new THREE.MeshBasicMaterial({color:'#ffffff'}));}
 crates=new THREE.InstancedMesh(TRV.cg,TRV.cm,160);crates.castShadow=false;crates.frustumCulled=false;scene.add(crates);
 const col=new THREE.Color();let idx=0;travB.forEach(b=>{b.n=Math.max(2,Math.round(b.pl.L/2.4));b.i0=idx;for(let k=0;k<b.n&&idx<160;k++){col.set(b.col);crates.setColorAt(idx++,col);}});for(;idx<160;idx++){col.set('#ddd');crates.setColorAt(idx,col);}crates.instanceColor.needsUpdate=true;crates.count=0;
 dots=new THREE.InstancedMesh(TRV.dg,TRV.dm,90);dots.frustumCulled=false;scene.add(dots);
 idx=0;travP.forEach(p=>{p.n=Math.max(2,Math.round(p.pl.L/3.2));p.i0=idx;for(let k=0;k<p.n&&idx<90;k++){col.set(p.col);dots.setColorAt(idx++,col);}});for(;idx<90;idx++){col.set('#fff');dots.setColorAt(idx,col);}dots.instanceColor.needsUpdate=true;dots.count=0;
 W3.shadowDirty=true;}

const blobMat=W3.share(new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.28,depthWrite:false}));
function blob(w,l,z){const m=new THREE.Mesh(W3.unitPlane(),blobMat);m.scale.set(w,l,1);m.rotation.x=-Math.PI/2;m.position.set(0,.06,z);return m;}
const vehicles={trucks:[],loaders:[],forks:[]};W3.vehicles=vehicles;
function wheel(mb,x,z,r){const o=x>0?1:-1;mb.Ch(x,r,z,r,.5,'x','#1b1d24',14);mb.Ch(x+o*.26,r,z,r*.58,.06,'x','#b9c0cc',10);mb.Ch(x+o*.3,r,z,r*.22,.06,'x','#59606d',8);}
function makeTruck(cabCol,trCol){
 const g=new THREE.Group();const ch=new MB(),dk='#2a2d36';
 ch.B(0,.5,-.4,1.9,.32,7.6,dk);                                                  // Rahmen
 ch.B(0,.75,3.0,2.45,1.7,2.2,cabCol);ch.B(0,2.45,3.25,2.35,1.0,1.7,sh2(cabCol,-.08));ch.B(0,3.45,3.1,2.3,.5,1.9,sh2(cabCol,-.2));   // Fahrerhaus mit Schlafkabine
 ch.B(0,1.65,4.1,2.1,.95,.06,'#8fc3dc');ch.B(0,2.65,4.08,2.0,.7,.06,'#8fc3dc');ch.B(1.24,1.7,3.7,.05,.95,1.0,'#8fc3dc');ch.B(-1.24,1.7,3.7,.05,.95,1.0,'#8fc3dc');
 ch.B(0,.55,4.1,1.7,.8,.08,'#202329');for(let i=0;i<4;i++)ch.B(0,.7+i*.17,4.15,1.5,.05,.04,'#b9c0cc');ch.B(0,.28,4.12,2.4,.3,.3,dk);
 ch.B(-.8,.8,4.14,.4,.22,.06,'#ffe9a8',0,true);ch.B(.8,.8,4.14,.4,.22,.06,'#ffe9a8',0,true);
 for(const sx of [-1.4,1.4]){ch.B(sx,1.8,3.95,.1,.6,.18,dk);ch.Ch(sx*.86,1.1,1.5,.34,1.5,'z','#b9c0cc',10);ch.C(sx*.52,2.4,2.2,.09,2.0,'#8d939d',6);}
 ch.B(0,1.0,3.0,.3,.1,.5,'#f2c12a');ch.B(0,3.95,3.1,.8,.14,.3,'#f2c12a',0,true);
 for(const z of [3.0,-1.6,-3.0])for(const sx of [-1.1,1.1])wheel(ch,sx,z,.56);
 for(const sx of [-1.1,1.1])wheel(ch,sx,.1,.56);
 // Details: Auspuff, Dieseltanks, Kotflügel, Seitenschutz, Lufthörner
 for(const sx of [-1,1]){ch.C(sx*1.15,1.6,1.9,.09,2.7,'#aeb7c4',8);ch.C(sx*1.15,4.3,1.9,.13,.15,'#59606d',8);ch.Ch(sx*1.1,.95,.5,.34,1.7,'z','#c9d0da',12);ch.B(sx*1.25,.35,-1.8,.08,.5,6.0,dk);
  for(const z of [3.0,.1,-1.6,-3.0])ch.B(sx*1.16,1.18,z,.46,.1,1.25,dk);}
 ch.B(0,3.98,3.1,1.6,.1,.5,'#8d939d');ch.B(0,.15,4.35,2.5,.22,.25,'#59606d');ch.B(0,.48,-4.3,1.8,.2,.12,'#f2f2f2');
 g.add(ch.mesh());
 const tr=new THREE.Group();tr.position.set(0,.95,-3.5);const tb=new MB();
 tb.B(0,0,3.4,2.5,.3,6.8,dk);tb.B(0,.3,3.4,2.4,2.5,6.8,trCol);
 for(let i=0;i<9;i++){tb.B(1.23,.35,.35+i*.75,.05,2.4,.12,sh2(trCol,-.16));tb.B(-1.23,.35,.35+i*.75,.05,2.4,.12,sh2(trCol,-.16));}
 tb.B(0,2.8,3.4,2.55,.1,6.9,sh2(trCol,-.3));tb.B(1.25,1.0,3.4,.04,.7,5.6,'#2a8a42');tb.B(-1.25,1.0,3.4,.04,.7,5.6,'#2a8a42');tb.B(0,.4,.02,2.3,1.9,.06,sh2(trCol,-.2));
 tb.B(.9,.1,6.75,.4,.2,.08,'#d83a2a',0,true);tb.B(-.9,.1,6.75,.4,.2,.08,'#d83a2a',0,true);
 tr.add(tb.mesh());g.add(tr);g.userData.tr=tr;g.add(blob(3.0,8.6,-.2));return g;}
function sh2(c,f){return W3.kit.sh(c,f);}
function makeLoader(){
 const g=new THREE.Group(),mb=new MB(),Y='#f2c12a',D='#2f343e';
 // Hinterwagen: Motorhaube, Gegengewicht, Kabine mit Verglasung
 mb.B(0,.95,-1.5,2.1,1.1,2.0,Y);mb.B(0,2.05,-1.5,1.9,.1,1.9,sh2(Y,-.2));mb.B(0,.95,-2.6,2.1,1.2,.5,D);mb.B(0,1.6,-2.45,1.0,.5,.3,'#8d939d');
 mb.B(0,2.1,-.55,2.0,1.55,1.8,Y);mb.B(0,2.3,.36,1.75,1.0,.06,'#8fc3dc');mb.B(0,2.3,-1.45,1.75,1.0,.06,'#8fc3dc');mb.B(1.02,2.3,-.55,.06,1.0,1.4,'#8fc3dc');mb.B(-1.02,2.3,-.55,.06,1.0,1.4,'#8fc3dc');
 mb.B(0,3.65,-.55,2.2,.14,2.1,D);mb.B(.7,3.85,-1.2,.3,.2,.3,'#ff9a1a',0,true);mb.C(-.8,2.0,-2.0,.12,1.6,'#aeb7c4',6);
 // Gelenk + Vorderwagen
 mb.B(0,.7,.1,.9,1.0,.7,D);mb.B(0,.95,1.0,1.9,.9,1.5,Y);mb.B(0,.4,1.0,1.5,.35,1.2,D);
 for(const z of [-1.4,1.2])for(const sx of [-1,1]){const x=sx*1.12;mb.Ch(x,.95,z,.95,.72,'x','#16181d',16);mb.Ch(x+sx*.34,.95,z,.55,.06,'x','#c5cbd4',12);mb.B(x+sx*.1,1.45,z,.12,.2,1.5,Y);}
 mb.B(.8,.8,1.78,.4,.3,.08,'#fff2c8',0,true);mb.B(-.8,.8,1.78,.4,.3,.08,'#fff2c8',0,true);
 g.add(mb.mesh());
 const arm=new THREE.Group();arm.position.set(0,1.45,1.3);const ab=new MB();
 for(const sx of [-1,1]){ab.B(sx*.95,0,0,.22,.34,2.9,'#e6a000');ab.P_(sx*.6,-.5,.3,sx*.7,.55,1.2,.09,'#c9ced8',6);}
 ab.B(0,.1,1.2,1.9,.18,.3,'#e6a000');
 ab.B(0,-.75,2.9,2.7,.8,1.1,'#d98f00');ab.B(0,-.95,3.55,2.7,.2,.7,'#b87800');ab.B(0,-.3,2.5,2.7,.45,.2,'#d98f00');
 for(let i=0;i<7;i++)ab.B(-1.2+i*.4,-1.0,3.95,.18,.18,.28,'#c9ced8');
 arm.add(ab.mesh());g.add(arm);g.userData.arm=arm;g.add(blob(3.2,6.6,.2));return g;}
function makeFork(){
 const g=new THREE.Group(),mb=new MB(),O='#ff8a2b',D='#2a2d36';
 mb.B(0,.35,-.35,1.25,.75,1.7,O);mb.B(0,.35,-1.25,1.25,1.0,.4,D);mb.B(0,1.1,-.4,1.1,.12,1.0,D);
 for(const sx of [-.5,.5]){mb.B(sx,1.1,.25,.07,1.45,.07,D);mb.B(sx,1.1,-.9,.07,1.45,.07,D);}mb.B(0,2.55,-.3,1.15,.07,1.25,D);for(let i=0;i<4;i++)mb.B(-.45+i*.3,2.62,-.3,.05,.04,1.2,'#59606d');
 mb.B(0,.9,-.5,.8,.15,.5,'#3a3f4a');mb.B(0,.45,.2,.5,.5,.5,sh2(O,-.2));mb.B(0,.55,.6,.1,.05,.3,D);
 for(const sx of [-.42,.42]){mb.B(sx,.2,.85,.16,2.4,.1,'#59606d');}mb.B(0,.35,.95,1.0,.12,.1,'#59606d');mb.B(0,1.4,.95,1.0,.1,.1,'#59606d');
 for(const z of [-.7,.3])for(const sx of [-1,1]){mb.Ch(sx*.65,.34,z,.34,.28,'x','#16181d',10);mb.Ch(sx*.75,.34,z,.2,.05,'x','#c5cbd4',8);}
 mb.B(-.35,.1,1.25,.14,.07,1.2,'#59606d');mb.B(.35,.1,1.25,.14,.07,1.2,'#59606d');mb.B(.55,2.6,-.9,.2,.18,.2,'#ff9a1a',0,true);
 g.add(mb.mesh());const pal=new MB();pal.B(0,.2,1.9,1.1,.12,1.1,'#a98a56');pal.B(0,.14,1.9,1.1,.08,1.1,'#8d703f');for(let i=0;i<3;i++)pal.B(0,.06,1.4+i*.5,1.1,.1,.14,'#8d703f');for(let k=0;k<3;k++)pal.B(0,.32+k*.34,1.9,1.0,.32,1.0,'#eadfc0');pal.B(0,1.34,1.9,1.02,.04,1.02,'#c9d8e8');
 const pm=pal.mesh();g.add(pm);g.userData.pal=pm;g.add(blob(1.8,3.0,.2));return g;}
const truckVars=[['#d93a3a','#f4f6fa'],['#2f6fb5','#e8f0fa'],['#e8a02a','#f6f1e2'],['#2a8a42','#eef5ee'],['#7a4bc4','#f1ecf8'],['#1f9db0','#e6f3f6'],['#c9c9d1','#ffffff'],['#e05a8a','#f9eef2']];
for(let k=0;k<12;k++){const v=truckVars[k%8],g=makeTruck(v[0],v[1]);g.visible=false;scene.add(g);vehicles.trucks.push({g,on:false,kind:'',x:0,z:0,state:'',t:0,tr:g.userData.tr});}
const PICK_COLS=[['#163a86','#f4f1e6'],['#8d2d2d','#f7f3ea'],['#1d6b45','#f3f6f1'],['#b86a12','#f8f4ea']];
for(let k=0;k<4;k++){const g=makeTruck(PICK_COLS[k][0],PICK_COLS[k][1]);g.visible=false;scene.add(g);
 const flag=new THREE.Mesh(new THREE.BoxGeometry(.42,1.1,.42),new THREE.MeshBasicMaterial({color:PICK_COLS[k][0]}));flag.position.set(0,5.4,1.2);g.add(flag);
 vehicles.trucks.push({g,on:false,kind:'pick',x:51.2,z:-66,state:'',t:0,tr:g.userData.tr,mode:'idle',slot:k,rot:0});}
vehicles.pickups=vehicles.trucks.slice(12);W3.pickVis=[];
/* Profi-LKW (prop_truck/prop_trailer, CC BY): ersetzt Zugmaschine und Auflieger, Kippgelenk bleibt */
const TRUCK_FLIP=false;
function proTrucks(){const G=W3.glb;if(!G.prop_truck||!G.prop_trailer)return;
 vehicles.trucks.forEach(v=>{if(v.pro||v.kind==='pick')return;v.pro=true;const g=v.g;const ch=g.children[0];g.remove(ch);ch.traverse(o=>{if(o.geometry)o.geometry.dispose();});
  const tr=v.tr;while(tr.children.length){const o=tr.children[0];tr.remove(o);o.traverse(q=>{if(q.geometry)q.geometry.dispose();});}
  const tm=W3.fitLong(G.prop_truck.scene,5.6,.6,TRUCK_FLIP);g.add(tm);
  const tl=W3.fitLong(G.prop_trailer.scene,6.2,0,!TRUCK_FLIP);tl.position.y=-.95;tr.add(tl);});
 W3.shadowDirty=true;}
function proYard(){const G=W3.glb;
 if(G.prop_loader)vehicles.loaders.forEach(v=>{if(v.pro)return;v.pro=true;const g=v.g;const ch=g.children[0];g.remove(ch);ch.traverse(o=>{if(o.geometry)o.geometry.dispose();});v.arm.visible=false;g.add(W3.fitLong(G.prop_loader.scene,4.6,-1.9,LOADER_FLIP));});
 if(G.prop_forklift)vehicles.forks.forEach(v=>{if(v.pro)return;v.pro=true;const g=v.g;const ch=g.children[0];g.remove(ch);ch.traverse(o=>{if(o.geometry)o.geometry.dispose();});g.add(W3.fitLong(G.prop_forklift.scene,3.1,-1.4,FORK_FLIP));});
 W3.shadowDirty=true;}
const LOADER_FLIP=0,FORK_FLIP=true;
W3.glbHooks.push(proTrucks,proYard);proTrucks();proYard();
for(let k=0;k<3;k++){const g=makeLoader();g.visible=false;scene.add(g);vehicles.loaders.push({g,ph:k*.33,arm:g.userData.arm});}
for(let k=0;k<3;k++){const g=makeFork();g.visible=false;scene.add(g);vehicles.forks.push({g,ph:k*.37,pal:g.userData.pal});}
const LANE={chips:{x:43.4,dir:1},fuel:{x:46.4,dir:1}};
const spawnT={chips:2,fuel:6};

/* ---------- Arbeiter (Instancing) ---------- */
const workerInst=[];let mechInst=null;
function buildWorkers(){
 const vest=['#ff8a2b','#2f9be0','#3fb85a'];
 // Körper: Beine, Stiefel, Torso mit Warnweste, Kopf, Schutzhelm; Arme getrennt (Schulter als Drehpunkt)
 const bodyOf=v=>{const mb=new MB(),pa='#2b3550',sk='#e0b890',sl='#3b4252';
  for(const sx of [-1,1]){mb.B(sx*.1,.1,0,.16,.56,.18,pa);mb.B(sx*.1,0,.04,.18,.12,.3,'#1f1f24');}
  mb.B(0,.62,0,.44,.1,.27,pa);mb.B(0,.66,0,.46,.05,.28,'#4a3a2a');
  mb.B(0,.72,0,.46,.5,.28,sl);mb.B(0,.74,0,.48,.46,.3,v);mb.B(0,1.0,.151,.48,.06,.02,'#f4f4f0');mb.B(0,.84,.151,.48,.06,.02,'#f4f4f0');mb.B(-.1,.76,.152,.04,.42,.02,'#f4f4f0');mb.B(.1,.76,.152,.04,.42,.02,'#f4f4f0');
  mb.B(0,1.2,0,.14,.1,.14,sk);mb.C(0,1.28,0,.15,.24,sk,10);mb.B(0,1.34,.14,.1,.05,.02,'#3a2a20');
  mb.C(0,1.46,0,.2,.1,'#ffd400',10);mb.C(0,1.54,0,.15,.06,'#ffd400',10);mb.B(0,1.45,.17,.3,.03,.14,'#e6bd00');mb.B(0,1.5,0,.04,.1,.3,'#e6bd00');
  mb.B(-.2,.62,-.18,.1,.14,.08,'#4a3a2a');mb.B(.2,.62,-.18,.1,.14,.08,'#4a3a2a');
  return mb.mesh().children[0].geometry;};
 const armsOf=v=>{const mb=new MB(),sl='#3b4252',sk='#d6a77a';
  for(const sx of [-1,1]){mb.B(sx*.31,-.28,0,.12,.32,.14,sl);mb.B(sx*.31,-.48,.02,.11,.22,.13,sl);mb.B(sx*.31,-.57,.03,.12,.1,.14,'#f2c12a');mb.B(sx*.31,.04,0,.14,.1,.16,v);}
  return mb.mesh().children[0].geometry;};
 vest.forEach(v=>{const im=new THREE.InstancedMesh(bodyOf(v),W3.MAT,16);im.castShadow=false;im.frustumCulled=false;im.count=0;scene.add(im);workerInst.push(im);
  const am=new THREE.InstancedMesh(armsOf(v),W3.MAT,16);am.castShadow=false;am.frustumCulled=false;am.count=0;scene.add(am);armInst.push(am);});
 mechInst=new THREE.InstancedMesh(bodyOf('#e8d11c'),W3.MAT,8);mechInst.frustumCulled=false;mechInst.count=0;scene.add(mechInst);
 mechArms=new THREE.InstancedMesh(armsOf('#e8d11c'),W3.MAT,8);mechArms.frustumCulled=false;mechArms.count=0;scene.add(mechArms);
}
const armInst=[];let mechArms=null;const _ax=new THREE.Vector3(1,0,0),_aq=new THREE.Quaternion(),_am=new THREE.Matrix4(),_sh=new THREE.Matrix4().makeTranslation(0,1.1,0);
function setArm(im,j,pos,yawQ,ang){_wm.compose(pos,yawQ,_ws);_aq.setFromAxisAngle(_ax,ang);_am.makeRotationFromQuaternion(_aq);_wm.multiply(_sh).multiply(_am);im.setMatrixAt(j,_wm);}
/* ---------- Partikel ---------- */
const puffTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,2,32,32,31);gr.addColorStop(0,'rgba(255,255,255,.95)');gr.addColorStop(.55,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
function mkParticles(color,op,max){const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color,map:puffTex,transparent:true,opacity:op,depthWrite:false}),max);im.count=0;im.frustumCulled=false;im.renderOrder=5;scene.add(im);return {im,p:[],max};}
let steam,smoke;W3.steamAt=(x,y,z)=>{if(steam)emit(steam,x,y,z,'steam');};
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_pp=new THREE.Vector3();
function emit(ps,x,y,z,kind){if(ps.p.length>=ps.max)return;ps.p.push({x:x+(Math.random()-.5)*.5,y,z:z+(Math.random()-.5)*.5,vx:(Math.random()-.4)*.5+(kind==='smoke'?.8:.2),vy:(kind==='smoke'?1.9:2.3)+Math.random()*.6,vz:(Math.random()-.5)*.4,life:0,max:(kind==='smoke'?5:3.4)+Math.random()*1.6});}
function stepParticles(ps,dt,kind){
 const a=ps.p;for(let i=a.length-1;i>=0;i--){const p=a[i];p.life+=dt;if(p.life>p.max){a.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;}
 let n=0;for(const p of a){const u=p.life/p.max;const s=(kind==='smoke'?0.7:0.5)+u*(kind==='smoke'?2.2:1.8);const f=u<.15?u/.15:1-(u-.15)/.85*.7;_pp.set(p.x,p.y,p.z);_s.set(s*f*1.9,s*f*1.9,1);_m.compose(_pp,cam.quaternion,_s);ps.im.setMatrixAt(n++,_m);}
 ps.im.count=n;ps.im.instanceMatrix.needsUpdate=true;}
/* ---------- Beacons (Engpass / Störung) ---------- */
const beacons=[];
function ensureBeacon(i){while(beacons.length<=i){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.9,0),new THREE.MeshBasicMaterial({color:'#ff3b30'}));m.visible=false;scene.add(m);beacons.push(m);}}
/* ---------- Initialisierung ---------- */
W3.init=function(){sun.target.position.set(0,0,-2);sun.position.set(-40,70,33);sun.target.updateMatrixWorld();
 W3.buildStatic();if(W3.loadModels)W3.loadModels();buildWorkers();steam=mkParticles('#ffffff',.7,70);smoke=mkParticles('#5d636e',.65,32);initMarkers();
 lastU=S.u;S.u.forEach((u,i)=>buildStation(i));syncNextPlot();rebuildNet();W3.resize();W3.setQuality(3);W3.initEnv();W3.autoFrame();CS.tx=CS.gtx;CS.tz=CS.gtz;CS.zoom=CS.gzoom;applyCam();
};

const CS={tx:0,tz:-2,zoom:1.15,az:Math.PI/4,el:0.62,gtx:0,gtz:-2,gzoom:1.15,gaz:Math.PI/4,shift:0,gshift:0,hw:50,hh:100};W3.CS=CS;
function applyCam(){
 const d=160;cam.position.set(CS.tx+Math.sin(CS.az)*Math.cos(CS.el)*d,Math.sin(CS.el)*d,CS.tz+Math.cos(CS.az)*Math.cos(CS.el)*d);cam.lookAt(CS.tx,0,CS.tz);
 cam.zoom=CS.zoom;cam.left=-CS.hw;cam.right=CS.hw;cam.top=CS.hh+CS.shift;cam.bottom=-CS.hh+CS.shift;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 // Sonne folgt Kamera-Ziel, damit der Schattenbereich scharf bleibt
 }
W3.resize=function(){const W=window.innerWidth,H=window.innerHeight;renderer.setSize(W,H,false);CS.hw=50;CS.hh=50*H/W;W3.W=W;W3.H=H;applyCam();W3.redrawNow();};
/* Sofort neu zeichnen: setSize/setPixelRatio leeren den Puffer – ohne direktes Zeichnen kann ein schwarzes Bild sichtbar werden */
W3.redrawNow=function(){try{if(!W3.ctxLost)renderer.render(scene,cam);}catch(e){console.warn('redraw',e);}};
W3.focus=function(i,z){const p=posOf(i);CS.gtx=p[0];CS.gtz=p[1];CS.gzoom=z||2.1;};
W3.focusSlot=function(k,z){CS.gtx=SL[k][0];CS.gtz=SL[k][1];CS.gzoom=z||2.1;};
W3.setShift=function(frac){CS.sfrac=frac*.5;};
W3.pan=function(dx,dy){W3.userMoved=true;const upp=2*CS.hw/CS.zoom/W3.W;const rx=Math.cos(CS.az),rz=-Math.sin(CS.az),fx=-Math.sin(CS.az),fz=-Math.cos(CS.az);
 CS.gtx-=rx*dx*upp;CS.gtz-=rz*dx*upp;CS.gtx+=fx*dy*upp/Math.sin(CS.el);CS.gtz+=fz*dy*upp/Math.sin(CS.el);CS.gtx=clampf(CS.gtx,-50,62);CS.gtz=clampf(CS.gtz,-52,48);CS.tx=CS.gtx;CS.tz=CS.gtz;};
W3.zoomBy=function(f){CS.gzoom=clampf(CS.gzoom*f,0.5,4.5);CS.zoom=CS.gzoom;};
W3.rotateBy=function(a){CS.gaz+=a;};
W3.autoFrame=function(){let xs=[],zs=[];S.u.forEach((u,i)=>{if(u.stored)return;const p=posOf(i);xs.push(p[0]);zs.push(p[1]);});const nt=nextType();if(nt>=0&&!anyBuilding()){xs.push(SL[TYPES[nt].slot][0]);zs.push(SL[TYPES[nt].slot][1]);}
 const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);const cx=(x0+x1)/2,cz=(z0+z1)/2;
 const ext=Math.max((x1-x0+z1-z0)*.5*.72,6)+9;CS.gtx=cx;CS.gtz=cz;CS.gzoom=clampf(34/ext,1.1,2.2);};
W3.reset=function(){W3.userMoved=false;W3.autoFrame();CS.gaz=Math.PI/4;};
const _sv=new V3();W3.screen=function(x,y,z){const v=_sv.set(x,y,z).project(cam);return {x:(v.x*.5+.5)*W3.W,y:(-v.y*.5+.5)*W3.H,vis:v.z<1};};
W3.pick=function(cx,cy){const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(cx/W3.W*2-1,-(cy/W3.H)*2+1),cam);
 const mk=markers.filter(m=>m.visible);if(mk.length){const h=r.intersectObjects(mk,false);if(h.length)return {slot:h[0].object.userData.slot};}
 const h=r.intersectObjects(W3.hits,false);return h.length?{unit:h[0].object.userData.unit}:null;};

/* ---------- Qualität ---------- */
let Q=2;W3.quality=()=>Q;
const MOBILE=/iPhone|iPad|Android|Mobile/i.test(navigator.userAgent)||('ontouchstart' in window&&screen.width<900);
W3.mobile=MOBILE;
const DPRQ=[0.9,1.15,1.5,2.0,3.0],SHQ=[0,24,8,3,1];
/* WebGL Context Loss: Spielstand liegt im Speicher (S) und wird gespeichert; nach Wiederherstellung neu aufbauen */
W3.ctxLost=false;
renderer.domElement.addEventListener('webglcontextlost',ev=>{ev.preventDefault();W3.ctxLost=true;try{save&&save();}catch(e){}const m=document.getElementById('ctxmsg');if(m)m.classList.add('on');},false);
renderer.domElement.addEventListener('webglcontextrestored',()=>{W3.ctxLost=false;W3.shadowDirty=true;lastU=null;try{W3.resize();W3.setQuality(Math.min(Q,2));}catch(e){console.warn(e);}const m=document.getElementById('ctxmsg');if(m)m.classList.remove('on');},false);
W3.setQuality=function(q){q=Math.max(0,Math.min(4,q));Q=q;const dpr=window.devicePixelRatio||1;
 renderer.setPixelRatio(Math.min(dpr,DPRQ[q]));
 {const f=[.3,.55,.8,1,1][q];(W3.vegMeshes||[]).forEach(m=>{m.count=Math.max(1,Math.floor((m.userData.n||m.count)*f));m.castShadow=q>=2&&!!m.userData.sh;});const ms=[512,1024,1024,2048,2048][q];if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}}
 W3.shadowEvery=SHQ[q];W3.shadowOn=q>=1;sun.castShadow=q>=1;W3.shadowDirty=true;
 renderer.setSize(window.innerWidth,window.innerHeight,false);W3.redrawNow();};
/* ---------- Vorschaubilder (Spielicons aus den echten 3D-Modellen) ---------- */
const thumbCache={};let thumbRT=null;
const thumbQ=[];W3.thumb=function(i,t){const key=i+'_'+t;if(thumbCache[key])return thumbCache[key];if(!thumbQ.some(x=>x[2]===key))thumbQ.push([i,t,key]);return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';};
W3.thumbStep=function(){const x=thumbQ.shift();if(!x)return false;thumbGen(x[0],x[1]);return true;};
function thumbGen(i,t){const key=i+'_'+t;if(thumbCache[key])return;
 const S2=new THREE.Scene();S2.background=null;S2.add(new THREE.HemisphereLight('#ffffff','#8fb87a',1.1));const dl=new THREE.DirectionalLight('#fff3dc',.9);dl.position.set(-30,50,30);S2.add(dl);
 const ctx=i===99?W3.MODELS.plot(true):W3.MODELS[TYPES[i].id](t);S2.add(ctx.grp);
 const h=ctx.top,cm=new THREE.OrthographicCamera(-8,8,8,-8,-100,200);const e=.62,a=Math.PI/4,d=60;
 const ty=Math.min(h,18)*.48;cm.position.set(Math.sin(a)*Math.cos(e)*d,ty+Math.sin(e)*d,Math.cos(a)*Math.cos(e)*d);cm.lookAt(0,ty,0);
 const sc=Math.max(6.2,h*.46+1.6);cm.left=-sc;cm.right=sc;cm.top=sc;cm.bottom=-sc;cm.updateProjectionMatrix();
 const S_=160;if(!thumbRT)thumbRT=new THREE.WebGLRenderTarget(S_,S_);
 const oldS=renderer.shadowMap.enabled,oldPR=renderer.getPixelRatio();renderer.shadowMap.enabled=false;
 renderer.setRenderTarget(thumbRT);renderer.setClearColor('#cfe8ff',1);renderer.clear();renderer.render(S2,cm);
 const buf=new Uint8Array(S_*S_*4);renderer.readRenderTargetPixels(thumbRT,0,0,S_,S_,buf);renderer.setRenderTarget(null);renderer.shadowMap.enabled=oldS;
 const cv=document.createElement('canvas');cv.width=cv.height=S_;const g=cv.getContext('2d');const img=g.createImageData(S_,S_);
 for(let y=0;y<S_;y++){img.data.set(buf.subarray((S_-1-y)*S_*4,(S_-y)*S_*4),y*S_*4);}g.putImageData(img,0,0);
 disposeGroup(ctx.grp);thumbCache[key]=cv.toDataURL('image/png');}
/* ---------- Frame-Update ---------- */
/* ---------- Frame-Update ---------- */
const crateMat=new THREE.Matrix4();let tAll=0,frameN=0,fpsAcc=0,fpsN=0,lowT=0,highT=0;
W3.vis={q:0,sp:0.2,util:[],bott:-1};
const DAYC=[new THREE.Color('#9fd6f5'),new THREE.Color('#34487a')],HS=[new THREE.Color('#d6ecff'),new THREE.Color('#5a6aa0')];
W3.setTime=t=>{tAll=t;};
function dayNight(){const ph=(typeof UI!=='undefined'&&UI.title)?.02:(tAll/300)%1;const k=clampf(.5-.5*Math.cos(ph*Math.PI*2)*1.4,0,1);
 scene.background.copy(DAYC[0]).lerp(DAYC[1],k);scene.fog.color.copy(scene.background);W3.hemi.color.copy(HS[0]).lerp(HS[1],k);W3.hemi.intensity=.62-.1*k;sun.intensity=.9-.5*k;
 sun.color.set(k>.3?'#a9b8ff':'#fff1d6');
 {const wn=(typeof UI!=='undefined'&&UI.title)?'klar':weather().n;if(wn!=='klar'){const sn=wn==='Schnee',g=new THREE.Color(sn?'#c9d2dc':'#6f7b88').multiplyScalar(1-k*.75);scene.background.lerp(g,.7);scene.fog.color.copy(scene.background);sun.intensity*=sn?.7:.4;W3.hemi.intensity*=sn?1.15:1.05;W3.hemi.color.lerp(new THREE.Color('#aab4c0'),.5);}}
 W3.night=k;if(W3.winMat)W3.winMat.color.setRGB(.5+k*2.2,.58+k*.92,.66-k*.2);if(W3.poolMat)W3.poolMat.opacity=clampf((k-.25)*1.3,0,.85);}
let nextAcc=0,tcap=[];
/* Wetter-Partikel (Regen/Schnee/Sturm) um den Kamerafokus */
const WN=700;let wGeo=null,wPts=null,wPos=null;
function initWeather(){wPos=new Float32Array(WN*3);for(let i=0;i<WN;i++){wPos[i*3]=(Math.random()-.5)*90;wPos[i*3+1]=Math.random()*45;wPos[i*3+2]=(Math.random()-.5)*90;}
 wGeo=new THREE.BufferGeometry();wGeo.setAttribute('position',new THREE.BufferAttribute(wPos,3));
 wPts=new THREE.Points(wGeo,new THREE.PointsMaterial({color:'#cfe4ff',size:3,transparent:true,opacity:.65,depthWrite:false,sizeAttenuation:false}));wPts.frustumCulled=false;wPts.renderOrder=6;wPts.visible=false;scene.add(wPts);}
function updWeather(dt){const w=weather().n;if(!wPts)initWeather();const on=w!=='klar'&&Q>=1;wPts.visible=on;if(!on)return;
 const snow=w==='Schnee',storm=w==='Sturm',fall=snow?3.5:storm?42:30,wind=storm?16:snow?1.2:3;const m=wPts.material;m.size=(snow?4.5:2.6)*(Math.min(window.devicePixelRatio||1,2));m.color.set(snow?'#ffffff':'#bcd6f5');
 const n=Q>=3?WN:Math.floor(WN*.5);wGeo.setDrawRange(0,n);const cx=CS.tx,cz=CS.tz;
 for(let i=0;i<n;i++){let x=wPos[i*3],y=wPos[i*3+1],z=wPos[i*3+2];y-=fall*dt*(.8+(i%7)*.06);x+=wind*dt*(snow?Math.sin(tAll*.8+i):1);
  if(y<0){y=40+Math.random()*6;x=cx+(Math.random()-.5)*90;z=cz+(Math.random()-.5)*90;}
  if(x>cx+45)x-=90;if(x<cx-45)x+=90;if(z>cz+45)z-=90;if(z<cz-45)z+=90;wPos[i*3]=x;wPos[i*3+1]=y;wPos[i*3+2]=z;}
 wGeo.attributes.position.needsUpdate=true;}
const SEASC=['#f4ffe8','#fffbe0','#ffe9cc','#d8e8ff'];
W3.update=function(dt){updLand();updWeather(dt);
 {const st=(W3._st||[]).slice();for(let i=0;i<S.u.length;i++)if(!S.u[i].stored&&S.u[i].slot>=0)st[S.u[i].slot]=2;W3.setSlotStates(st);W3.buildU.value=(typeof UI!=='undefined'&&(UI.bm||UI.pmode))?1:0;W3.windU.value=tAll;if(W3.snowU)W3.snowU.value=season()===3?.75:0;}
 if(W3.ground&&W3._sc!==season()+'|'+S.theme){W3._sc=season()+'|'+S.theme;const c=new THREE.Color(SEASC[season()]).multiply(new THREE.Color(THEMES[S.theme||0][1]).lerp(new THREE.Color(1,1,1),.6));if(season()===3)c.multiplyScalar(1.55);W3.ground.material.color.copy(c);if(W3.ter){const tc=new THREE.Color(SEASC[season()]).multiply(new THREE.Color(THEMES[S.theme||0][1]).lerp(new THREE.Color(1,1,1),.8));if(season()===3){tc.multiplyScalar(1.12);tc.b*=1.25;}W3.ter.material.color.copy(tc);}}if(W3._th!==S.theme){W3._th=S.theme;W3.setTheme(S.theme);}
 tAll+=dt;frameN++;if(frameN%6===0)dayNight();
 const lq=lineQ(),q=lq.q;const sp=q>0?clampf(.35+Math.log10(1+q)*.55,.35,3):.2;
 const V=W3.vis;V.q=q;V.sp=sp;V.bott=lq.who;
 if(S.u!==lastU){clearUnits();lastU=S.u;nextSig='';if(nextPlot){scene.remove(nextPlot.grp);disposeGroup(nextPlot.grp);nextPlot=null;}}
 for(let i=0;i<S.u.length;i++){ensure(i);ensureBeacon(i);if(sObj[i].sig!==sigOf(i)||!sObj[i].grp)buildStation(i);}
 syncNextPlot();syncFoots();
 if(W3.netDirty){rebuildNet();W3.netDirty=false;W3.decorDirty=true;}
 if(W3.decorDirty){W3.decorDirty=false;W3.rebuildDecor();}
 if(W3.framePending){W3.framePending=false;if(!W3.userMoved&&(!window.UI||UI.sheet==='closed'))W3.autoFrame();}
 // Typkapazitäten einmal pro Frame
 for(let t=0;t<TYPES.length;t++)tcap[t]=typeCap(t);
 V.util.length=S.u.length;
 for(let i=0;i<S.u.length;i++){const u=S.u[i];if(!built(i)){V.util[i]=0;continue;}const c=tcap[u.t];V.util[i]=u.br?0:q>0?clampf(q/Math.max(c,1e-9),.18,1):0;}
 // Animationen je Einheit
 for(let i=0;i<S.u.length;i++){const o=sObj[i],ctx=o.ctx,u=S.u[i];if(!ctx)continue;if(u.stored){if(beacons[i])beacons[i].visible=false;continue;}const ut=V.util[i];const act=ut*sp;const p=posOf(i);
  if(nextPlot){nextPlot.ctx.anim.forEach(a=>{if(a.k==='rot')a.obj.rotation[a.axis]+=a.spd*dt;});}
  for(const a of ctx.anim){
   const k=a.k;
   if(k==='rot'){a.obj.rotation[a.axis]+=a.spd*(a.always?1:act)*dt;}
   else if(k==='slideX'){a.ph+=a.spd*act*dt;a.obj.position.x=a.base.x+(a.ph%1)*a.len;}
   else if(k==='press'){a.ph+=dt*act*1.8;a.obj.position.y=a.base0+a.amp*(.5+.5*Math.sin(a.ph));}
   else if(k==='sawrail'){a.ph+=dt*act*.9;const s=.5+.5*Math.sin(a.ph);a.obj.position.set(lerp(-.6,.6,s),lerp(4.6,1.9,s),lerp(-2.2,2.0,s));a.obj.rotation.z+=dt*22*act;}
   else if(k==='scan'){a.ph+=dt*act*1.6;a.obj.position.x=a.base.x+Math.sin(a.ph)*a.amp;}
   else if(k==='lift'){a.ph+=dt*act*.9;a.obj.position.y=a.base.y+(.5+.5*Math.sin(a.ph))*a.amp;}
   else if(k==='robarm'){a.ph+=dt*act*1.1;a.obj.rotation.y=Math.sin(a.ph)*1.35;a.a2.rotation.x=.25+Math.sin(a.ph*2)*.35;}
   else if(k==='silo'){const f=clampf(siloFrac('chips'),.02,1);a.obj.scale.y=Math.max(.05,f*(a.hs-3));}
   else if(k==='silofuel'){a.obj.scale.y=Math.max(.05,clampf(siloFrac('fuel'),.02,1)*a.hmax);}
   else if(k==='flicker'){a.obj.visible=act>.05;a.obj.scale.set(1,.75+.35*Math.random(),1);}
   else if(k==='pile'){
    let tgt;if(a.i===0){tgt=clampf(.25+.75*siloFrac('chips'),.1,1);}
    else if(a.i===1)tgt=clampf(logActive('fuel')?siloFrac('fuel'):.5,.08,1);else tgt=clampf(.35+.5*(1-ut),.2,1);
    o.fill+=(tgt-o.fill)*Math.min(1,dt*.8);const f=.3+.7*o.fill;if(a.vertical){a.obj.scale.set(1,f*1.1,1);}else a.obj.scale.setScalar(f);}
  }
  for(const e of ctx.emit){if(act<.04)continue;const ps=e.kind==='smoke'?smoke:steam;e.acc=(e.acc||0)+e.rate*act*dt*(Q>=2?1:.5);while(e.acc>=1){e.acc-=1;emit(ps,p[0]+e.x,e.y,p[1]+e.z,e.kind);}}
  if(u.br&&Math.random()<dt*6)emit(smoke,p[0]+ctx.beacon[0],ctx.beacon[1]-2,p[1]+ctx.beacon[2],'smoke');
  const bc=beacons[i];
  if(built(i)&&(u.br||(lq.who===u.t&&chainTypes().length>2))){bc.visible=true;bc.position.set(p[0]+ctx.beacon[0],ctx.beacon[1]+Math.sin(tAll*4)*.4,p[1]+ctx.beacon[2]);bc.rotation.y+=dt*2.5;bc.material.color.set(u.br?'#ff3b30':'#ff9a1a');bc.scale.setScalar(1+.2*Math.sin(tAll*8));}else bc.visible=false;
 }
 for(const m of markers)if(m.visible)m.material.opacity=.35+.25*Math.sin(tAll*5);
 stepParticles(steam,dt,'steam');stepParticles(smoke,dt,'smoke');
 beltTexF.offset.x-=dt*sp*.9;
 // Reisende (Bänder & Rohre)
 if(crates){let idx=0;for(const b of travB){const act=(tcap[b.ta]>0?V.util[firstBuilt(b.ta)]||0:0);b.ph=(b.ph+dt*sp*(.12+.5*act)/Math.max(1,b.pl.L)*2)%1;for(let k=0;k<b.n&&idx<160;k++){const u=(b.ph+k/b.n)%1;const pt=atPoly(b.pl,u);crateMat.makeTranslation(pt[0],1.2,pt[1]);crates.setMatrixAt(idx++,crateMat);}}crates.count=idx;crates.instanceMatrix.needsUpdate=true;}
 if(dots){let idx=0;for(const b of travP){const act=(V.util[firstBuilt(b.ta)]||0)*.5+(V.util[firstBuilt(b.tb)]||0)*.5;b.ph=(b.ph+dt*sp*(.1+.7*act)/Math.max(1,b.pl.L)*3)%1;for(let k=0;k<b.n&&idx<90;k++){const u=(b.ph+k/b.n)%1;const pt=atPoly(b.pl,u);crateMat.makeTranslation(pt[0],b.y,pt[1]);dots.setMatrixAt(idx++,crateMat);}}dots.count=idx;dots.instanceMatrix.needsUpdate=true;}
 updateVehicles(dt,sp,q);
 workerInst.forEach(im=>{im.visible=CS.zoom>0.95;});updateWorkers(dt);
 const tl=S.u.reduce((a,u)=>a+u.lv,0);W3.setLamps(Math.min(W3.lampSpots.length,3+Math.floor(tl/22)));
 const li=firstBuilt(TI.lager);if(li>=0&&palletInst&&sObj[li]){const fl=sObj[li];const capF=fgCap();const tgt=capF>0?clampf(fgStock()/capF,0,1):0;fl.fill+=(tgt-fl.fill)*Math.min(1,dt*.6);if(frameN%10===0)placePallets(fl.fill);}
 if(W3.syncLab)W3.syncLab();
 applyCamSmooth(dt);
};
function applyCamSmooth(dt){if(typeof UI!=='undefined'&&UI.title){if(!W3._tt){W3._tt={az:CS.gaz,z:CS.gzoom,x:CS.gtx,zz:CS.gtz};}CS.gaz+=dt*.045;CS.gzoom=1.05;CS.gtx=14;CS.gtz=-6;CS.sfrac=.28;}else if(W3._tt){CS.gaz=W3._tt.az;CS.gzoom=W3._tt.z;CS.gtx=W3._tt.x;CS.gtz=W3._tt.zz;CS.sfrac=0;W3._tt=null;}const k=1-Math.exp(-dt*8);CS.tx+=(CS.gtx-CS.tx)*k;CS.tz+=(CS.gtz-CS.tz)*k;CS.zoom+=(CS.gzoom-CS.zoom)*k;CS.shift=-(CS.sfrac||0)*2*CS.hh/CS.zoom;
 let da=CS.gaz-CS.az;CS.az+=da*k;applyCam();}
const LOT={chips:{z:-35,x0:50.8},fuel:{z:-19,x0:50.8}};
function truckTarget(k,d,i,stopZ){const L=LANE[k];
 if(d.st==='unload')return [L.x,stopZ,'dock'];
 if(d.st==='queue'){if(d.lot)return [LOT[k].x0+3*d.qi,LOT[k].z,'park'];return [L.x,stopZ-9*(d.qi-S.fleet[k].park+1)-2,'road'];}
 return d.t>awayT(k)*.5?[L.x,100,'leave']:[L.x,stopZ-22,'arrive'];}
W3.trucks={};
function updateTrucks(dt,sp){
 const T=vehicles.trucks;let slot=0;
 for(const k of KINDS){const f=S.fleet[k],host=firstBuilt(TI[HOST[k]]);W3.trucks[k]=[];
  for(let j=0;j<6;j++){const tk=T[slot++];if(!tk)continue;const d=host>=0&&logActive(k)?f.d[j]:null;
   if(!d){tk.on=false;tk.g.visible=false;tk.seen=false;continue;}
   const stopZ=posOf(host)[1];const [tx,tz,mode]=truckTarget(k,d,j,stopZ);
   if(!tk.on){tk.on=true;tk.x=LANE[k].x;tk.z=mode==='leave'?95:-92;tk.g.visible=true;tk.rot=0;}
   if(mode==='arrive'&&tk.z>60){tk.z=-92;tk.x=LANE[k].x;}      // neue Anfahrt
   if(mode==='leave'&&d.t>awayT(k)*.9&&tk.z<95&&tk.z>80)tk.z=95;
   const dx=tx-tk.x,dz=tz-tk.z,dist=Math.hypot(dx,dz);const spd=(mode==='arrive'||mode==='leave'?16:9)*(.6+.4*sp);
   if(dist>.05){const st=Math.min(dist,spd*dt);tk.x+=dx/dist*st;tk.z+=dz/dist*st;const want=mode==='dock'||mode==='road'?0:Math.atan2(dx,dz);let da=want-tk.rot;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;tk.rot+=da*Math.min(1,dt*5);}
   else{let da=0-tk.rot;tk.rot+=da*Math.min(1,dt*5);}
   const vis=!(mode==='leave'&&tk.z>88)&&!(mode==='arrive'&&tk.z<-88);tk.g.visible=vis;
   const s=1+.025*Math.min(f.vol,12);tk.g.scale.set(s,s,s);
   tk.g.position.set(tk.x,0,tk.z);tk.g.rotation.y=tk.rot;
   const tip=d.st==='unload'?Math.sin(Math.min(1,d.p)*Math.PI)**.5:0;if(tk.pro){tk.tr.rotation.x=0;tk.tr.rotation.z=.012*tip*Math.sin(tAll*38);tk.tr.position.y=.95+.025*tip*Math.abs(Math.sin(tAll*23));}else tk.tr.rotation.x=-.55*tip;
   W3.trucks[k][j]={d,x:tk.x,z:tk.z,vis,unl:d.st==='unload'};}
 }
}
function movePick(tk,tx,tz,dt,spd){
 const dx=tx-tk.x,dz=tz-tk.z,dist=Math.hypot(dx,dz);
 if(dist>.12){const st=Math.min(dist,spd*dt);tk.x+=dx/dist*st;tk.z+=dz/dist*st;const want=Math.atan2(dx,dz);let da=want-(tk.rot||0);while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;tk.rot=(tk.rot||0)+da*Math.min(1,dt*5);}
 else{let da=0-(tk.rot||0);while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;tk.rot=(tk.rot||0)+da*Math.min(1,dt*4);}
 tk.g.visible=tk.z<76&&tk.z>-80;tk.g.position.set(tk.x,0,tk.z);tk.g.rotation.y=tk.rot||0;tk.g.scale.set(1,1,1);
 if(tk.tr){tk.tr.rotation.x=0;tk.tr.rotation.z=0;}}
function drivePick(tk,job,dt){
 const tr=job.tr,t0=Number.isFinite(tr.t0)?tr.t0:tr.eta-(typeof pickupDelay==='function'?pickupDelay()*1000:90000);
 const dur=Math.max(8000,tr.eta-t0),u=Math.max(0,Math.min(1,1-(tr.eta-now())/dur));
 const bayZ=-8+tk.slot*14,dockX=-34+tk.slot*10,dockZ=36.5;
 if(!tk.spawned){tk.x=51.2;tk.z=-66;tk.rot=0;tk.spawned=true;}
 tk.nm=job.name;movePick(tk,u<.42?51.2:dockX,u<.42?bayZ:dockZ,dt,u<.42?18:13);}
function updatePickups(dt){
 const jobs=[];if(S&&S.orders)S.orders.forEach(o=>{if(o&&o.truck)jobs.push({id:'o'+(o.bn!=null?o.bn:o.cust||jobs.length),tr:o.truck,name:o.cust||'Kunde'});});
 if(S&&S.fgTruck)jobs.push({id:'fg'+(S.fgTruck.bn||0),tr:S.fgTruck,name:'Lagerware'});
 const slots=vehicles.pickups||[];if(!jobs.length){let busy=false;for(let i=0;i<slots.length;i++)if(slots[i].mode&&slots[i].mode!=='idle'){busy=true;break;}if(!busy){if(W3.pickVis.length)W3.pickVis=[];return;}}
 const taken={};
 slots.forEach(tk=>{
  if(tk.mode==='job'){const j=jobs.find(j=>j.id===tk.jid);if(!j){tk.mode='leave';tk.lt=0;}else{taken[j.id]=1;drivePick(tk,j,dt);}}
  if(tk.mode==='leave'){tk.lt=(tk.lt||0)+dt;movePick(tk,51.2,78,dt,16);if(tk.z>70||tk.lt>14){tk.mode='idle';tk.g.visible=false;tk.spawned=false;}}});
 jobs.slice(0,4).forEach(j=>{if(taken[j.id])return;const tk=slots.find(t=>!t.mode||t.mode==='idle');if(!tk)return;tk.mode='job';tk.jid=j.id;tk.spawned=false;drivePick(tk,j,dt);});
 W3.pickVis=slots.filter(tk=>tk.g.visible&&(tk.mode==='job'||tk.mode==='leave')).map(tk=>({x:tk.x,z:tk.z,vis:true,name:tk.nm||'Abholung'}));}
function updateVehicles(dt,sp,q){
 const T=vehicles.trucks;const ai=firstBuilt(TI.annahme),bi=firstBuilt(TI.brennstoff);
 updateTrucks(dt,sp);updatePickups(dt);
 // Radlader zwischen Haufen und Aufgabetrichter (Gasse südlich der Annahme)
 const nl0=ai>=0?1+(tierOf(S.u[ai].lv)>=1?1:0)+(tierOf(S.u[ai].lv)>=3?1:0):0;const nl=vehicles.loaders[0]&&vehicles.loaders[0].pro?Math.min(1,nl0):nl0;   // Profi-Radlader ist groß: nur einer in der Gasse
 vehicles.loaders.forEach((L,k)=>{const on=k<nl&&q>0&&ai>=0;L.g.visible=on;if(!on)return;L.ph=(L.ph+dt*.12*(.4+sp*.6))%1;const pa=posOf(ai);
  const u=L.ph,tri=u<.5?u*2:2-u*2;const e=tri*tri*(3-2*tri);const x=lerp(pa[0]-3.7,pa[0]+.6,e),z=pa[1]+6.6+k*.9;
  L.g.position.set(x,0,z);L.g.rotation.y=Math.PI/2;L.arm.rotation.x=(u<.5?-.1:.7)*(0.6+.4*Math.sin(u*Math.PI*2));});
 // Gabelstapler zwischen Verpackung und Lager
 const li=firstBuilt(TI.lager);const nf=li>=0?1+(tierOf(S.u[li].lv)>=1?1:0)+(tierOf(S.u[li].lv)>=3?1:0):0;
 vehicles.forks.forEach((F,k)=>{const on=k<nf&&q>0&&li>=0;F.g.visible=on;if(!on)return;F.ph=(F.ph+dt*.1*(.4+sp*.6))%1;const pl=posOf(li);
  const u=F.ph,tri=u<.5?u*2:2-u*2;const e=tri*tri*(3-2*tri);const x=lerp(pl[0]-3.4,pl[0]+3.4,e),z=pl[1]-6.4+k*.8;
  F.g.position.set(x,0,z);F.g.rotation.y=u<.5?Math.PI/2:-Math.PI/2;F.pal.visible=u<.5;});
}
const _wl=[[],[],[]],_Y=new THREE.Vector3(0,1,0),_wm=new THREE.Matrix4(),_wq=new THREE.Quaternion(),_wp=new THREE.Vector3(),_ws=new THREE.Vector3(1.3,1.3,1.3);
let wkSig='',wkData=null;
function updateWorkers(dt){
 if(W3.npcUpdate){W3.npcUpdate(dt);return;}
 const sig=S.u.map(u=>u.wk+':'+u.slot).join(',');
 if(sig!==wkSig){wkSig=sig;wkData=[[],[],[]];S.u.forEach((u,i)=>{if(u.stored)return;const p=posOf(i);for(let k=0;k<u.wk;k++)wkData[(i+k)%3].push(p[0]+(k-2)*1.5,p[1]+5.3+((k+i)%2)*.6,i,k);});}
 workerInst.forEach((im,ci)=>{const L=wkData[ci];const cnt=Math.min(L.length/4,16)|0;im.count=cnt;
  for(let j=0;j<cnt;j++){const o=j*4;const bob=Math.sin(tAll*3+L[o+2]*1.3+L[o+3])*.06;_wp.set(L[o],Math.abs(bob),L[o+1]);_wq.setFromAxisAngle(_Y,Math.sin(tAll*.7+L[o+2]+L[o+3])*.6);_wm.compose(_wp,_wq,_ws);im.setMatrixAt(j,_wm);const ph=tAll*(W3.vis.q>0?2.2:.8)+L[o+2]*1.7+L[o+3];setArm(armInst[ci],j,_wp,_wq,W3.vis.q>0?-.9+Math.sin(ph*2.4)*.6:Math.sin(ph)*.12-.15);}
  im.instanceMatrix.needsUpdate=true;armInst[ci].count=cnt;armInst[ci].instanceMatrix.needsUpdate=true;});
 // Mechaniker an defekten Anlagen (sichtbare Reparatur)
 if(mechInst){let n=0;for(let i=0;i<S.u.length&&n<8;i++){const u=S.u[i];if(!u.br||u.stored||!u.rw||u.waitPart)continue;const p=posOf(i);
   _wp.set(p[0]+2.2,Math.abs(Math.sin(tAll*9+i))*.05,p[1]+5.6);_wq.setFromAxisAngle(_Y,.5+Math.sin(tAll*4)*.15);_wm.compose(_wp,_wq,_ws);mechInst.setMatrixAt(n,_wm);setArm(mechArms,n,_wp,_wq,-1.0+Math.sin(tAll*11+i)*.7);n++;
   if(((tAll*8)|0)%3===0)emit(steam,p[0]+1.6,1.3,p[1]+5.4,'steam');if(((tAll*.6+i)|0)!==((tAll*.6+i-dt*.6)|0))FX.pop(i,'Reparatur '+nf0(Math.min(1,u.rp||0)*100)+' %','#ffe45c');}
  W3.mechN=n;mechInst.count=n;mechInst.visible=CS.zoom>0.95;mechInst.instanceMatrix.needsUpdate=true;mechArms.count=n;mechArms.visible=mechInst.visible;mechArms.instanceMatrix.needsUpdate=true;}
}

/* ---------- Rendern + adaptive Qualität ---------- */
W3.render=function(rawDt){
 if(W3.shadowOn&&(W3.shadowDirty||frameN%W3.shadowEvery===0)){renderer.shadowMap.needsUpdate=true;W3.shadowDirty=false;}
 renderer.render(scene,cam);
 // adaptive Qualität: 1,5-s-Fenster, mittlere Frame-Zeit in ms
 fpsAcc+=rawDt;fpsN++;
 if(fpsAcc>1500){const avg=fpsAcc/fpsN;fpsAcc=0;fpsN=0;
  if(W3.lockQ)return;
  if(avg>22&&Q>0){lowT++;highT=0;if(lowT>=1){W3.setQuality(Q-1);lowT=0;}}
  else if(avg<15.5&&Q<3){highT++;lowT=0;if(highT>=6){W3.setQuality(Q+1);highT=0;}}
  else{lowT=0;highT=0;}}
};
})();
