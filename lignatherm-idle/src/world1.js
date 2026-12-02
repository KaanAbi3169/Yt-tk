/* =====================  3D-WELT  (Three.js, orthografische Iso-Kamera)  =====================
   Teil 1: Renderer, Geometrie-Baukasten (gemergte Low-Poly-Modelle), Bodentextur, statische Deko */
const W3={};
(function(){
const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4;
/* ---------- Renderer / Szene ---------- */
const canvas=document.getElementById('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:!(/iPhone|iPad|Android|Mobile/i.test(navigator.userAgent)),powerPreference:'high-performance',alpha:false,stencil:false});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
const scene=new THREE.Scene();scene.background=new THREE.Color('#9fd6f5');scene.fog=new THREE.Fog('#9fd6f5',260,420);
const cam=new THREE.OrthographicCamera(-50,50,50,-50,-300,600);
const hemi=new THREE.HemisphereLight('#dbeaff','#5e8a58',0.62);scene.add(hemi);W3.hemi=hemi;
const sun=new THREE.DirectionalLight('#fff1d6',0.9);sun.position.set(-40,70,35);sun.castShadow=true;
sun.shadow.camera.left=-54;sun.shadow.camera.right=54;sun.shadow.camera.top=54;sun.shadow.camera.bottom=-54;sun.shadow.camera.near=10;sun.shadow.camera.far=220;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.05;
scene.add(sun);scene.add(sun.target);
const MAT=new THREE.MeshLambertMaterial({vertexColors:true});
const MATG=new THREE.MeshBasicMaterial({vertexColors:true});W3.glowMat=MATG;
W3.renderer=renderer;W3.scene=scene;W3.cam=cam;W3.sun=sun;W3.MAT=MAT;
/* ---------- Geometrie-Baukasten ---------- */
const GC={};
function base(kind,seg,rt){const k=kind+seg+rt;if(GC[k])return GC[k];let g;
 if(kind==='box'){g=new THREE.BoxGeometry(1,1,1);}else if(kind==='cyl'){g=new THREE.CylinderGeometry(rt,1,1,seg,1);}else{g=new THREE.CylinderGeometry(0,1,1,seg,1);}
 g.translate(0,0.5,0);g=g.toNonIndexed();return GC[k]=g;}
const _m=new M4(),_p=new V3(),_s=new V3(),_q=new Q4(),_a=new V3(),_b=new V3(),_c=new V3(),_n=new V3(),UP=new V3(0,1,0);
class MB{
 constructor(){this.vp=[];this.vn=[];this.vc=[];this.gp=[];this.gn=[];this.gc=[];}
 _add(kind,seg,rt,x,y,z,sx,sy,sz,q,color,glow){
  const g=base(kind,seg,rt);const pos=g.attributes.position.array;
  _p.set(x,y,z);_s.set(sx,sy,sz);_m.compose(_p,q,_s);const e=_m.elements;
  const col=new THREE.Color(color);const P=glow?this.gp:this.vp,N=glow?this.gn:this.vn,C=glow?this.gc:this.vc;
  for(let i=0;i<pos.length;i+=9){
   const v=[];for(let k=0;k<3;k++){const px=pos[i+k*3],py=pos[i+k*3+1],pz=pos[i+k*3+2];v.push(e[0]*px+e[4]*py+e[8]*pz+e[12],e[1]*px+e[5]*py+e[9]*pz+e[13],e[2]*px+e[6]*py+e[10]*pz+e[14]);}
   _a.set(v[3]-v[0],v[4]-v[1],v[5]-v[2]);_b.set(v[6]-v[0],v[7]-v[1],v[8]-v[2]);_n.crossVectors(_a,_b);const l=_n.length();if(l<1e-9)continue;_n.divideScalar(l);
   for(let k=0;k<3;k++){const y=v[k*3+1];const ao=glow?1:(0.7+0.3*Math.min(1,Math.max(0,y)/4.5))*(1+0.06*_n.y);P.push(v[k*3],y,v[k*3+2]);N.push(_n.x,_n.y,_n.z);C.push(col.r*ao,col.g*ao,col.b*ao);}
  }}
 /* Box: Mitte (x,z), Boden y, Größe w×h×d, optional Drehung um Y */
 B(x,y,z,w,h,d,c,ry,glow){_q.setFromAxisAngle(UP,ry||0);this._add('box',0,0,x,y,z,w,h,d,_q,c,glow);return this;}
 C(x,y,z,r,h,c,seg,rt,glow){_q.identity();this._add('cyl',seg||10,rt===undefined?1:rt,x,y,z,r,h,r,_q,c,glow);return this;}
 K(x,y,z,r,h,c,seg){_q.identity();this._add('cone',seg||10,0,x,y,z,r,h,r,_q,c);return this;}
 Kd(x,y,z,r,h,c,seg){_q.setFromAxisAngle(new V3(1,0,0),Math.PI);this._add('cone',seg||10,0,x,y+h,z,r,h,r,_q,c);return this;} // Spitze nach unten
 /* Zylinder/Rohr zwischen zwei Punkten */
 P_(ax,ay,az,bx,by,bz,r,c,seg){_a.set(bx-ax,by-ay,bz-az);const L=_a.length();_a.normalize();_q.setFromUnitVectors(UP,_a);this._add('cyl',seg||7,1,ax,ay,az,r,L,r,_q,c);return this;}
 /* Balken zwischen zwei Punkten (rechteckig) */
 Beam(ax,ay,az,bx,by,bz,w,c){_a.set(bx-ax,by-ay,bz-az);const L=_a.length();_a.normalize();_q.setFromUnitVectors(UP,_a);this._add('box',0,0,ax,ay,az,w,L,w,_q,c);return this;}
 /* horizontaler Zylinder entlang x oder z */
 Ch(x,y,z,r,len,axis,c,seg){_a.set(axis==='x'?1:0,0,axis==='z'?1:0);_q.setFromUnitVectors(UP,_a);this._add('cyl',seg||10,1,x,y,z,r,len,r,_q,c);return this;}
 mesh(){const grp=new THREE.Group();
  if(this.vp.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.vp,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.vn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.vc,3));g.computeBoundingSphere();const m=new THREE.Mesh(g,MAT);m.castShadow=true;m.receiveShadow=true;grp.add(m);}
  if(this.gp.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.gp,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.gn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.gc,3));g.computeBoundingSphere();grp.add(new THREE.Mesh(g,MATG));}
  return grp;}
}
W3.MB=MB;
/* Palette */
const COL={steel:'#9aa9bd',steelD:'#6c7a8f',steelL:'#c9d3e0',conc:'#c9ccd2',concD:'#a2a7b0',dark:'#323846',yel:'#ffc61a',blue:'#3d63b8',red:'#c4543f',wood:'#d9a85c',green:'#4fae6a',orange:'#ee9a68',purple:'#8d6cb8',white:'#f2f5f9',glass:'#8fd0f0',warm:'#ffd88a',pipeO:'#e8872f',pipeB:'#4a8dbd',rust:'#9a5a3a'};
W3.COL=COL;
/* Pseudo-Zufall (deterministisch) */
let _seed=12345;const R=()=>{_seed=(_seed*1664525+1013904223)>>>0;return _seed/4294967296;};
W3.R=R;
/* ---------- Bodentextur (Straßen, Parkplatz, Beton, Gras) ---------- */
const WORLD=130;W3.WORLD=WORLD;
function groundTex(){
 const N=2048,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
 const px=v=>(v+WORLD/2)/WORLD*N,s=N/WORLD;
 // Gras
 for(let y=0;y<N;y+=32)for(let x=0;x<N;x+=32){g.fillStyle=((x+y)/32&1)?'#6bb35c':'#64ab56';g.fillRect(x,y,32,32);}
 for(let i=0;i<2200;i++){g.fillStyle=R()<.5?'rgba(255,255,255,.05)':'rgba(30,90,30,.07)';g.fillRect(R()*N,R()*N,6+R()*10,4+R()*8);}
 const rect=(x0,z0,x1,z1,col)=>{g.fillStyle=col;g.fillRect(px(x0),px(z0),(x1-x0)*s,(z1-z0)*s);};
 // Betonhof
 rect(-40,-29,40,28,'#9aa1ab');
 g.strokeStyle='rgba(120,128,140,.35)';g.lineWidth=1;
 for(let x=-40;x<=40;x+=6){g.beginPath();g.moveTo(px(x),px(-29));g.lineTo(px(x),px(28));g.stroke();}
 for(let z=-29;z<=28;z+=6){g.beginPath();g.moveTo(px(-40),px(z));g.lineTo(px(40),px(z));g.stroke();}
 g.strokeStyle='#6f757f';g.lineWidth=5;g.strokeRect(px(-40),px(-29),80*s,57*s);
 // Stationssockel
 for(const [x,z] of W3.POS){rect(x-4.8,z-4.8,x+4.8,z+4.8,'#868d98');g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;g.strokeRect(px(x-4.8),px(z-4.8),9.6*s,9.6*s);}
 // Straßen
 const asphalt='#4a505c';
 const road=(x0,z0,x1,z1)=>rect(x0,z0,x1,z1,asphalt);
 road(-62,-12.5,40,-7.5);road(-62,6.5,40,11.5);road(-62,23.5,40,28.5);
 road(-20.5,-29,-15.5,28.5);road(15.5,-29,20.5,28.5);road(40,-12.5,62,11.5);
 // Markierungen
 g.setLineDash([22,16]);g.lineWidth=3;g.strokeStyle='#f2c230';
 const dl=(x0,z0,x1,z1)=>{g.beginPath();g.moveTo(px(x0),px(z0));g.lineTo(px(x1),px(z1));g.stroke();};
 dl(-62,-10,40,-10);dl(-62,9,40,9);dl(-62,26,40,26);dl(-18,-29,-18,28.5);dl(18,-29,18,28.5);
 g.setLineDash([]);g.strokeStyle='#f5f5f5';g.lineWidth=2.5;
 for(const z of [-12.2,-7.8,6.8,11.2,23.8,28.2]){dl(-62,z,40,z);}
 for(const x of [-20.2,-15.8,15.8,20.2]){dl(x,-29,x,28.5);}
 // Zebrastreifen
 g.fillStyle='#f5f5f5';for(let i=0;i<7;i++){g.fillRect(px(-24+i*.9),px(-12.4),.5*s,4.8*s);}
 // Parkplatz
 rect(-39,14,-23,27,'#555b68');g.strokeStyle='#f5f5f5';g.lineWidth=2;
 for(let i=0;i<=8;i++){dl(-38+i*1.8,14.5,-38+i*1.8,19.5);dl(-38+i*1.8,21.5,-38+i*1.8,26.5);}
 // Ladezonen (schraffiert) vor Lager & Annahme
 const hatch=(x0,z0,x1,z1)=>{g.save();g.beginPath();g.rect(px(x0),px(z0),(x1-x0)*s,(z1-z0)*s);g.clip();g.strokeStyle='rgba(255,200,30,.9)';g.lineWidth=5;for(let t=-40;t<60;t+=2.2){dl(x0+t,z0,x0+t+(z1-z0),z1);}g.restore();};
 hatch(-14,4.6,-4,6.4);hatch(-32,-13.4,-22,-12.4);
 // Asphalt-Flecken & Ölflecken
 for(let i=0;i<60;i++){g.fillStyle='rgba(20,22,28,.18)';g.beginPath();g.ellipse(px(-60+R()*105),px(-12+R()*38),6+R()*12,3+R()*6,0,0,7);g.fill();}
 // Erweiterungsfläche (Ost) mit Streifen
 g.save();g.beginPath();g.rect(px(40),px(-29),20*s,57*s);g.clip();g.fillStyle='#b9b78a';g.fillRect(px(40),px(-29),20*s,57*s);g.strokeStyle='#c99a00';g.lineWidth=6;for(let t=-80;t<80;t+=6){dl(40+t*.2,-29+t,40+t*.2+14,-29+t+14);}g.restore();
 const tx=new THREE.CanvasTexture(c);tx.anisotropy=4;tx.minFilter=THREE.LinearMipmapLinearFilter;tx.generateMipmaps=true;return tx;}
