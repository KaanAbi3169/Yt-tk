/* Teil 3: Szene aufbauen, Förderbänder, Fahrzeuge, Arbeiter, Partikel, Kamera, Qualität, Vorschaubilder */
(function(){
const {renderer,scene,cam,sun,MB,COL}=W3;
const POS=W3.POS,N=ST.length;
const tierOf=L=>L<10?0:L<50?1:L<200?2:3;
const V3=THREE.Vector3;
const sObj=[];W3.sObj=sObj;
const clampf=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function disposeGroup(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.map&&o.material!==W3.MAT){o.material.map.dispose();o.material.dispose();}});}
/* ---------- Förderband-Texturen ---------- */
function beltTexture(rev){const c=document.createElement('canvas');c.width=64;c.height=32;const g=c.getContext('2d');g.fillStyle='#3a4150';g.fillRect(0,0,64,32);g.fillStyle='#4d566a';for(let i=0;i<4;i++){g.beginPath();g.moveTo(i*16,0);g.lineTo(i*16+8,16);g.lineTo(i*16,32);g.lineTo(i*16+4,32);g.lineTo(i*16+12,16);g.lineTo(i*16+4,0);g.fill();}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
const beltTexF=beltTexture(),beltMatF=new THREE.MeshLambertMaterial({map:beltTexF});
/* ---------- Stationen ---------- */
for(let i=0;i<N;i++)sObj.push({i,grp:null,ctx:null,sig:'',hit:null,fill:0.5,util:0,ph:0});
const hitGeo=new THREE.BoxGeometry(1,1,1),hitMat=new THREE.MeshBasicMaterial({visible:false});
W3.hits=[];
function sigOf(i){return (built(i)?'b'+tierOf(S.lv[i])+(modernizing(i)?'m':''):'p'+((nextBuild()===i&&!anyBuilding())||constructing(i)?'n':'x'));}
function buildStation(i){
 const o=sObj[i];if(o.grp){scene.remove(o.grp);disposeGroup(o.grp);}
 const isB=built(i),nx=(nextBuild()===i&&!anyBuilding())||constructing(i),t=isB?tierOf(S.lv[i]):0;
 const ctx=isB?W3.MODELS[ST[i].id](t):W3.MODELS.plot(nx);
 ctx.grp.position.set(POS[i][0],0,POS[i][1]);scene.add(ctx.grp);o.grp=ctx.grp;o.ctx=ctx;o.sig=sigOf(i);o.tier=t;
 ctx.anim.forEach(a=>{a.ph=Math.random()*6;});
 if(!o.hit){o.hit=new THREE.Mesh(hitGeo,hitMat);o.hit.userData.st=i;scene.add(o.hit);W3.hits.push(o.hit);}
 const h=Math.max(6,Math.min(ctx.top,24));o.hit.scale.set(9,h,9);o.hit.position.set(POS[i][0],h/2,POS[i][1]);o.hit.updateMatrixWorld();
 // Palettenlager: Instancing
 if(ctx.palletSpots){buildPallets(i,ctx);}
 W3.beltsDirty=true;W3.framePending=true;
}
W3.stationTop=i=>(sObj[i].ctx?sObj[i].ctx.top:8);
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
 if(!palletInst)return;const i=IDX.lager,n=palletInst.count,vis=Math.round(fill*n),m=new THREE.Matrix4(),pos=POS[i];
 const spots=sObj[i].ctx.palletSpots;
 for(let k=0;k<n;k++){const s=spots[k];m.makeTranslation(pos[0]+s[0],0,pos[1]+s[1]);if(k>=vis)m.makeScale(0,0,0);palletInst.setMatrixAt(k,m);}
 palletInst.instanceMatrix.needsUpdate=true;}
