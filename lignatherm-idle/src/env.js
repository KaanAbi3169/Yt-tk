/* =====================  Umgebung (V3-Grafikoffensive): Gelände, PBR-Bodenshader, Vegetation, Fluss  =====================
   Texturen: CC0 ambientCG (src/assets.js). Alles prozedural: keine Polygon-Kegel mehr; Bäume sind verformte, vertexgefärbte Kronen. */
(function(){
const {scene,MB,R}=W3,K=W3.kit;
/* ---------- Rauschen ---------- */
const fr=v=>v-Math.floor(v),ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
const hs=(x,y)=>fr(Math.sin(x*127.1+y*311.7)*43758.5453);
function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=fr(x),fy=fr(y),ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);return mix(mix(hs(ix,iy),hs(ix+1,iy),ux),mix(hs(ix,iy+1),hs(ix+1,iy+1),ux),uy);}
function fbm(x,y,o){let a=.5,s=0,f=1;for(let i=0;i<(o||5);i++){s+=a*vn(x*f,y*f);f*=2.03;a*=.5;}return s;}
/* ---------- Fluss (Polylinie, Welt-xz) und Landstraße ---------- */
const RIVER=[];{const bz=(p0,p1,p2,p3,n)=>{for(let i=0;i<=n;i++){const t=i/n,u=1-t;RIVER.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]);}};
 bz([-420,-120],[-100,-100],[-60,-170],[44,-152],14);RIVER.pop();bz([44,-152],[120,-135],[150,-190],[420,-200],14);}
function segD(px,pz,ax,az,bx,bz){const dx=bx-ax,dz=bz-az,t=Math.min(1,Math.max(0,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz)));return [Math.hypot(px-ax-dx*t,pz-az-dz*t),t];}
function riverD(x,z){let m=1e9;for(let i=0;i<RIVER.length-1;i++){const d=segD(x,z,RIVER[i][0],RIVER[i][1],RIVER[i+1][0],RIVER[i+1][1])[0];if(d<m)m=d;}return m;}
const ROAD=[[44,-460],[44,64],[120,300]];
function roadD(x,z){return Math.min(segD(x,z,44,-460,44,64)[0],segD(x,z,44,64,120,300)[0]);}
/* ---------- Gelände ---------- */
function hgt(x,z){
 const ax=Math.max(0,Math.abs(x)-72),az=Math.max(0,Math.abs(z)-64),d=Math.hypot(ax,az);   // Abstand zum Werksareal
 const f=ss(6,140,d),g=ss(110,330,d);
 let h=(fbm(x*.010+3.1,z*.010-1.7)-.42)*16*f+(fbm(x*.05,z*.05,3)-.5)*1.6*f;
 const rg=1-Math.abs(2*fbm(x*.0065-9,z*.0065+4,5)-1);h+=Math.pow(rg,2.2)*95*g;   // Bergzüge (Grate) weit außen
 h=Math.max(h,-.2*f);
 const rd=roadD(x,z);const rw=1-ss(5.5,15,rd);h=mix(h,.12,rw);                     // Straßenkorridor eben
 const rv=riverD(x,z),cv=1-ss(5,15,rv);if(cv>0){const bed=-1.7+ss(0,6,rv)*1.5;h=mix(h,Math.min(h,bed+.2*Math.sin(x*.3)),cv);}
 return h;}
W3.hgt=hgt;W3.riverD=riverD;W3.roadD=roadD;
/* ---------- Felder (Zellen) ---------- */
const FC=Math.cos(.21),FS=Math.sin(.21),CW=48,CH=40;
function fieldCell(x,z){const u=x*FC-z*FS,v=x*FS+z*FC;const ix=Math.floor(u/CW),iy=Math.floor(v/CH);const fu=u/CW-ix,fv=v/CH-iy;
 const id=hs(ix*3.7+11,iy*5.3+2);return {id,fu,fv,edge:Math.min(fu*CW,(1-fu)*CW,fv*CH,(1-fv)*CH),ang:hs(ix+.5,iy+.5)};}
const inCampus=(x,z)=>x>46&&x<108&&Math.abs(z)<100;   // Werkserweiterung (Stufengebäude, Solar) + Gleiskorridor: kein Wald/Gebüsch
function forestDens(x,z){const d=Math.hypot(Math.max(0,Math.abs(x)-62),Math.max(0,Math.abs(z)-58));
 let n=fbm(x*.014+20,z*.014-8,4);let v=ss(.46,.62,n)*ss(18,60,d);
 if(roadD(x,z)<9||riverD(x,z)<14||inCampus(x,z))v=0;return v;}