/* ---------- Stationspositionen ---------- */
W3.POS=ST.map(s=>[(s.gx-3)*9,(s.gy-2)*9]);
/* ---------- statische Deko (Bäume, Felsen, Zäune, Parkplatz, Lampen) ---------- */
let ground,deco,lampsInst,carsInst;
function buildStatic(){
 const gt=groundTex();
 ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),new THREE.MeshLambertMaterial({map:gt}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 const far=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshLambertMaterial({color:'#4f9a4a'}));far.rotation.x=-Math.PI/2;far.position.y=-.08;scene.add(far);
 // Bäume + Felsen + Büsche (alles in einem Mesh)
 const mb=new MB();
 const inside=(x,z)=>x>-43&&x<64&&z>-32&&z<31;
 for(let i=0;i<260;i++){const x=(R()-.5)*WORLD*.96,z=(R()-.5)*WORLD*.96;if(inside(x,z)||(Math.abs(z)<14&&x<-43))continue;
  const k=R();const s=.8+R()*.9;
  if(k<.72){mb.C(x,0,z,.28*s,1.2*s,'#6b4a26',6);const g=['#2f8a4a','#3a9a55','#48ad63'];for(let j=0;j<3;j++)mb.K(x,1.0*s+j*1.15*s,z,(1.9-j*.45)*s,1.9*s,g[j],7);}
  else if(k<.9){mb.C(x,0,z,.2*s,1*s,'#6b4a26',6);mb.C(x,1*s,z,1.3*s,1.4*s,R()<.5?'#5db85a':'#7bc84a',7,.3);}
  else{_q.setFromEuler(new THREE.Euler(R()*3,R()*3,R()*3));mb._add('cone',5,0,x,0,z,1.2*s,1.1*s,1.4*s,_q,'#8b9099');mb._add('cone',6,0,x+.9*s,0,z+.5*s,.8*s,.7*s,.8*s,_q,'#a2a7b0');}
 }
 // Zaun um den Hof
 const fence=(x0,z0,x1,z1)=>{const n=Math.round(Math.hypot(x1-x0,z1-z0)/3);for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;mb.B(x,0,z,.18,1.6,.18,'#7a828e');}mb.Beam(x0,1.35,z0,x1,1.35,z1,.1,'#a8b0bc');mb.Beam(x0,.7,z0,x1,.7,z1,.1,'#a8b0bc');};
 fence(-40.5,-29.5,-40.5,-13);fence(-40.5,-6,-40.5,13);fence(-40.5,-29.5,40.5,-29.5);fence(40.5,-29.5,40.5,-13);fence(40.5,-6,40.5,28.5);fence(-40.5,28.5,40.5,28.5);
 // Parkplatz: parkende PKW
 const carCols=['#d94a4a','#4a7fd9','#f2f2f2','#2b2f3a','#e8c030','#4ab07a','#9aa3b0'];
 for(let i=0;i<14;i++){const x=-38.1+(i%7)*1.8,z=i<7?17:24;if(R()<.18)continue;const c=carCols[Math.floor(R()*carCols.length)];
  mb.B(x+.9,.25,z,1.35,.55,2.6,c);mb.B(x+.9,.75,z-.1,1.15,.5,1.4,'#cfe6f2');}
 // Materiallager (Holzstapel, Container) am Osthof
 for(let i=0;i<5;i++)mb.B(52+(i%2)*3.2,0,-26+i*4.2,2.8,1.4,3.6,['#d9a85c','#c8964a','#e0b46a'][i%3]);
 // Erweiterungsschild
 mb.B(54,0,-30,.3,4,.3,'#6b4a26');mb.B(54,3.4,-30,7,2.2,.4,'#ffcf33');
 // Rohre/Rack Ost
 mb.C(56,0,18,2,5,'#c9d3e0',10);mb.C(60,0,22,1.6,4,'#9fc3dc',10);
 deco=mb.mesh();scene.add(deco);
 // Straßenlampen: gemergtes Mesh, wächst mit dem Fortschritt (nur 2 Draw-Calls)
 W3.lampSpots=[];
 for(let x=-36;x<=36;x+=9){W3.lampSpots.push([x,-6.5,0],[x,12,Math.PI]);}
 for(let z=-28;z<=26;z+=11){W3.lampSpots.push([-14.6,z,Math.PI*.5],[21.4,z,-Math.PI*.5]);}
 W3.lampGroup=new THREE.Group();scene.add(W3.lampGroup);W3.lampN=-1;
 W3.setLamps=function(n){if(n===W3.lampN)return;W3.lampN=n;
  W3.lampGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();});W3.lampGroup.clear();
  const lm=new MB();W3.lampSpots.slice(0,n).forEach(([x,z,r])=>{const sx=Math.sin(r),cz=Math.cos(r);
   lm.C(x,0,z,.12,5.4,'#59606d',6);lm.B(x+sx*.5,5.2,z+cz*.5,.22,.18,1.0,'#59606d',r);lm.B(x+sx*.9,5.0,z+cz*.9,.5,.14,.4,'#ffe9a8',r,true);});
  W3.lampGroup.add(lm.mesh());};
}
W3.buildStatic=buildStatic;
W3.COLs=COL;
})();