/* ---------- Förderbänder & Rohrleitungen ---------- */
const BEL=[[0,2,[[-23,-18],[-13,-18]]],[2,3,[[-5,-18],[5,-18]]],[3,4,[[13,-18],[23,-18]]],[4,6,[[27,-14],[27,-4]]],[6,7,[[23,0],[13,0]]],[7,8,[[5,0],[-5,0]]]];
let beltGrp=null,crates=null;const beltList=[];
function rebuildBelts(){
 if(beltGrp){scene.remove(beltGrp);disposeGroup(beltGrp);}
 beltGrp=new THREE.Group();beltList.length=0;const mb=new MB();
 BEL.forEach(([a,b,pts],bi)=>{
  if(!built(a)||!built(b))return;
  const tier=Math.min(tierOf(S.lv[a]),tierOf(S.lv[b])),lanes=tier>=2?2:1;
  const [x0,z0]=pts[0],[x1,z1]=pts[1];const dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,px=-uz,pz=ux;
  for(let ln=0;ln<lanes;ln++){
   const off=lanes===1?0:(ln?.75:-.75);const cx=(x0+x1)/2+px*off,cz=(z0+z1)/2+pz*off;
   // Unterbau + Seitenschienen + Stützen
   const ry=Math.atan2(dx,dz);
   mb.B(cx,1.0,cz,Math.abs(ux)>.5?L:.95,.22,Math.abs(ux)>.5?.95:L,'#59606d');
   const rl=(s)=>{const ox=px*.5*s,oz=pz*.5*s;mb.B(cx+ox,1.2,cz+oz,Math.abs(ux)>.5?L:.1,.35,Math.abs(ux)>.5?.1:L,'#ffc61a');};
   rl(1);rl(-1);
   for(let s=-L/2+1;s<=L/2;s+=3){const sx=cx+ux*s,sz=cz+uz*s;mb.B(sx,0,sz,.25,1.0,.25,'#6c7a8f');}
   // Förderfläche (bewegt)
   const geo=new THREE.PlaneGeometry(Math.abs(ux)>.5?L:.8,Math.abs(ux)>.5?.8:L);geo.rotateX(-Math.PI/2);
   const uv=geo.attributes.uv;const rep=L/1.0;for(let k=0;k<uv.count;k++){if(Math.abs(ux)>.5)uv.setX(k,uv.getX(k)*rep);else uv.setY(k,uv.getY(k)*rep);}
   const m=new THREE.Mesh(geo,beltMatF);m.position.set(cx,1.13,cz);m.receiveShadow=true;beltGrp.add(m);
   beltList.push({a,b,x0:x0+px*off,z0:z0+pz*off,x1:x1+px*off,z1:z1+pz*off,L,dir:Math.abs(ux)>.5?(ux>0?1:-1):(uz>0?2:-2)});
  }
  if(tier>=3){for(let s=-L/2+2;s<=L/2;s+=4){const sx=(x0+x1)/2+ux*s,sz=(z0+z1)/2+uz*s;mb.C(sx,0,sz,.08,3.6,'#59606d',5);mb.B(sx,3.5,sz,.5,.15,.5,'#e8f4ff',0,true);}}
 });
 // Rohrbrücke (Dampf/Kondensat) wenn Energie gebaut
 if(built(IDX.energie)&&built(IDX.refiner)){
  for(let x=-27;x<=27;x+=6)mb.B(x,0,-5.3,.3,5.0,.3,'#7a8696');
  mb.B(0,4.9,-5.3,54,.2,.6,'#6c7a8f');
  mb.Ch(-27,5.4,-5.3,.28,54,'x',COL.pipeO,8);mb.Ch(-27,5.4,-4.9,.2,54,'x',COL.pipeB,8);
  mb.P_(-27,5.4,-5.3,-27,3.5,-2,.28,COL.pipeO,8);mb.P_(-9,5.4,-5.3,-9,6,-13.6,.26,COL.pipeO,8);
  if(built(IDX.presse))mb.P_(27,5.4,-5.3,27,6.5,-3.4,.26,COL.pipeO,8);
 }
 if(built(IDX.presse)&&built(IDX.wasser)){
  mb.P_(25,2.6,3.5,25,5.6,3.5,.24,COL.pipeB,8);mb.P_(25,5.6,3.5,25,5.6,18,.24,COL.pipeB,8);mb.P_(25,5.6,18,13.6,5.6,18,.24,COL.pipeB,8);mb.P_(13.6,5.6,18,13.6,2.2,18,.24,COL.pipeB,8);
  for(const z of [8,14])mb.B(25,0,z,.3,5.6,.3,'#7a8696');
 }
 beltGrp.add(mb.mesh());scene.add(beltGrp);
 // Kisten-Instancing
 if(crates){scene.remove(crates);crates.dispose();}
 const geo=new THREE.BoxGeometry(.75,.55,.75);geo.translate(0,.28,0);
 crates=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:'#ffffff'}),120);crates.castShadow=false;crates.frustumCulled=false;scene.add(crates);
 const col=new THREE.Color();const stageCols=['#d9a85a','#cfd8e6','#f0d070','#7fcf90','#c8a3e6','#f29a6b','#9aa7f0'];
 beltList.forEach(b=>{b.cols=[];for(let k=0;k<Math.max(2,Math.round(b.L/2.4));k++)b.cols.push(stageCols[Math.min(6,PRODCHAIN.indexOf(ST[b.a].id))]);});
 let idx=0;beltList.forEach(b=>b.cols.forEach(c=>{col.set(c);crates.setColorAt(idx++,col);}));
 for(;idx<120;idx++){col.set('#d9a85a');crates.setColorAt(idx,col);}
 crates.instanceColor.needsUpdate=true;crates.count=0;
}
/* ---------- Fahrzeuge ---------- */
const blobMat=new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.28,depthWrite:false});
function blob(w,l,z){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l),blobMat);m.rotation.x=-Math.PI/2;m.position.set(0,.06,z);return m;}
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
for(let k=0;k<3;k++){const g=makeLoader();g.visible=false;scene.add(g);vehicles.loaders.push({g,ph:k*.33,arm:g.userData.arm});}
for(let k=0;k<3;k++){const g=makeFork();g.visible=false;scene.add(g);vehicles.forks.push({g,ph:k*.37,pal:g.userData.pal});}
const LANE={chips:{z:-10.2,stopX:-27},prod:{z:7.6,stopX:-9},fuel:{z:7.6,stopX:-27}};
const spawnT={chips:2,prod:5,fuel:8};
/* ---------- Arbeiter (Instancing) ---------- */
const workerInst=[];
function buildWorkers(){
 const vest=['#ff8a2b','#2f9be0','#3fb85a'];
 const geoOf=v=>{const mb=new MB();mb.B(-.16,0,0,.15,.58,.16,'#2b3550');mb.B(.16,0,0,.15,.58,.16,'#2b3550');mb.B(-.16,0,.04,.17,.14,.24,'#3a2a20');mb.B(.16,0,.04,.17,.14,.24,'#3a2a20');mb.B(0,.58,0,.5,.62,.3,v);mb.B(0,.92,.155,.5,.07,.03,'#f2f2f2');mb.B(0,.74,.155,.5,.06,.03,'#f2f2f2');mb.B(-.34,.62,0,.12,.52,.16,v);mb.B(.34,.62,0,.12,.52,.16,v);mb.B(-.34,.55,0,.1,.12,.14,'#e0b890');mb.B(.34,.55,0,.1,.12,.14,'#e0b890');mb.C(0,1.2,0,.17,.3,'#e8c29a',8);mb.C(0,1.42,0,.22,.15,'#ffd400',9);mb.B(0,1.45,.2,.2,.04,.12,'#e6bd00');const m=mb.mesh();return m.children[0].geometry;};
 vest.forEach(v=>{const im=new THREE.InstancedMesh(geoOf(v),W3.MAT,16);im.castShadow=false;im.frustumCulled=false;im.count=0;scene.add(im);workerInst.push(im);});
}
/* ---------- Partikel ---------- */
const puffTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const gr=g.createRadialGradient(32,32,2,32,32,31);gr.addColorStop(0,'rgba(255,255,255,.95)');gr.addColorStop(.55,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
function mkParticles(color,op,max){const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color,map:puffTex,transparent:true,opacity:op,depthWrite:false}),max);im.count=0;im.frustumCulled=false;im.renderOrder=5;scene.add(im);return {im,p:[],max};}
let steam,smoke;
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_pp=new THREE.Vector3();
function emit(ps,x,y,z,kind){if(ps.p.length>=ps.max)return;ps.p.push({x:x+(Math.random()-.5)*.5,y,z:z+(Math.random()-.5)*.5,vx:(Math.random()-.4)*.5+(kind==='smoke'?.8:.2),vy:(kind==='smoke'?1.9:2.3)+Math.random()*.6,vz:(Math.random()-.5)*.4,life:0,max:(kind==='smoke'?5:3.4)+Math.random()*1.6});}
function stepParticles(ps,dt,kind){
 const a=ps.p;for(let i=a.length-1;i>=0;i--){const p=a[i];p.life+=dt;if(p.life>p.max){a.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;}
 let n=0;for(const p of a){const u=p.life/p.max;const s=(kind==='smoke'?0.7:0.5)+u*(kind==='smoke'?2.2:1.8);const f=u<.15?u/.15:1-(u-.15)/.85*.7;_pp.set(p.x,p.y,p.z);_s.set(s*f*1.9,s*f*1.9,1);_m.compose(_pp,cam.quaternion,_s);ps.im.setMatrixAt(n++,_m);}
 ps.im.count=n;ps.im.instanceMatrix.needsUpdate=true;}
/* ---------- Beacons (Engpass / Störung) ---------- */
const beacons=[];
function mkBeacons(){for(let i=0;i<N;i++){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.9,0),new THREE.MeshBasicMaterial({color:'#ff3b30'}));m.visible=false;scene.add(m);beacons.push(m);}}
/* ---------- Initialisierung ---------- */
W3.init=function(){sun.target.position.set(0,0,-2);sun.position.set(-40,70,33);sun.target.updateMatrixWorld();
 W3.buildStatic();buildWorkers();steam=mkParticles('#ffffff',.7,70);smoke=mkParticles('#5d636e',.65,32);mkBeacons();
 for(let i=0;i<N;i++)buildStation(i);
 rebuildBelts();W3.resize();W3.setQuality(3);W3.autoFrame();CS.tx=CS.gtx;CS.tz=CS.gtz;CS.zoom=CS.gzoom;applyCam();
};
/* ---------- Kamera ---------- */
const CS={tx:0,tz:-2,zoom:1.15,az:Math.PI/4,el:0.62,gtx:0,gtz:-2,gzoom:1.15,gaz:Math.PI/4,shift:0,gshift:0,hw:50,hh:100};W3.CS=CS;
function applyCam(){
 const d=160;cam.position.set(CS.tx+Math.sin(CS.az)*Math.cos(CS.el)*d,Math.sin(CS.el)*d,CS.tz+Math.cos(CS.az)*Math.cos(CS.el)*d);cam.lookAt(CS.tx,0,CS.tz);
 cam.zoom=CS.zoom;cam.left=-CS.hw;cam.right=CS.hw;cam.top=CS.hh+CS.shift;cam.bottom=-CS.hh+CS.shift;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 // Sonne folgt Kamera-Ziel, damit der Schattenbereich scharf bleibt
 }