W3.forestDens=forestDens;
/* ---------- Texturen ---------- */
const TL=new THREE.TextureLoader(),TX={};
function tex(k,lin){const t=TL.load(TEXDATA[k]);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;TX[k]=t;return t;}
/* ---------- Masken-Textur (Landschaft: Wald, Feldart, Feldwinkel, Hecke) ---------- */
function maskTex(){const M=512,T=900,d=new Uint8Array(M*M*4);
 for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=(i+.5)/M*T-T/2,z=(j+.5)/M*T-T/2,o=(j*M+i)*4;
  const dd=Math.hypot(Math.max(0,Math.abs(x)-60),Math.max(0,Math.abs(z)-56));
  const fo=forestDens(x,z);let ft=0,ang=0,hedge=0;
  if(dd>34&&roadD(x,z)>8&&riverD(x,z)>12&&fo<.35){const c=fieldCell(x,z);ft=c.id<.14?0:c.id<.38?.25:c.id<.58?.5:c.id<.78?.75:1;ang=c.ang;if(c.edge<1.1)hedge=1;}
  d[o]=Math.round(fo*255);d[o+1]=Math.round(ft*255);d[o+2]=Math.round(ang*255);d[o+3]=hedge*255;}
 const t=new THREE.DataTexture(d,M,M,THREE.RGBAFormat);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.needsUpdate=true;t.flipY=false;return t;}
