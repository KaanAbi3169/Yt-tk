/* =====================  3D-WELT  (Three.js, orthografische Iso-Kamera)  =====================
   Teil 1: Renderer, Geometrie-Baukasten (gemergte Low-Poly-Modelle), Bodentextur, statische Deko */
const W3={};
(function(){
const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4;
/* ---------- Renderer / Szene ---------- */
const canvas=document.getElementById('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false,stencil:false});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const scene=new THREE.Scene();scene.background=new THREE.Color('#9fd6f5');scene.fog=new THREE.Fog('#9fd6f5',260,420);
const cam=new THREE.OrthographicCamera(-50,50,50,-50,-300,600);
const hemi=new THREE.HemisphereLight('#dbeaff','#5e8a58',0.62);scene.add(hemi);W3.hemi=hemi;
const sun=new THREE.DirectionalLight('#fff1d6',0.9);sun.position.set(-40,70,35);sun.castShadow=true;
sun.shadow.camera.left=-54;sun.shadow.camera.right=54;sun.shadow.camera.top=54;sun.shadow.camera.bottom=-54;sun.shadow.camera.near=10;sun.shadow.camera.far=220;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.05;
scene.add(sun);scene.add(sun.target);
const MAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0,envMapIntensity:.55});
const MATG=new THREE.MeshBasicMaterial({vertexColors:true});W3.glowMat=MATG;const MATW=new THREE.MeshBasicMaterial({vertexColors:true,color:'#8a98a6'});W3.winMat=MATW;

/* Detail-Shader: Wandfugen, Verschmutzung, Dachpatina (ohne UVs, im Weltraum) */
const NOISE='float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}';
W3.themeU={value:new THREE.Color(1,1,1)};W3.cutU={value:0};W3.modU={value:1};
MAT.onBeforeCompile=sh=>{
 sh.uniforms.uTheme=W3.themeU;sh.uniforms.uCut=W3.cutU;sh.uniforms.uMod=W3.modU;sh.uniforms.uSkyT=W3.skyU.top;sh.uniforms.uSkyH=W3.skyU.hor;sh.uniforms.uSkyG=W3.skyU.gnd;sh.uniforms.uSunD=W3.skyU.sun;sh.uniforms.uSkyK=W3.skyU.k;
 sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 _wp=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\n _wp=instanceMatrix*_wp;\n#endif\n _wp=modelMatrix*_wp; vWP=_wp.xyz; vWN=normalize(mat3(modelMatrix)*normal);');
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform vec3 uTheme;uniform float uCut;uniform float uMod;float vMetal;uniform vec3 uSkyT,uSkyH,uSkyG,uSunD;uniform float uSkyK;\n'+NOISE)
  .replace('#include <color_fragment>',`#include <color_fragment>
 {vec3 nn=normalize(vWN);float up=smoothstep(.55,.9,nn.y);float side=1.-up;
  float sy=fract(vWP.y/1.5);float seam=side*smoothstep(.05,.0,min(sy,1.-sy))*.11;
  float low=side*smoothstep(2.6,0.,vWP.y)*.24;
  float grime=vn(vec2(vWP.x+vWP.z,vWP.y)*vec2(.8,.22));float streak=side*grime*.15;
  float roof=up*(vn(vWP.xz*.22)*.55+vn(vWP.xz*1.1)*.45)*.20;
  float sat=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));vMetal=smoothstep(.16,.03,sat)*smoothstep(.25,.6,dot(diffuseColor.rgb,vec3(.33)))*.5;
  float tex=1.-seam-low-streak-roof;diffuseColor.rgb*=tex*mix(vec3(1.),uTheme,.55*side+.3*up);
  {float rn=vn(vWP.xz*1.7+vWP.y*.9)*.6+vn(vWP.xz*6.+vWP.y*3.)*.4;float lowK=smoothstep(5.,0.,vWP.y);float rust=vMetal*2.*smoothstep(.56,.8,rn)*(.35+.65*lowK)*smoothstep(.25,.7,vWP.y)*uMod;
   float lum0=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.26,.14)*(.5+lum0),clamp(rust*.6,0.,.55));
   float oil=side*smoothstep(1.1,0.,vWP.y)*smoothstep(.45,.75,vn(vWP.xz*2.3))*.28*uMod;diffuseColor.rgb*=1.-oil;
   float dust=side*smoothstep(.7,0.,vWP.y)*.16*uMod;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.38,.3),dust);}
  {float rib=side*(.5+.5*sin((vWP.x+vWP.z)*13.))*.07*uMod;float ao=side*smoothstep(1.5,0.,vWP.y)*.2*uMod;float lm=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lm),.2*uMod)*(1.-rib-ao);}
  if(uCut>.5&&up>.5&&vWP.y>5.5)discard;}`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {vec3 wn=normalize(vWN);if(uMod>.5&&abs(wn.y)<.4){float ph=(vWP.x+vWP.z)*13.;vec3 tg=normalize(vec3(-wn.z,0.,wn.x));normal=normalize(normal+ (viewMatrix*vec4(tg,0.)).xyz*cos(ph)*.18*uMod);}}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.4,vMetal*1.8);')
  .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=vMetal;')
  .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`{vec3 Vv=normalize(vViewPosition);vec3 Rw=inverseTransformDirection(reflect(-Vv,normal),viewMatrix);float yy=Rw.y;
   vec3 skc=yy>0.?mix(uSkyH,uSkyT,pow(yy,.55)):mix(uSkyH,uSkyG,pow(-yy,.45));skc+=vec3(1.,.93,.8)*pow(max(dot(Rw,uSunD),0.),90.)*1.5;
   float fr=pow(1.-clamp(dot(normal,Vv),0.,1.),4.);float sm=1.-roughnessFactor;
   outgoingLight+=skc*uSkyK*(fr*(.08+.5*sm*sm)+metalnessFactor*sm*.55*(.3+fr))*(.5+.5*clamp(normal.y*.5+.6,0.,1.))+diffuseColor.rgb*metalnessFactor*skc*uSkyK*.25;}
   gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);};
/* Umgebungsbeleuchtung (IBL-Ersatz): PMREM/Half-Float-Targets laufen nicht auf allen Geräten (im Test-Renderer fehlerhaft),
   daher analytische Himmelsreflexion im Shader (Fresnel, Rauheit, Metallanteil, Sonnenglanz). */
W3.skyU={top:{value:new THREE.Color('#78a8e0')},hor:{value:new THREE.Color('#e3ebf4')},gnd:{value:new THREE.Color('#6f7a62')},sun:{value:new THREE.Vector3(-.5,.75,.45).normalize()},k:{value:1}};
W3.initEnv=function(){};
W3.renderer=renderer;W3.scene=scene;W3.cam=cam;W3.sun=sun;W3.MAT=MAT;
/* ---------- Geometrie-Baukasten ---------- */
const GC={};
function wedgeGeo(){const p=[[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5],[-.5,1,.5],[.5,1,.5]];const T=[[1,5,2],[0,3,4],[3,2,5],[3,5,4],[0,4,5],[0,5,1],[0,1,2],[0,2,3]];const a=[];T.forEach(t=>t.forEach(i=>a.push(...p[i])));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));return g;}
function base(kind,seg,rt){const k=kind+seg+rt;if(GC[k])return GC[k];let g;if(kind==='wedge'){return GC[k]=wedgeGeo();}
 if(kind==='box'){g=new THREE.BoxGeometry(1,1,1);}else if(kind==='cyl'){g=new THREE.CylinderGeometry(rt,1,1,seg,1);}else{g=new THREE.CylinderGeometry(0,1,1,seg,1,true);}
 g.translate(0,0.5,0);g=g.toNonIndexed();return GC[k]=g;}
const _m=new M4(),_p=new V3(),_s=new V3(),_q=new Q4(),_a=new V3(),_b=new V3(),_c=new V3(),_n=new V3(),UP=new V3(0,1,0);
class MB{
 constructor(){this.vp=[];this.vn=[];this.vc=[];this.gp=[];this.gn=[];this.gc=[];this.wp=[];this.wn=[];this.wc=[];}
 _add(kind,seg,rt,x,y,z,sx,sy,sz,q,color,glow){
  const g=base(kind,seg,rt);const pos=g.attributes.position.array;
  _p.set(x,y+(this.oy||0),z);_s.set(sx,sy,sz);_m.compose(_p,q,_s);const e=_m.elements;
  const col=new THREE.Color(color);const win=glow===2,P=win?this.wp:glow?this.gp:this.vp,N=win?this.wn:glow?this.gn:this.vn,C=win?this.wc:glow?this.gc:this.vc;
  for(let i=0;i<pos.length;i+=9){
   const v=[];for(let k=0;k<3;k++){const px=pos[i+k*3],py=pos[i+k*3+1],pz=pos[i+k*3+2];v.push(e[0]*px+e[4]*py+e[8]*pz+e[12],e[1]*px+e[5]*py+e[9]*pz+e[13],e[2]*px+e[6]*py+e[10]*pz+e[14]);}
   _a.set(v[3]-v[0],v[4]-v[1],v[5]-v[2]);_b.set(v[6]-v[0],v[7]-v[1],v[8]-v[2]);_n.crossVectors(_a,_b);const l=_n.length();if(l<1e-9)continue;_n.divideScalar(l);
   for(let k=0;k<3;k++){const y=v[k*3+1];const ao=glow?1:(0.7+0.3*Math.min(1,Math.max(0,y)/4.5))*(1+0.06*_n.y);P.push(v[k*3],y,v[k*3+2]);N.push(_n.x,_n.y,_n.z);C.push(col.r*ao,col.g*ao,col.b*ao);}
  }}
 /* Box: Mitte (x,z), Boden y, Größe w×h×d, optional Drehung um Y */
 B(x,y,z,w,h,d,c,ry,glow){_q.setFromAxisAngle(UP,ry||0);this._add('box',0,0,x,y,z,w,h,d,_q,c,glow);return this;}
 C(x,y,z,r,h,c,seg,rt,glow){_q.identity();this._add('cyl',seg||10,rt===undefined?1:rt,x,y,z,r,h,r,_q,c,glow);return this;}
 K(x,y,z,r,h,c,seg){_q.identity();this._add('cone',seg||10,0,x,y,z,r,h,r,_q,c);return this;}
 /* Keil: Höhe 0 bei z=-0,5, Höhe h bei z=+0,5 (ry dreht, flip über ry+π) */
 W(x,y,z,w,h,d,c,ry){_q.setFromAxisAngle(UP,ry||0);this._add('wedge',0,0,x,y,z,w,h,d,_q,c);return this;}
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
  if(this.wp.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.wp,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.wn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.wc,3));g.computeBoundingSphere();grp.add(new THREE.Mesh(g,MATW));}
  return grp;}
}
W3.MB=MB;
/* Palette */
const COL={steel:'#9aa9bd',steelD:'#6c7a8f',steelL:'#c9d3e0',conc:'#c9ccd2',concD:'#a2a7b0',dark:'#323846',yel:'#ffc61a',blue:'#3d63b8',red:'#c4543f',wood:'#d9a85c',green:'#4fae6a',orange:'#ee9a68',purple:'#8d6cb8',white:'#f2f5f9',glass:'#8fd0f0',warm:'#ffd88a',pipeO:'#e8872f',pipeB:'#4a8dbd',rust:'#9a5a3a'};
W3.COL=COL;
/* Pseudo-Zufall (deterministisch) */
let _seed=12345;const R=()=>{_seed=(_seed*1664525+1013904223)>>>0;return _seed/4294967296;};
W3.R=R;
W3.WORLD=130;
W3.SLOTS=SLOTS;W3.POS=SLOTS;
})();