W3.resize=function(){const W=window.innerWidth,H=window.innerHeight;renderer.setSize(W,H,false);CS.hw=50;CS.hh=50*H/W;W3.W=W;W3.H=H;applyCam();};
W3.focus=function(i,z){CS.gtx=POS[i][0];CS.gtz=POS[i][1];CS.gzoom=z||2.1;};
W3.setShift=function(frac){CS.sfrac=frac*.5;};
W3.pan=function(dx,dy){W3.userMoved=true;const upp=2*CS.hw/CS.zoom/W3.W;const rx=Math.cos(CS.az),rz=-Math.sin(CS.az),fx=-Math.sin(CS.az),fz=-Math.cos(CS.az);
 CS.gtx-=rx*dx*upp;CS.gtz-=rz*dx*upp;CS.gtx+=fx*dy*upp/Math.sin(CS.el);CS.gtz+=fz*dy*upp/Math.sin(CS.el);CS.gtx=clampf(CS.gtx,-48,56);CS.gtz=clampf(CS.gtz,-40,36);CS.tx=CS.gtx;CS.tz=CS.gtz;};
W3.zoomBy=function(f){CS.gzoom=clampf(CS.gzoom*f,0.55,4.5);CS.zoom=CS.gzoom;};
W3.rotateBy=function(a){CS.gaz+=a;};
W3.autoFrame=function(){let xs=[],zs=[];for(let i=0;i<N;i++){if(built(i)||nextBuild()===i||constructing(i)){xs.push(POS[i][0]);zs.push(POS[i][1]);}}
 const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);const cx=(x0+x1)/2,cz=(z0+z1)/2;
 // Ausdehnung in Bildschirmrichtung (45°-Drehung) abschätzen
 const ext=Math.max((x1-x0+z1-z0)*.5*.72,6)+9;CS.gtx=cx;CS.gtz=cz;CS.gzoom=clampf(34/ext,1.32,2.2);};