/* ---------- Bodenshader ---------- */
const SLOTV=new Array(30).fill(1);
W3.buildU={value:0};W3.slotU={value:SLOTV};W3.windU={value:0};
function groundMat(){
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,metalness:0});
 const U={tGrass:tex('grass'),tGrassN:tex('grass_n'),tGrassD:tex('grassd'),tDirt:tex('dirt'),tAsph:tex('asphalt'),tAsphN:tex('asphalt_n'),tConc:tex('concrete'),tConcN:tex('concrete_n'),tRock:tex('rock'),tRockN:tex('rock_n'),tGrav:tex('gravel'),tMask:maskTex()};
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uBuild:W3.buildU,uSlot:W3.slotU,uSnow:W3.snowU||(W3.snowU={value:0})});for(const k in U)sh.uniforms[k]={value:U[k]};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 _w=modelMatrix*vec4(transformed,1.0);vWP=_w.xyz;vWN=normalize(mat3(modelMatrix)*normal);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWP;varying vec3 vWN;uniform float uBuild;uniform float uSlot[30];uniform float uSnow;
uniform sampler2D tGrass,tGrassN,tGrassD,tDirt,tAsph,tAsphN,tConc,tConcN,tRock,tRockN,tGrav,tMask;
float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1.,0.)),f.x),mix(gh(i+vec2(0.,1.)),gh(i+vec2(1.,1.)),f.x),f.y);}
float rectD(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
vec2 segD(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return vec2(length(p-a-d*t),t*length(d));}
float gRough;vec3 gNrm;`)
  .replace('#include <color_fragment>',`#include <color_fragment>
 {vec2 p=vWP.xz;vec3 wn=normalize(vWN);float slope=1.-wn.y;
  vec2 q=p+vec2(gn(p*.35),gn(p*.35+9.))*3.5;
  vec4 mk=texture2D(tMask,(q+450.)/900.);
  float lf=gn(p*.02),lf2=gn(p*.07+4.);
  vec3 g1=texture2D(tGrass,p*.17).rgb,g2=texture2D(tGrass,p*.041+.37).rgb;vec3 grass=mix(g1,g2,.45)*mix(vec3(.80,.92,.55),vec3(1.05,1.0,.7),lf);
  vec3 grassD=texture2D(tGrassD,p*.2).rgb*vec3(.95,1.0,.9);vec3 dirt=texture2D(tDirt,p*.14).rgb;
  vec3 rock=texture2D(tRock,p*.09).rgb;
  vec3 col=grass;float rough=.95;
  vec3 nA=vec3(0.),nG=texture2D(tGrassN,p*.17).rgb*2.-1.,nR=texture2D(tRockN,p*.09).rgb*2.-1.,nC=vec3(0.,0.,1.);float wG=1.,wA=0.,wR=0.,wC=0.;
  // Felder
  float ft=mk.g;float ang=mk.b*3.14159;float u=dot(p,vec2(cos(ang),sin(ang)));float stripe=.5+.5*sin(u*2.7+gn(p*.2)*2.);
  if(ft>.02){
   float rowf=smoothstep(.2,.5,abs(fract(u*1.15)-.5)*2.);float ptc=gn(p*.07)*.35+gn(p*.55)*.15;float rowf2=smoothstep(.25,.5,abs(fract(u*.55)-.5)*2.);
   if(ft<.3){col=grass*vec3(1.1,1.12,.95)*(.88+.3*ptc);}                                   // Wiese / Mahd
   else if(ft<.55){col=mix(grass*vec3(1.3,1.15,.6),vec3(.8,.68,.3),.35+.4*ptc)*(1.05-.22*rowf)*(.9+.2*ptc);}  // Getreide
   else if(ft<.8){col=dirt*vec3(.95,.8,.66)*(1.02-.55*rowf2*rowf2)*(.85+.3*ptc);rough=.98;}      // gepflügt
   else {vec3 gr=grassD*vec3(1.1,1.22,.7)*(1.0-.25*rowf);col=mix(gr,vec3(.95,.85,.25)*(1.-.15*rowf),smoothstep(.45,.62,ptc+.3)*.85);}  // Raps/Grünfutter
  }
  // Wald
  float fo=smoothstep(.15,.6,mk.r);col=mix(col,grassD*vec3(.62,.66,.55)*(.8+.4*gn(p*.8)),fo);col=mix(col,dirt*.55,fo*smoothstep(.55,.8,gn(p*.3+7.))*.7);
  // Fels (Hang/Höhe)
  float rw=smoothstep(.16,.34,slope)+smoothstep(26.,44.,vWP.y)*.8;rw=clamp(rw,0.,1.);col=mix(col,rock*vec3(.95,.93,.9),rw);wR=rw;wG=1.-rw;
  float sn=uSnow*smoothstep(.25,.0,slope)+smoothstep(52.,66.,vWP.y)*smoothstep(.45,.15,slope);col=mix(col,vec3(.93,.95,.98),clamp(sn,0.,1.));
  // Ufer / Flussbett
  float wet=smoothstep(.25,-.5,vWP.y);vec3 gr=texture2D(tGrav,p*.2).rgb;col=mix(col,gr*vec3(.7,.68,.62),wet);col=mix(col,col*.55,smoothstep(.0,-.8,vWP.y));
  // Landstraße (Polylinie) + Werkszufahrt
  vec2 r1=segD(p,vec2(44.,-460.),vec2(44.,64.)),r2=segD(p,vec2(44.,64.),vec2(120.,300.));
  float rd=r1.x,ra=r1.y;if(r2.x<rd){rd=r2.x;ra=r2.y;}
  float inRoad=1.-smoothstep(4.35,4.6,rd);float shoulder=1.-smoothstep(5.6,6.3,rd);
  vec3 asph=texture2D(tAsph,p*.22).rgb;
  col=mix(col,gr*vec3(.62,.6,.55),shoulder*(1.-inRoad)*.9);
  vec3 roadc=asph*.78;float edgeL=smoothstep(.12,.0,abs(rd-3.9));roadc=mix(roadc,vec3(.86),edgeL*.85);
  float dash=step(mod(ra,7.),4.);float cen=smoothstep(.16,.04,rd)*dash;roadc=mix(roadc,vec3(.9,.72,.18),cen*.9);
  roadc*=1.-.25*smoothstep(1.4,.5,abs(abs(rd)-2.));
  col=mix(col,roadc,inRoad);wA=max(wA,inRoad);wG*=1.-inRoad;rough=mix(rough,.86,inRoad);
  // Werksareal
  vec2 ya=abs(p)-vec2(39.5,32.5);float yin=1.-smoothstep(-.02,.02,max(ya.x,ya.y));
  float kerb=smoothstep(.55,.45,-max(ya.x,ya.y))*yin;
  if(yin>0.){
   vec3 yc=asph*vec3(.95,.97,1.);
   vec2 cell=vec2(floor((p.x+39.)/13.),floor((p.y+32.5)/13.));vec2 ctr=vec2(-32.5+13.*cell.x,-26.+13.*cell.y);vec2 lc=p-ctr;
   float inPad=step(max(abs(lc.x),abs(lc.y)),4.8);int sidx=int(clamp(cell.x+6.*cell.y,0.,29.));float st=1.;
   for(int i=0;i<30;i++){if(i==sidx)st=uSlot[i];}
   vec3 conc=texture2D(tConc,p*.17).rgb*vec3(1.0,1.0,1.02);
   if(inPad>.5){
    if(st>1.5){float jt=min(abs(fract(lc.x/3.2+.5)-.5)*3.2,abs(fract(lc.y/3.2+.5)-.5)*3.2);yc=conc*(1.-.22*smoothstep(.07,.0,jt));nC=texture2D(tConcN,p*.17).rgb*2.-1.;wC=1.;wA=0.;rough=.82;}
    else if(st>.5){yc=texture2D(tGrav,p*.25).rgb*vec3(.62,.6,.57);rough=.95;}
    else {vec3 gv=texture2D(tGrav,p*.25).rgb*vec3(.5,.49,.46);yc=mix(gv,grass*.6,smoothstep(.72,.88,gn(p*2.2))*.2)*(.94+.12*gn(p*.35));yc=mix(yc,asph*.8,.25*(1.-uBuild));rough=.97;}
    float eg=abs(max(abs(lc.x),abs(lc.y))-4.8);yc*=1.-(.12+.3*uBuild)*smoothstep(.22,.0,eg)*(st>.5?1.:.0);
   }else{ wA=1.;rough=.86;
    // Entwässerungsrinne in der Gassenmitte + Gullydeckel an Kreuzungen
    vec2 gp=vec2(fract((p.x+6.5)/13.)-.5,fract((p.y+39.)/13.)-.5)*13.;
    float ch=min(smoothstep(.13,.07,abs(gp.x)),smoothstep(.13,.07,abs(gp.y)));yc*=1.-.42*ch;
    float mh=smoothstep(.5,.42,length(gp));yc=mix(yc,vec3(.2,.21,.23)*(.85+.3*gn(p*9.)),mh);
    yc*=.92+.1*gn(p*.5);float oil=smoothstep(.62,.75,gn(p*.45+3.));yc*=1.-.3*oil;
    float arw=smoothstep(.07,.0,abs(abs(gp.x)-6.)-.04)*step(abs(gp.y),6.);
   }
   float yb=uBuild;
   // Baumodus: Raster + Rahmen
   float gl=min(abs(fract((p.x+39.)/6.5)-.5),abs(fract((p.y+32.5)/6.5)-.5));
   yc=mix(yc,vec3(.95,.95,.9),yb*.28*smoothstep(.02,.0,gl*6.5-.0)*0.0);
   float fm=smoothstep(.16,.08,abs(max(abs(lc.x),abs(lc.y))-4.55))*inPad;yc=mix(yc,vec3(.98,.78,.12),yb*fm*.95);
   yc=mix(yc,vec3(.99,.99,.95),yb*.2*smoothstep(.06,.0,abs(fract((p.x+39.)/6.5)-.5)*6.5-3.2));
   yc=mix(yc,vec3(.74,.77,.8),kerb*.9);
   col=mix(col,yc,yin);wG*=1.-yin;wA=mix(wA,max(wA,1.-inPad),yin);wC=mix(wC,wC,yin);rough=mix(rough,.84,yin);
  }
  // Parkplätze / Lagerflächen (Rechtecke)
  float lot=0.;vec2 lc2=vec2(0.);
  float l1=1.-smoothstep(-.05,.05,rectD(p,vec2(57.25,-35.),vec2(7.75,4.)));float l2=1.-smoothstep(-.05,.05,rectD(p,vec2(57.25,-19.),vec2(7.75,4.)));
  float l3=1.-smoothstep(-.05,.05,rectD(p,vec2(-23.,-40.5),vec2(13.,5.5)));float l4=1.-smoothstep(-.05,.05,rectD(p,vec2(-55.,18.),vec2(9.,8.)));
  float l5=1.-smoothstep(-.05,.05,rectD(p,vec2(59.,17.),vec2(8.,14.)));float l6=1.-smoothstep(-.05,.05,rectD(p,vec2(-47.,-38.),vec2(8.,10.)));
  float l7=1.-smoothstep(-.05,.05,rectD(p,vec2(44.,-40.5),vec2(8.,3.5)));
  float park=max(max(l1,l2),max(l3,l4));
  if(park>0.){vec3 pc=asph*.9;float stp=smoothstep(.07,.0,abs(fract(p.x/3.)-.5)*3.-1.35);pc=mix(pc,vec3(.9),stp*.75*step(abs(fract(p.y*.0+p.y)-.0),99.));col=mix(col,pc,park);wG*=1.-park;rough=.86;}
  float gv=max(l5,l6);if(gv>0.){col=mix(col,gr*vec3(.7,.68,.62),gv);wG*=1.-gv;}
  col=mix(col,vec3(.6,.62,.65)*asph,l7);
  diffuseColor.rgb*=col;
  gRough=rough;float wsum=wG+wA+wR+wC+.001;
  vec3 tn=(nG*wG+nR*wR+nC*wC+(texture2D(tAsphN,p*.22).rgb*2.-1.)*wA)/wsum;gNrm=tn;
 }`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=gRough;')
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {vec3 wn2=normalize(vWN+vec3(gNrm.x,0.,-gNrm.y)*.55);normal=normalize((viewMatrix*vec4(wn2,0.)).xyz);}`);
 };
 return m;}
/* ---------- Gelände-Mesh ---------- */
function buildTerrain(){
 const T=900,N=300;const g=new THREE.PlaneGeometry(T,T,N,N);const pa=g.attributes.position;
 for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=-pa.getY(i);pa.setZ(i,hgt(x,z));}g.computeVertexNormals();
 /* Kacheln (6×6): Frustum-Culling verwirft nicht sichtbares Gelände; Normalen vorab über das ganze Gitter → keine Nähte */
 const K=6,M=N/K,W=N+1,pos=g.attributes.position.array,nor=g.attributes.normal.array,uvs=g.attributes.uv.array,mat=groundMat();let first=null;
 for(let ty=0;ty<K;ty++)for(let tx=0;tx<K;tx++){const n=(M+1)*(M+1),P=new Float32Array(n*3),Nn=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
  for(let y=0;y<=M;y++)for(let x=0;x<=M;x++){const v=(ty*M+y)*W+tx*M+x;P.set(pos.subarray(v*3,v*3+3),o*3);Nn.set(nor.subarray(v*3,v*3+3),o*3);U.set(uvs.subarray(v*2,v*2+2),o*2);o++;}
  const I=new Uint16Array(M*M*6);let q=0;for(let y=0;y<M;y++)for(let x=0;x<M;x++){const a=y*(M+1)+x,b=a+1,c=a+M+1,d=c+1;I[q++]=a;I[q++]=c;I[q++]=b;I[q++]=c;I[q++]=d;I[q++]=b;}
  const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(P,3));tg.setAttribute('normal',new THREE.BufferAttribute(Nn,3));tg.setAttribute('uv',new THREE.BufferAttribute(U,2));tg.setIndex(new THREE.BufferAttribute(I,1));tg.computeBoundingSphere();
  const m=new THREE.Mesh(tg,mat);m.rotation.x=-Math.PI/2;m.receiveShadow=true;m.position.y=0;scene.add(m);if(!first)first=m;}
 g.dispose();W3.ground=first;W3.ter=null;return first;}