W3.reset=function(){W3.userMoved=false;W3.autoFrame();CS.gaz=Math.PI/4;};
const _sv=new V3();W3.screen=function(x,y,z){const v=_sv.set(x,y,z).project(cam);return {x:(v.x*.5+.5)*W3.W,y:(-v.y*.5+.5)*W3.H,vis:v.z<1};};
W3.pick=function(cx,cy){const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(cx/W3.W*2-1,-(cy/W3.H)*2+1),cam);const h=r.intersectObjects(W3.hits,false);return h.length?h[0].object.userData.st:-1;};
/* ---------- Qualität ---------- */
let Q=2;W3.quality=()=>Q;
const MOBILE=/iPhone|iPad|Android|Mobile/i.test(navigator.userAgent)||('ontouchstart' in window&&screen.width<900);
W3.mobile=MOBILE;
const DPRQ=[0.9,1.15,1.5,2.0,3.0],SHQ=[0,24,8,3,1];
W3.setQuality=function(q){q=Math.max(0,Math.min(4,q));Q=q;const dpr=window.devicePixelRatio||1;
 renderer.setPixelRatio(Math.min(dpr,DPRQ[q]));
 W3.shadowEvery=SHQ[q];W3.shadowOn=q>=1;sun.castShadow=q>=1;W3.shadowDirty=true;
 renderer.setSize(window.innerWidth,window.innerHeight,false);};