W3.setSlotStates=function(a){for(let i=0;i<30;i++)SLOTV[i]=a[i]==null?1:a[i];};
/* ---------- Wasser ---------- */
function buildWater(){
 const pts=RIVER,n=pts.length,W=11;const pos=[],uv=[],idx=[];let along=0;
 for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dz=b[1]-a[1];const L=Math.hypot(dx,dz);dx/=L;dz/=L;if(i)along+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  const wv=W*(.85+.3*vn(i*.7,3));pos.push(pts[i][0]-dz*wv,-.28,pts[i][1]+dx*wv,pts[i][0]+dz*wv,-.28,pts[i][1]-dx*wv);uv.push(0,along,1,along);if(i<n-1){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const sk=W3.skyU;
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:true,
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{uT:W3.windU,sT:sk.top,sH:sk.hor,sD:sk.sun}]),
  vertexShader:'varying vec2 vUv;varying vec3 vW;varying float vF;\n#include <fog_pars_vertex>\nvoid main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*mv;vec4 mvPosition=mv;\n#include <fog_vertex>\n}',
  fragmentShader:`uniform float uT;uniform vec3 sT,sH,sD;varying vec2 vUv;varying vec3 vW;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
#include <fog_pars_fragment>
void main(){vec2 p=vW.xz;float t=uT;vec2 f1=p*.55+vec2(t*.5,t*.2),f2=p*1.3-vec2(t*.35,-t*.4);
 float e=.12;float a=n(f1)+.5*n(f2),ax=n(f1+vec2(e,0.))+.5*n(f2+vec2(e,0.)),az=n(f1+vec2(0.,e))+.5*n(f2+vec2(0.,e));
 vec3 N=normalize(vec3((a-ax)*1.3,1.,(a-az)*1.3));
 vec3 V=normalize(cameraPosition-vW);vec3 R=reflect(-V,N);float fr=pow(1.-clamp(dot(N,V),0.,1.),3.)*.8+.1;
 vec3 sky=mix(sH,sT,pow(max(R.y,0.),.5));float edge=abs(vUv.x-.5)*2.;
 vec3 deep=vec3(.12,.30,.34),shal=vec3(.30,.52,.48);vec3 base=mix(deep,shal,smoothstep(.45,1.,edge));
 vec3 c=mix(base,sky,fr);c+=vec3(1.,.95,.8)*pow(max(dot(R,sD),0.),140.)*2.2;
 float foam=smoothstep(.82,.98,edge)*(.55+.45*n(p*2.2+t));c=mix(c,vec3(.9,.95,.95),foam*.55);
 gl_FragColor=vec4(c,(1.-smoothstep(.9,1.,edge))*.93);
#include <fog_fragment>
}`});
 const m=new THREE.Mesh(g,mat);m.renderOrder=2;m.frustumCulled=false;scene.add(m);W3.water=m;}
/* ---------- Brücke ---------- */
function buildBridge(){const mb=new MB();
 // Fluss kreuzt die Straße x=44 bei z≈-152; Brücke 9 m breit, 34 m lang
 let zc=-152,best=1e9;for(const p of RIVER){const d=Math.abs(p[0]-44);if(d<best){best=d;zc=p[1];}}
 const L=34,y=.22;mb.B(44,y-.7,zc,10,.7,L,'#9aa1ab');mb.B(44,y,zc,9.4,.16,L,'#3a3d44');
 for(const s of [-1,1]){mb.B(44+s*4.85,y,zc,.3,.95,L,'#b4bac3');mb.B(44+s*4.85,y+.95,zc,.4,.12,L,'#8d939d');}
 for(const dz of [-9,9])mb.B(44,-1.9,zc+dz,8.4,2.1,1.6,'#8b929c');
 for(let i=-7;i<=7;i++){mb.B(44+4.6,y+.3,zc+i*2.2,.06,.6,.1,'#5a606b');mb.B(44-4.6,y+.3,zc+i*2.2,.06,.6,.1,'#5a606b');}
 const m=mb.mesh();m.traverse(o=>{if(o.isMesh)o.castShadow=false;});scene.add(m);W3.bridgeZ=zc;}
/* ---------- Vegetation ---------- */
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function tintCol(r,g,b){return new THREE.Color(r,g,b);}
function mk(parts){ // parts: Arrays von {p:[x,y,z],c:[r,g,b]} Dreiecksliste -> BufferGeometry mit Vertexfarben
 const P=[],C=[];for(const t of parts){for(const v of t){P.push(...v.p);C.push(...v.c);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();const N=g.attributes.normal,A={};for(let i=0;i<N.count;i++){const k=Math.round(P[i*3]*40)+','+Math.round(P[i*3+1]*40)+','+Math.round(P[i*3+2]*40);const e=A[k]||(A[k]=[0,0,0]);e[0]+=N.getX(i);e[1]+=N.getY(i);e[2]+=N.getZ(i);}for(let i=0;i<N.count;i++){const k=Math.round(P[i*3]*40)+','+Math.round(P[i*3+1]*40)+','+Math.round(P[i*3+2]*40);const e=A[k],l=Math.hypot(e[0],e[1],e[2])||1;N.setXYZ(i,e[0]/l,e[1]/l,e[2]/l);}return g;}
function lump(cx,cy,cz,rx,ry,rz,det,seed,cols,out){ // verformte Ikosphäre (Laubkrone)
 const ico=new THREE.IcosahedronGeometry(1,det),pa=ico.attributes.position,r=rng(seed);const tri=[];const offs={};
 const off=(x,y,z)=>{const k=(Math.round(x*50))+','+(Math.round(y*50))+','+(Math.round(z*50));if(!offs[k])offs[k]=.86+r()*.3;return offs[k];};
 for(let i=0;i<pa.count;i+=3){const t=[];for(let j=0;j<3;j++){const x=pa.getX(i+j),y=pa.getY(i+j),z=pa.getZ(i+j);const o=off(x,y,z);
   const h=(y+1)/2;const c=[mix(cols[0][0],cols[1][0],h),mix(cols[0][1],cols[1][1],h),mix(cols[0][2],cols[1][2],h)];const nv=.74+.5*off(z,x,y)*off(x,z,y);
   t.push({p:[cx+x*rx*o,cy+y*ry*(y<0?o*.8:o),cz+z*rz*o],c:[c[0]*nv,c[1]*nv,c[2]*nv]});}out.push(t);}}
function cylT(x,z,r0,r1,h,seg,col,out,y0){y0=y0||0;for(let i=0;i<seg;i++){const a0=i/seg*6.2832,a1=(i+1)/seg*6.2832;const A=[x+Math.cos(a0)*r0,y0,z+Math.sin(a0)*r0],B=[x+Math.cos(a1)*r0,y0,z+Math.sin(a1)*r0],C2=[x+Math.cos(a1)*r1,y0+h,z+Math.sin(a1)*r1],D=[x+Math.cos(a0)*r1,y0+h,z+Math.sin(a0)*r1];
  out.push([{p:A,c:col},{p:C2,c:col},{p:B,c:col}],[{p:A,c:col},{p:D,c:col},{p:C2,c:col}]);}}
function spruce(detail,seed){const out=[],r=rng(seed),tiers=detail?11:6,H=detail?9.5:8;cylT(0,0,.28,.12,H*.7,6,[.30,.21,.13],out);
 for(let t=0;t<tiers;t++){const k=t/(tiers-1),y=1.2+k*(H-1.9),rad=(1-k*.86)*(2.0)*(.85+r()*.3),hh=(H/tiers)*1.9,seg=detail?10:7,rot=r()*6;
  const top=[Math.sin(t)*.12,y+hh,Math.cos(t)*.12];const ring=[];
  for(let i=0;i<seg;i++){const a=rot+i/seg*6.2832,rr=rad*(.72+r()*.5);ring.push([Math.cos(a)*rr,y-(.35+r()*.25)*hh*.45,Math.sin(a)*rr]);}
  const dk=[.10+.05*k,.26+.08*k,.13+.04*k],lt=[.20+.08*k,.40+.1*k,.20];
  for(let i=0;i<seg;i++){const a=ring[i],b=ring[(i+1)%seg];out.push([{p:a,c:lt},{p:b,c:lt},{p:top,c:dk}]);out.push([{p:b,c:[.07,.17,.09]},{p:a,c:[.07,.17,.09]},{p:[0,y-hh*.1,0],c:[.05,.12,.07]}]);}}
 return mk(out);}
function broadleaf(detail,seed,kind){const out=[],r=rng(seed),h=kind===1?5.2:3.6;cylT(0,0,.32,.2,h*.9,7,[.32,.24,.17],out);
 for(const s of [-1,1]){const a=r()*6;cylT(Math.cos(a)*.1,Math.sin(a)*.1,.14,.05,1.6,5,[.3,.22,.15],out,h*.55);}
 const n=detail?7:4,base=kind===1?[[.14,.34,.12],[.40,.62,.22]]:kind===2?[[.22,.40,.12],[.62,.74,.24]]:[[.16,.36,.13],[.50,.66,.24]];
 for(let i=0;i<n;i++){const a=i/n*6.28+r(),d=i?1.4+r()*1.0:0,cy=h+1.2+r()*1.5+(i?0:.8),R0=i?1.5+r()*.8:2.2;lump(Math.cos(a)*d,cy,Math.sin(a)*d,R0,R0*.85,R0,detail?2:1,seed+i*13,base,out);}
 return mk(out);}
function bushG(seed,detail){const out=[],r=rng(seed);for(let i=0;i<3;i++){lump((r()-.5)*1.2,.55+r()*.2,(r()-.5)*1.2,.85+r()*.3,.7,.85+r()*.3,detail?1:1,seed+i,[[.18,.34,.12],[.42,.58,.2]],out);}return mk(out);}
function treeMat(){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0});
 m.onBeforeCompile=sh=>{sh.uniforms.uWind=W3.windU;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uWind;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\n{vec4 ip=vec4(0.);\n#ifdef USE_INSTANCING\n ip=instanceMatrix*vec4(0.,0.,0.,1.);\n#endif\n float ph=ip.x*.21+ip.z*.17;float amt=pow(max(position.y,0.)/8.,1.5);transformed.x+=sin(uWind*1.3+ph)*.18*amt;transformed.z+=cos(uWind*1.1+ph*1.3)*.12*amt;}');};
 return m;}
function buildVeg(){
 const tm=treeMat(),r=rng(77);const NEARD=120;
 const SP=[{g:spruce(true,5),gl:spruce(false,6)},{g:broadleaf(true,9,0),gl:broadleaf(false,10,0)},{g:broadleaf(true,21,1),gl:broadleaf(false,22,1)},{g:broadleaf(true,31,2),gl:broadleaf(false,32,2)}];
 const lists=SP.map(()=>({near:[],far:[]}));const bush=[];
 const okTree=(x,z)=>{if(Math.hypot(Math.max(0,Math.abs(x)-62),Math.max(0,Math.abs(z)-60))<9)return false;if(roadD(x,z)<8||riverD(x,z)<13)return false;return true;};
 const place=(x,z,sp,s)=>{if(x>-70&&x<68&&z>-64&&z<62)return;if(inCampus(x,z))return;const y=hgt(x,z);if(y>48)return;const d=Math.hypot(x,z);lists[sp].near.push([x,y,z,s,r()*6.28]);};
 // Wälder
 for(let i=0;i<26000;i++){const x=(r()-.5)*880,z=(r()-.5)*880;const d=forestDens(x,z);if(d<.12||r()>d*.55)continue;if(!okTree(x,z))continue;const y=hgt(x,z);
  const alt=y/40,n=fbm(x*.03,z*.03,2);const sp=(alt>.25||n>.55)?0:(n>.4?(r()<.5?1:3):2);place(x,z,r()<.18?1:sp,(.85+r()*.55)*(sp===0?1.15:1));}
 // Hecken, Obstbäume und Einzelbäume an Feldrändern
 for(let i=0;i<14000;i++){const x=(r()-.5)*600,z=(r()-.5)*600;if(!okTree(x,z)||forestDens(x,z)>.2)continue;if(Math.hypot(Math.max(0,Math.abs(x)-60),Math.max(0,Math.abs(z)-56))<30)continue;const c=fieldCell(x,z);
  if(c.edge<1.2&&c.id>.14&&r()<.5){const y=hgt(x,z);if(r()<.25)place(x,z,r()<.5?3:2,.7+r()*.5);else bush.push([x,y,z,.8+r()*.8,r()*6]);}}
 // Baumreihen entlang der Landstraße (Allee) – nur einseitig, unregelmäßig
 for(let zz=-260;zz<56;zz+=9+r()*7){const x=44+(r()<.5?-1:1)*(8.5+r()*2.5);if(riverD(x,zz)<14)continue;place(x+(r()-.5),zz,r()<.7?2:1,.9+r()*.4);}
 // Sträucher im Umfeld des Werks
 for(let i=0;i<260;i++){const a=r()*6.28,rr=70+r()*60;const x=Math.cos(a)*rr*1.2,z=Math.sin(a)*rr;if(!okTree(x,z)||Math.abs(x)<66&&Math.abs(z)<62)continue;bush.push([x,hgt(x,z),z,.6+r()*.7,r()*6]);}
 // Büsche und Gehölzgruppen am Südrand/Westrand des Zauns (Wiese war dort flach)
 for(let g=0;g<26;g++){const south=r()<.6;const cx=south?-78+r()*140:-74-4-r()*14,cz=south?66+4+r()*18:-58+r()*118;if(roadD(cx,cz)<9||riverD(cx,cz)<14)continue;
  const n=3+Math.floor(r()*5);for(let i=0;i<n;i++){const x=cx+(r()-.5)*9,z=cz+(r()-.5)*7;if(roadD(x,z)<8)continue;if(r()<.22)place(x,z,r()<.5?2:3,.7+r()*.5);else bush.push([x,hgt(x,z),z,.7+r()*.9,r()*6]);}}
 for(let i=bush.length-1;i>=0;i--)if(inCampus(bush[i][0],bush[i][2]))bush.splice(i,1);
 const dummy=new THREE.Object3D();const col=new THREE.Color();const made=[];
 /* Kachel-Instanzierung (120 m): je Kachel und Art ein Detail-Mesh (Nähe, wirft Schatten) und ein einfaches Mesh (Ferne); W3.vegCull schaltet nach Sichtkegel und Abstand zum Kamerafokus (r128-InstancedMesh hat keine eigene Hüllkugel) */
 const CELL=120;const mkInst=(geo,arr,shadow,cell,lod)=>{const im=new THREE.InstancedMesh(geo,tm,arr.length);im.castShadow=!!shadow;im.userData.n=arr.length;im.userData.sh=!!shadow;im.userData.cell=cell;im.userData.lod=lod;im.receiveShadow=false;
  arr.forEach((a,i)=>{dummy.position.set(a[0],a[1]-.15,a[2]);dummy.rotation.set(0,a[4],0);const s=a[3];dummy.scale.set(s,s*(.9+((i*7)%10)/50),s);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);
   const t=.82+((i*13)%17)/17*.34;col.setRGB(t*(.95+((i*5)%9)/90),t,t*(.92+((i*11)%7)/70));im.setColorAt(i,col);});
  im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.frustumCulled=false;scene.add(im);made.push(im);return im;};
 const cellsOf=arr=>{const m=new Map();arr.forEach(a=>{const k=Math.floor(a[0]/CELL)+','+Math.floor(a[2]/CELL);if(!m.has(k))m.set(k,[]);m.get(k).push(a);});return m;};
 const addCells=(arr,geoNear,geoFar)=>{cellsOf(arr).forEach((list,k)=>{const [ix,iz]=k.split(',').map(Number);const cell={x:(ix+.5)*CELL,z:(iz+.5)*CELL,r:CELL*.71+28};if(geoNear)mkInst(geoNear,list,true,cell,'n');if(geoFar)mkInst(geoFar,list,false,cell,'f');});};
 lists.forEach((l,i)=>addCells(l.near,SP[i].g,SP[i].gl));
 {const bg=bushG(5,true);cellsOf(bush).forEach((list,k)=>{const [ix,iz]=k.split(',').map(Number);mkInst(bg,list,false,{x:(ix+.5)*CELL,z:(iz+.5)*CELL,r:CELL*.71+28},'b');});}
 W3.vegN=lists.reduce((a,l)=>a+l.near.length,0)+bush.length;W3.vegMeshes=made;if(W3.vegNear==null)W3.vegNear=NEARD;}
/* ---------- Höfe, Wohnhäuser, Stromleitung ---------- */
function house(mb,x,z,w,d,ry,wall,roof,h){h=h||3.2;const c=Math.cos(ry),s=Math.sin(ry);
 mb.B(x,0,z,w,h,d,wall,ry);mb.B(x,0,z,w+.2,.5,d+.2,'#8c8f95',ry);
 // Satteldach als zwei Keile
 mb.W(x,h,z,w+.8,2.0,d+.6,roof,ry);mb.B(x,h-.05,z,w+.9,.12,d+.7,'#4a3a32',ry);
 const P=(a,f)=>[x+c*a+s*f,z-s*a+c*f];
 for(let i=0;i<2;i++){const p=P(-w/4+i*w/2,d/2+.02);mb.B(p[0],1.2,p[1],.9,1.0,.08,'#9cc3d8',ry);}
 const p=P(0,d/2+.03);mb.B(p[0],0,p[1],.9,2.1,.08,'#5a3e2b',ry);}
function buildSettlement(){const mb=new MB();
 const H=[[78,-70,7,5.5,.1,'#e9e4d8','#8b4a3a'],[86,-82,6,5,.2,'#d9cfb8','#6c3b30'],[-84,-72,8,6,-.1,'#e6e1d3','#7a4034'],[70,86,7,5,0,'#ddd6c4','#8b4a3a'],[96,98,9,6,.15,'#e3ddcb','#74382d'],[-96,60,7,5,.3,'#e8e2d2','#8b4a3a']];
 H.forEach(a=>{const y=hgt(a[0],a[1]);mb.oy=y;house(mb,a[0],a[1],a[2],a[3],a[4],a[5],a[6]);});
 // Scheune + Silos (Hof)
 mb.oy=hgt(100,-70);mb.B(100,0,-70,12,5.5,8,'#8c5a3a');mb.W(100,5.5,-70,12.8,2.6,8.8,'#555a62');mb.C(110,0,-70,1.7,9,'#a9afb8',12);mb.K(110,9,-70,1.8,1.3,'#7d8798',12);
 // Gewerbehallen am Weg
 mb.oy=hgt(-100,20);K.hall(mb,-100,20,22,12,6.5,'#cfd4da',{trim:'#2f6fb5',winx:[3,4.6],doorsZ:[[0,4,4.2]],ribs:true});
 mb.oy=0;
 const m=mb.mesh();scene.add(m);
 // Stromleitung quer durch die Landschaft (Mast alle 36 m, durchhängende Leiter)
 const pl=new MB();const A=[-300,-54],B=[300,-96];const n=17;const mast=[];
 for(let i=0;i<=n;i++){const x=A[0]+(B[0]-A[0])*i/n,z=A[1]+(B[1]-A[1])*i/n;const y=hgt(x,z);mast.push([x,y,z]);pl.oy=y;pl.C(x,0,z,.28,13,'#6b7480',6);pl.B(x,10.2,z,.2,.2,5.2,'#6b7480');pl.B(x,11.6,z,.2,.2,3.6,'#6b7480');pl.oy=0;}
 for(let i=0;i<n;i++){const a=mast[i],b=mast[i+1];for(const dz of [-2.4,0,2.4]){let px=a[0],py=a[1]+10.2,pz=a[2]+dz;for(let k=1;k<=6;k++){const t=k/6;const nx=a[0]+(b[0]-a[0])*t,nz=b[2]+(a[2]-b[2])*(1-t)+dz-(b[2]-a[2])*0,ny=a[1]+(b[1]-a[1])*t+10.2-Math.sin(t*3.1416)*1.5;pl.Beam(px,py,pz,nx,ny,a[2]+(b[2]-a[2])*t+dz,.05,'#2a2f38');px=nx;py=ny;pz=a[2]+(b[2]-a[2])*t+dz;}}}
 scene.add(pl.mesh());}
W3.buildEnv=function(){buildTerrain();buildWater();buildBridge();buildVeg();buildSettlement();};
})();