/* ---------- Vorschaubilder (Spielicons aus den echten 3D-Modellen) ---------- */
const thumbCache={};let thumbRT=null;
const thumbQ=[];W3.thumb=function(i,t){const key=i+'_'+t;if(thumbCache[key])return thumbCache[key];if(!thumbQ.some(x=>x[2]===key))thumbQ.push([i,t,key]);return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';};
W3.thumbStep=function(){const x=thumbQ.shift();if(!x)return false;thumbGen(x[0],x[1]);return true;};
function thumbGen(i,t){const key=i+'_'+t;if(thumbCache[key])return;
 const S2=new THREE.Scene();S2.background=null;S2.add(new THREE.HemisphereLight('#ffffff','#8fb87a',1.1));const dl=new THREE.DirectionalLight('#fff3dc',.9);dl.position.set(-30,50,30);S2.add(dl);
 const ctx=i===99?W3.MODELS.plot(true):W3.MODELS[ST[i].id](t);S2.add(ctx.grp);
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
const crateMat=new THREE.Matrix4();let tAll=0,frameN=0,fpsAcc=0,fpsN=0,lowT=0,highT=0;
W3.vis={q:0,sp:0.2,util:new Array(N).fill(0),bott:-1};
const DAYC=[new THREE.Color('#9fd6f5'),new THREE.Color('#34487a')],HS=[new THREE.Color('#d6ecff'),new THREE.Color('#5a6aa0')];
W3.setTime=t=>{tAll=t;};
function dayNight(){const ph=(tAll/300)%1;const n=clampf((Math.cos(ph*Math.PI*2)*-1+.2)/1.2,0,1)*0+clampf(.5-.5*Math.cos(ph*Math.PI*2)*1.4,0,1);
 const k=n;scene.background.copy(DAYC[0]).lerp(DAYC[1],k);scene.fog.color.copy(scene.background);W3.hemi.color.copy(HS[0]).lerp(HS[1],k);W3.hemi.intensity=.62-.1*k;sun.intensity=.9-.5*k;
 sun.color.set(k>.3?'#a9b8ff':'#fff1d6');W3.night=k;W3.glowMat.color.setScalar(1.0+0*k);}
W3.update=function(dt){
 tAll+=dt;frameN++;if(frameN%6===0)dayNight();
 const lq=lineQ(),q=lq.q;const sp=q>0?clampf(.35+Math.log10(1+q)*.55,.35,3):.2;
 const V=W3.vis;V.q=q;V.sp=sp;V.bott=lq.who;
 // Umbau prüfen
 for(let i=0;i<N;i++){if(sObj[i].sig!==sigOf(i))buildStation(i);}
 if(W3.beltsDirty){rebuildBelts();W3.beltsDirty=false;}
 if(W3.framePending){W3.framePending=false;if(!W3.userMoved&&(!window.UI||UI.sheet==='closed'))W3.autoFrame();}
 // Auslastung & Füllstände
 for(let i=0;i<N;i++){const o=sObj[i];if(!built(i)){V.util[i]=0;continue;}
  const c=cap(i);const u=S.broken[i]?0:q>0?clampf(q/c,.18,1):0;V.util[i]=u;}
 // Animationen
 for(let i=0;i<N;i++){const o=sObj[i],ctx=o.ctx;if(!ctx)continue;const u=V.util[i];const act=u*sp;
  for(const a of ctx.anim){
   const k=a.k;
   if(k==='rot'){a.obj.rotation[a.axis]+=a.spd*(a.always?1:act)*dt*(a.always?1:1);}
   else if(k==='slideX'){a.ph+=a.spd*act*dt;a.obj.position.x=a.base.x+(a.ph%1)*a.len;}
   else if(k==='press'){a.ph+=dt*act*1.8;a.obj.position.y=a.base0+a.amp*(.5+.5*Math.sin(a.ph));}
   else if(k==='sawrail'){a.ph+=dt*act*.9;const s=.5+.5*Math.sin(a.ph);a.obj.position.set(lerp(-.6,.6,s),lerp(4.6,1.9,s),lerp(-2.2,2.0,s));a.obj.rotation.z+=dt*22*act;}
   else if(k==='silo'){const f=clampf(S.lv[0]?(.25+.6*Math.min(1,cap(0)/Math.max(1e-9,cap(IDX.refiner)||cap(0)))*.8+.1*Math.sin(tAll*.5+a.i)):.5,.1,.95);a.obj.scale.y=Math.max(.05,f*(a.hs-3));}
   else if(k==='flicker'){a.obj.visible=act>.05;a.obj.scale.set(1,.75+.35*Math.random(),1);}
   else if(k==='pile'){
    let tgt;if(a.i===0){const nx=cap(IDX.refiner);tgt=nx>0?clampf(.55+.45*(cap(0)-nx)/(cap(0)+nx),.12,1):.85;}
    else if(a.i===1)tgt=clampf(.9-.6*u,.2,1);else tgt=clampf(.35+.5*(1-u),.2,1);
    o.fill+=(tgt-o.fill)*Math.min(1,dt*.8);const f=.3+.7*o.fill;if(a.vertical){a.obj.scale.set(1,f*1.1,1);}else a.obj.scale.setScalar(f);
   }
  }
  // Dampf/Rauch
  for(const e of ctx.emit){if(act<.04)continue;const ps=e.kind==='smoke'?smoke:steam;e.acc=(e.acc||0)+e.rate*act*dt*(Q>=2?1:.5);while(e.acc>=1){e.acc-=1;emit(ps,POS[i][0]+e.x,e.y,POS[i][1]+e.z,e.kind);}}
  // Störung: Funken/Rauch
  if(S.broken[i]&&Math.random()<dt*6)emit(smoke,POS[i][0]+ctx.beacon[0],ctx.beacon[1]-2,POS[i][1]+ctx.beacon[2],'smoke');
  // Beacon
  const bc=beacons[i];const isB=built(i);
  if(isB&&(S.broken[i]||(lq.who===i&&Object.keys(S.lv).length&&PRODCHAIN.filter(id=>built(IDX[id])).length>2))){bc.visible=true;bc.position.set(POS[i][0]+ctx.beacon[0],ctx.beacon[1]+Math.sin(tAll*4)*.4,POS[i][1]+ctx.beacon[2]);bc.rotation.y+=dt*2.5;bc.material.color.set(S.broken[i]?'#ff3b30':'#ff9a1a');const sc=1+.2*Math.sin(tAll*8);bc.scale.setScalar(sc);}else bc.visible=false;
 }
 stepParticles(steam,dt,'steam');stepParticles(smoke,dt,'smoke');
 // Bänder bewegen
 beltTexF.offset.x-=dt*sp*.9;
 if(crates&&beltList.length){let idx=0;for(const b of beltList){const n=b.cols.length;const spd=.55*sp*(V.util[b.a]*.5+V.util[b.b]*.5+.2);b.ph=((b.ph||0)+dt*spd/ b.L*3)%1;
   for(let k=0;k<n;k++){const u=((b.ph+k/n)%1);const x=lerp(b.x0,b.x1,u),z=lerp(b.z0,b.z1,u);crateMat.makeTranslation(x,1.24,z);crates.setMatrixAt(idx++,crateMat);}}
  crates.count=idx;crates.instanceMatrix.needsUpdate=true;}
 // Fahrzeuge
 updateVehicles(dt,sp,q);
 // Arbeiter
 workerInst.forEach(im=>{im.visible=CS.zoom>0.95;});updateWorkers(dt);
 // Lampen
 const prog=Math.min(W3.lampSpots.length,3+Math.floor(S.lv.reduce((a,b)=>a+b,0)/18));W3.setLamps(prog);
 // Lager-Paletten
 const fl=sObj[IDX.lager];if(built(IDX.lager)&&palletInst){const sg=cap(IDX.saege),lg=cap(IDX.lager);const tgt=clampf(.4+.5*(sg-lg)/(sg+lg+1e-9)+.1*Math.sin(tAll*.1),.1,1);fl.fill+=(tgt-fl.fill)*Math.min(1,dt*.6);if(frameN%10===0)placePallets(fl.fill);}
 applyCamSmooth(dt);
};
function applyCamSmooth(dt){const k=1-Math.exp(-dt*8);CS.tx+=(CS.gtx-CS.tx)*k;CS.tz+=(CS.gtz-CS.tz)*k;CS.zoom+=(CS.gzoom-CS.zoom)*k;CS.shift=-(CS.sfrac||0)*2*CS.hh/CS.zoom;
 let da=CS.gaz-CS.az;CS.az+=da*k;applyCam();}
function updateVehicles(dt,sp,q){
 const T=vehicles.trucks;
 const lanesOn={chips:q>0&&built(0),prod:q>0&&built(IDX.lager),fuel:q>0&&built(IDX.energie)};
 const maxByLane={chips:2+tierOf(S.lv[0]||1),prod:2+(built(IDX.lager)?tierOf(S.lv[IDX.lager]):0),fuel:1+(built(IDX.energie)?tierOf(S.lv[IDX.energie]):0)};
 for(const kind of ['chips','prod','fuel']){spawnT[kind]-=dt;
  if(spawnT[kind]<=0&&lanesOn[kind]){const act=T.filter(t=>t.on&&t.kind===kind).length;const free=T.find(t=>!t.on);
   if(free&&act<maxByLane[kind]){free.on=true;free.kind=kind;free.x=52;free.z=LANE[kind].z;free.state='drive';free.t=0;free.g.visible=true;free.tr.rotation.x=0;
    const v=kind==='chips'?['#2a8a42','#e4efe0']:kind==='prod'?['#2f6fb5','#eef3fa']:['#2a2d36','#cfd3da'];free.g.userData.col=v;}
   spawnT[kind]=clampf(11/(.4+sp*1.1),3.5,20)*(kind==='fuel'?1.8:1);}}
 for(const tk of T){if(!tk.on)continue;const L=LANE[tk.kind];let vmax=7.5*(.6+.4*sp);
  // Abstand zum Vordermann (gleiche Spur)
  let gap=999;for(const o of T){if(o!==tk&&o.on&&o.z===tk.z&&o.x<tk.x)gap=Math.min(gap,tk.x-o.x);}
  let v=Math.min(vmax,Math.max(0,(gap-10)*1.4));
  if(tk.state==='drive'){const d=tk.x-L.stopX;if(d<20)v=Math.min(v,Math.max(.9,d*.9));if(d<=.25){tk.x=L.stopX;tk.state='dock';tk.t=0;v=0;}tk.x-=v*dt;}
  else if(tk.state==='dock'){tk.t+=dt*(.5+.5*sp);const T0=tk.kind==='prod'?5:5.5;
   if(tk.kind!=='prod'){const u=tk.t<1.6?tk.t/1.6:tk.t<4?1:Math.max(0,1-(tk.t-4)/1.2);tk.tr.rotation.x=-.62*u;}
   if(tk.t>T0){tk.state='leave';tk.tr.rotation.x=0;}}
  else{tk.x-=Math.min(vmax,7)*dt;if(tk.x<-54){tk.on=false;tk.g.visible=false;}}
  tk.g.position.set(tk.x,0,tk.z);tk.g.rotation.y=-Math.PI/2;
 }
 // Radlader
 const nl=built(0)?1+(tierOf(S.lv[0])>=1?1:0)+(tierOf(S.lv[0])>=3?1:0):0;
 vehicles.loaders.forEach((L,k)=>{const on=k<nl&&q>0;L.g.visible=on;if(!on)return;L.ph=(L.ph+dt*.12*(.4+sp*.6))%1;
  const u=L.ph,tri=u<.5?u*2:2-u*2;const e=tri*tri*(3-2*tri);const x=lerp(-31.8,-26.4,e),z=-12.3+k*1.7;
  L.g.position.set(x,0,z);L.g.rotation.y=(u<.5?Math.PI/2:-Math.PI/2);
  L.arm.rotation.x=(u<.5?-.1:.7)*(0.6+.4*Math.sin(u*Math.PI*2)); });
 // Gabelstapler
 const nf=built(IDX.lager)?1+(tierOf(S.lv[IDX.lager])>=1?1:0)+(tierOf(S.lv[IDX.lager])>=3?1:0):0;
 const fx=[-12.6,-8.4,-4.2];
 vehicles.forks.forEach((F,k)=>{const on=k<nf&&q>0;F.g.visible=on;if(!on)return;F.ph=(F.ph+dt*.1*(.4+sp*.6))%1;
  const u=F.ph,tri=u<.5?u*2:2-u*2;const e=tri*tri*(3-2*tri);const z=lerp(4.2,7.4,e);
  F.g.position.set(fx[k],0,z);F.g.rotation.y=u<.5?0:Math.PI;F.pal.visible=u<.5;});
}
const _wl=[[],[],[]],_Y=new THREE.Vector3(0,1,0),_wm=new THREE.Matrix4(),_wq=new THREE.Quaternion(),_wp=new THREE.Vector3(),_ws=new THREE.Vector3(1,1,1);
let wkSig='',wkData=null;
function updateWorkers(dt){
 const sig=S.wk.join('');
 if(sig!==wkSig){wkSig=sig;wkData=[[],[],[]];for(let i=0;i<N;i++){const n=S.wk[i]||0;for(let k=0;k<n;k++)wkData[(i+k)%3].push(POS[i][0]+(k-2)*1.5,POS[i][1]+5.0+((k+i)%2)*.6,i,k);}}
 workerInst.forEach((im,ci)=>{const L=wkData[ci];const cnt=Math.min(L.length/4,16)|0;im.count=cnt;
  for(let j=0;j<cnt;j++){const o=j*4;const bob=Math.sin(tAll*3+L[o+2]*1.3+L[o+3])*.06;_wp.set(L[o],Math.abs(bob),L[o+1]);_wq.setFromAxisAngle(_Y,Math.sin(tAll*.7+L[o+2]+L[o+3])*.6);_wm.compose(_wp,_wq,_ws);im.setMatrixAt(j,_wm);}
  im.instanceMatrix.needsUpdate=true;});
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
