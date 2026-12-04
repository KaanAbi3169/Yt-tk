/* ===== Navigation (Raster + A*) und Mitarbeiter (NPC) =====
   Maßstab 1 Einheit = 1 m.  Nav-Raster 0,5 m.  Sperrflächen: Zaunschutzzone, Anlagen-Hüllraum,
   Laternen, Paletten/Schilder.  Je Anlage werden Stand-/Inspektions-/Reparatur-/Reinigungspunkte abgeleitet. */
(function(){
const NX=168,NZ=144,CELL=.5,OX=-42,OZ=-36;
const blk=new Uint8Array(NX*NZ),dst=new Uint8Array(NX*NZ);
let navSig='',navVer=0;
const cx_=x=>Math.floor((x-OX)/CELL),cz_=z=>Math.floor((z-OZ)/CELL);
const wx_=c=>OX+(c+.5)*CELL,wz_=r=>OZ+(r+.5)*CELL;
const inG=(c,r)=>c>=0&&r>=0&&c<NX&&r<NZ;
function rectBlock(x0,x1,z0,z1,pad){x0-=pad;x1+=pad;z0-=pad;z1+=pad;for(let r=Math.max(0,cz_(z0));r<=Math.min(NZ-1,cz_(z1));r++)for(let c=Math.max(0,cx_(x0));c<=Math.min(NX-1,cx_(x1));c++){const x=wx_(c),z=wz_(r);if(x>=x0&&x<=x1&&z>=z0&&z<=z1)blk[r*NX+c]=1;}}
function circBlock(x,z,rad){for(let r=cz_(z-rad);r<=cz_(z+rad);r++)for(let c=cx_(x-rad);c<=cx_(x+rad);c++){if(!inG(c,r))continue;const dx=wx_(c)-x,dz=wz_(r)-z;if(dx*dx+dz*dz<=rad*rad)blk[r*NX+c]=1;}}
function unitRect(i){const u=S.u[i],f=W3.fits&&W3.fits[i];if(!u||u.stored||u.slot==null)return null;const p=W3.posOf(i);
 if(f&&f.slot===u.slot){const pd=W3.FP.padHalf+.3;return {x0:Math.min(p[0]+f.x0,p[0]-pd),x1:Math.max(p[0]+f.x1,p[0]+pd),z0:Math.min(p[1]+f.z0,p[1]-pd),z1:Math.max(p[1]+f.z1,p[1]+pd),p};}
 return null;}
function navSignature(){let s=(W3.lampSpots?W3.lampSpots.length:0)+'|';for(let i=0;i<S.u.length;i++){const r=unitRect(i);if(r)s+=i+':'+r.x0.toFixed(1)+','+r.x1.toFixed(1)+','+r.z0.toFixed(1)+','+r.z1.toFixed(1)+';';}s+=(W3.beltPolys||[]).map(pl=>pl.map(q=>q[0].toFixed(0)+','+q[1].toFixed(0)).join('>')).join('|');return s;}
function rebuildNav(){
 blk.fill(0);const fx=W3.SCALE.fenceX-W3.FP.fenceClear,fz=W3.SCALE.fenceZ-W3.FP.fenceClear;
 for(let r=0;r<NZ;r++)for(let c=0;c<NX;c++){const x=wx_(c),z=wz_(r);if(Math.abs(x)>fx||Math.abs(z)>fz)blk[r*NX+c]=1;}
 for(let i=0;i<S.u.length;i++){const R=unitRect(i);if(R)rectBlock(R.x0,R.x1,R.z0,R.z1,.3);}
 (W3.beltPolys||[]).forEach(pl=>{for(let k=1;k<pl.length;k++){const a=pl[k-1],b=pl[k];rectBlock(Math.min(a[0],b[0]),Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[1],b[1]),.85);}});
 // Werkhof-Details: Paletten, Schilder, Laternen
 rectBlock(-30.7,-14.4,-31.4,-28.4,.2);circBlock(36,-30,.5);circBlock(-37,-30,.5);
 (W3.lampSpots||[]).forEach(l=>{if(Math.abs(l[0])<40&&Math.abs(l[1])<33)circBlock(l[0],l[1],.45);});
 // Abstandsfeld (Zellen bis zum nächsten Hindernis, max 6)
 const q=[];dst.fill(6);for(let k=0;k<blk.length;k++)if(blk[k]){dst[k]=0;q.push(k);}
 for(let h=0;h<q.length;h++){const k=q[h],c=k%NX,r=(k/NX)|0,d=dst[k]+1;if(d>5)continue;
  for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const c2=c+dc,r2=r+dr;if(!inG(c2,r2))continue;const k2=r2*NX+c2;if(dst[k2]>d){dst[k2]=d;q.push(k2);}}}
 navVer++;buildService();}
const free=(x,z,m)=>{const c=cx_(x),r=cz_(z);return inG(c,r)&&!blk[r*NX+c]&&dst[r*NX+c]>=(m||1);};
function nearestFree(x,z,m,maxR){const c0=cx_(x),r0=cz_(z);let best=null,bd=1e9;
 for(let R=0;R<=(maxR||24);R++){for(let r=r0-R;r<=r0+R;r++)for(let c=c0-R;c<=c0+R;c++){if(Math.max(Math.abs(c-c0),Math.abs(r-r0))!==R||!inG(c,r))continue;const k=r*NX+c;if(blk[k]||dst[k]<(m||1))continue;const d=(c-c0)*(c-c0)+(r-r0)*(r-r0);if(d<bd){bd=d;best=[wx_(c),wz_(r)];}}if(best)return best;}
 return null;}
/* ---- A* ---- */
const G=new Float32Array(NX*NZ),PA=new Int32Array(NX*NZ),ST=new Int32Array(NX*NZ);let stamp=0;
const heap=[];const hp=(k)=>{heap.push(k);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(F[heap[p]]<=F[heap[i]])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
const F=new Float32Array(NX*NZ);
function hpop(){const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let l=i*2+1,r=l+1,m=i;if(l<heap.length&&F[heap[l]]<F[heap[m]])m=l;if(r<heap.length&&F[heap[r]]<F[heap[m]])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top;}
function los(x0,z0,x1,z1){const d=Math.hypot(x1-x0,z1-z0),n=Math.ceil(d/.2);for(let k=0;k<=n;k++){const t=n?k/n:0;if(!free(x0+(x1-x0)*t,z0+(z1-z0)*t,1))return false;}return true;}
function findPath(ax,az,bx,bz){
 const sa=nearestFree(ax,az,1,6),sb=nearestFree(bx,bz,1,6);if(!sa||!sb)return null;
 const s=cz_(sa[1])*NX+cx_(sa[0]),t=cz_(sb[1])*NX+cx_(sb[0]);const tc=t%NX,tr=(t/NX)|0;
 stamp++;heap.length=0;G[s]=0;PA[s]=-1;ST[s]=stamp;F[s]=Math.hypot(tc-s%NX,tr-((s/NX)|0));hp(s);let guard=0;
 while(heap.length&&guard++<40000){const k=hpop();if(k===t)break;const c=k%NX,r=(k/NX)|0;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dc&&!dr)continue;const c2=c+dc,r2=r+dr;if(!inG(c2,r2))continue;const k2=r2*NX+c2;if(blk[k2])continue;
   if(dc&&dr&&(blk[r*NX+c2]||blk[r2*NX+c]))continue;
   const pen=dst[k2]<4?(4-dst[k2])*.5:0;const g=G[k]+(dc&&dr?1.414:1)*(1+pen)*(W3.inWalk&&W3.inWalk(wx_(c2),wz_(r2))?.7:1);
   if(ST[k2]!==stamp||g<G[k2]){ST[k2]=stamp;G[k2]=g;PA[k2]=k;F[k2]=g+Math.hypot(tc-c2,tr-r2);hp(k2);}}}
 if(ST[t]!==stamp)return null;
 const cells=[];for(let k=t;k>=0;k=PA[k])cells.push([wx_(k%NX),wz_((k/NX)|0)]);cells.reverse();
 // Pfadglättung (Sichtlinie)
 const out=[cells[0]];let i=0;while(i<cells.length-1){let j=cells.length-1;while(j>i+1&&!los(cells[i][0],cells[i][1],cells[j][0],cells[j][1]))j--;out.push(cells[j]);i=j;}
 out.shift();out.push([bx,bz]);if(!free(bx,bz,1))out[out.length-1]=[sb[0],sb[1]];return out;}
/* ---- Service-Punkte je Anlage ---- */
const SERVICE={};W3.service=SERVICE;
function buildService(){for(const k in SERVICE)delete SERVICE[k];
 for(let i=0;i<S.u.length;i++){const R=unitRect(i);if(!R)continue;const o=.9,cxm=(R.x0+R.x1)/2,czm=(R.z0+R.z1)/2;
  const mk=(x,z)=>{const nx=Math.max(R.x0,Math.min(R.x1,x)),nz=Math.max(R.z0,Math.min(R.z1,z));return {x,z,yaw:Math.atan2(nx-x,nz-z)};};
  const side=(name,pts)=>pts.map(q=>mk(q[0],q[1])).filter(q=>free(q.x,q.z,2));
  const along=(a,b,st)=>{const r=[];for(let v=a;v<=b+1e-6;v+=st)r.push(v);return r;};
  const xs=along(R.x0+.8,R.x1-.8,1.1),zs=along(R.z0+.8,R.z1-.8,1.1);
  const S_=side('S',xs.map(x=>[x,R.z1+o])),N_=side('N',xs.map(x=>[x,R.z0-o])),E_=side('E',zs.map(z=>[R.x1+o,z])),W_=side('W',zs.map(z=>[R.x0-o,z]));
  const byC=(a,c,ax)=>a.slice().sort((p,q)=>Math.abs(p[ax]-c)-Math.abs(q[ax]-c));
  let stand=byC(S_,cxm,'x'),insp=byC(E_,czm,'z').concat(byC(W_,czm,'z')),rep=E_.slice().sort((p,q)=>q.z-p.z).concat(S_.slice().sort((p,q)=>q.x-p.x)),clean=N_.concat(W_,E_,S_);
  const all=[].concat(S_,N_,E_,W_);
  if(!all.length){const f=nearestFree(cxm,czm,2,20);if(f)all.push(mk(f[0],f[1]));}
  if(!stand.length)stand=all.slice();if(!insp.length)insp=all.slice();if(!rep.length)rep=all.slice();if(!clean.length)clean=all.slice();
  SERVICE[i]={rect:R,stand,inspect:insp,repair:rep,clean,entry:stand[0]||all[0]||null};}}
let _pa=null;const pick=(a,k)=>{if(!a||!a.length)return null;for(let j=0;j<a.length;j++){const q=a[((k||0)+j)%a.length];if(!_pa||!taken(_pa,q))return q;}return a[(k||0)%a.length];};

/* ---- Modelle ---- */
const ROLE={
 operator:{vest:'#ff8a1f',helmet:'#fbf0cc',shirt:'#56627a',pants:'#3d4f7a',glove:'#e6bd2a'},
 electrician:{vest:'#2f6fe0',helmet:'#2f6fe0',shirt:'#2a4f8a',pants:'#35508a',glove:'#c23030',noVest:1},
 mechanic:{vest:'#e8872a',helmet:'#f2c12a',shirt:'#c76a1c',pants:'#d0701c',glove:'#2a2d34',noVest:1},
 technologist:{vest:'#3fb85a',helmet:'#fbf0cc',shirt:'#f4ebd0',pants:'#56627a',glove:'#d8d8d0'},
 lab:{vest:'#f6edd0',helmet:null,shirt:'#f6edd0',pants:'#4a5160',glove:'#4fa6d8',coat:1},
 lead:{vest:'#f2c12a',helmet:'#c8372d',shirt:'#f4ebd0',pants:'#2f3544',glove:'#2a2d34'},
 seller:{vest:'#e04040',helmet:'#fbf0cc',shirt:'#5a86c0',pants:'#46506a',glove:'#2a2d34'}};
const SK=['#e0b890','#c99a72','#f0cfae','#a8774f'];
const HAIR=['#2a1f18','#4a3524','#8a6a3a','#b8a070','#1c1c20','#6a3a24','#9a9a9a'];
/* --- Körper (Torso, Weste, Helm, Gesichtsdetails, Requisiten); Haut/Haar in eigenen Meshes, Arme/Beine getrennt animiert --- */
function bodyGeo(role,P){const o=new W3.OB();const dk='#2a2d34',wh='#f4f1e4';
 o.ell(0,.92,0,.185,.12,.115,P.pants);                                   // Becken
 o.tcyl(0,.86,0,.186,.2,.07,'#3a3026',{ex:1,ez:.62,s:10});o.box(0,.875,.118,.06,.04,.015,'#b9a24a');   // Gürtel + Schnalle
 if(P.coat){o.tcyl(0,.62,0,.215,.19,.5,P.shirt,{ex:1,ez:.62,s:10});o.tcyl(0,1.1,0,.19,.205,.22,P.shirt,{ex:1,ez:.64,s:10});o.ell(0,1.3,0,.215,.17,.125,P.shirt);
  o.box(0,.64,.131,.014,.7,.008,'#cfd6dc');o.box(.1,1.2,.133,.07,.06,.006,'#5a98c8');o.ell(.17,.84,.12,.07,.045,.015,P.shirt);}
 else{o.tcyl(0,.9,0,.19,.205,.3,P.shirt,{ex:1,ez:.62,s:10});o.ell(0,1.3,0,.215,.165,.125,P.shirt);}
 o.ell(-.24,1.4,0,.072,.062,.075,P.shirt);o.ell(.24,1.4,0,.072,.062,.075,P.shirt);o.tcyl(0,1.38,0,.1,.085,.07,P.shirt,{ex:1.2,ez:.9});   // Schultern, Kragen
 if(!P.coat&&!P.noVest){o.tcyl(0,.9,0,.198,.212,.3,P.vest,{ex:1,ez:.65,s:10});o.ell(0,1.3,0,.224,.148,.133,P.vest,{shade:1});
  for(const y of [1.07,1.25])o.tcyl(0,y,0,.2,.205,.045,wh,{ex:1,ez:.67,s:10});                                  // Reflexstreifen
  for(const sx of [-.095,.095]){o.box(sx,.98,.134,.045,.4,.01,wh);o.box(sx,.98,-.134,.045,.4,.01,wh);}}
 if(P.noVest){for(const y of [.78,1.2])o.tcyl(0,y,0,.204,.208,.04,'#e6e6dc',{ex:1,ez:.64,s:10});o.box(0,.96,.126,.05,.03,.008,dk);}
 // Gesicht (dunkle Details; Hautflächen im Kopf-Mesh)
 for(const sx of [-1,1]){o.ell(sx*.04,1.605,.092,.012,.009,.008,'#241d1a',{s:6,t:4});o.box(sx*.043,1.636,.088,.038,.007,.01,'#3a2a20');}
 o.box(0,1.54,.094,.05,.008,.006,'#8a5a4a');
 if(P.helmet){o.hemi(0,1.665,0,.127,.115,.14,P.helmet,{s:12,t:6});o.tcyl(0,1.645,0,.13,.128,.03,P.helmet,{ex:1,ez:1.08});o.ell(0,1.675,.115,.13,.01,.075,P.helmet,{s:10,t:3});   // Schale, Rand, Schirm
   o.ell(0,1.765,-.005,.02,.012,.1,P.helmet,{s:6,t:4,shade:.92});o.box(0,1.625,-.125,.2,.04,.025,dk);}                    // Kamm, Nackenband
 else{o.box(0,1.6,.098,.17,.03,.012,'#9fd0e0');}                                                                  // Schutzbrille (Labor)
 if(role==='operator'){o.box(.19,1.32,.125,.045,.09,.035,'#1c1f26');o.box(.2,1.4,.125,.01,.07,.01,'#1c1f26');}
 if(role==='electrician'){o.box(.22,.72,0,.09,.16,.12,'#5a4a34');o.box(.245,.86,0,.025,.12,.025,'#c23030');o.box(-.22,.77,0,.05,.12,.1,'#3a3026');}
 if(role==='mechanic'){o.tcyl(-.235,.6,-.02,.022,.022,.34,'#9aa0aa',{s:6});o.ell(-.235,.95,-.02,.04,.04,.025,'#9aa0aa',{s:6,t:4});o.box(.22,.72,0,.1,.14,.12,'#3a3026');}
 if(role==='technologist'){o.box(0,1.08,.13,.19,.14,.018,'#2a2f3a');o.box(0,1.095,.141,.165,.11,.008,'#6fb0d8');}
 if(role==='seller'){o.box(.04,.96,.133,.16,.22,.016,'#8a6a3a');o.box(.04,.98,.143,.135,.17,.008,'#f0ede0');}
 if(role==='lab'){o.box(0,1.16,.134,.05,.1,.008,'#cfe0ea');}
 return o.geometry();}
function legGeo(P,role){const o=new W3.OB();
 o.tcyl(0,-.46,0,.068,.088,.46,P.pants,{s:9});o.ell(0,-.47,.012,.07,.062,.074,P.pants,{s:8,t:6});o.tcyl(0,-.89,0,.052,.068,.43,P.pants,{s:9});
 o.tcyl(0,-.9,0,.056,.054,.05,P.pants,{s:9,shade:.85});                                                              // Hosensaum
 o.ell(0,-.885,.052,.066,.05,.118,'#1f1f24',{s:9,t:6});o.box(0,-.93,.04,.14,.04,.27,'#3a3a42');o.ell(0,-.83,.07,.052,.025,.05,'#2f2f36',{s:7,t:4});   // Stiefel, Sohle, Kappe
 if(role==='mechanic'){o.ell(0,-.57,.07,.07,.07,.03,'#2a2d34',{s:8,t:5});for(const y of [-.8,-.42])o.tcyl(0,y,0,.07,.071,.035,'#e6e6dc',{s:9});}
 if(role==='electrician')o.tcyl(0,-.8,0,.06,.06,.035,'#e6e6dc',{s:9});
 return o.geometry();}
function armGeo(P,role){const o=new W3.OB();const sl=P.shirt;
 o.ell(0,-.04,0,.07,.075,.07,P.coat?P.shirt:(P.noVest?P.shirt:P.vest),{s:9,t:6});
 o.tcyl(0,-.33,0,.046,.064,.3,sl,{s:8});o.ell(0,-.325,0,.052,.05,.052,sl,{s:8,t:6});o.tcyl(0,-.6,.008,.036,.05,.27,sl,{s:8});
 o.tcyl(0,-.62,.008,.04,.04,.04,'#e6e6dc',{s:8,shade:.9});                                                          // Manschette
 o.ell(0,-.675,.012,.05,.062,.044,P.glove,{s:8,t:6});o.ell(0,-.665,.06,.017,.03,.022,P.glove,{s:6,t:4});          // Hand + Daumen
 return o.geometry();}
function headGeo(w){const o=new W3.OB();
 o.tcyl(0,1.43,0,.05,.046,.09,w,{s:8});                                                                              // Hals
 o.ell(0,1.585,0,.092,.108,.1,w,{s:12,t:8});o.ell(0,1.54,.026,.07,.062,.066,w,{s:10,t:6});                           // Schädel + Kiefer
 for(const sx of [-1,1])o.ell(sx*.095,1.585,0,.014,.028,.02,w,{s:6,t:5});                                           // Ohren
 o.ell(0,1.572,.098,.016,.022,.022,w,{s:6,t:5});                                                                     // Nase
 return o.geometry();}
function hairGeo(w){const o=new W3.OB();o.hemi(0,1.6,-.012,.1,.105,.108,w,{s:10,t:5});o.ell(0,1.585,-.055,.095,.075,.06,w,{s:9,t:6});return o.geometry();}
let HEADS=[],HAIRS=[],BOXM=null;const NPCM={};let built=false,blob=null;
const CAP=14;
function buildMeshes(){if(built)return;built=true;const sc=W3.scene;
 for(const role in ROLE){const P=ROLE[role];const mk=(g,n)=>{const im=new THREE.InstancedMesh(g,W3.MAT,n);im.frustumCulled=false;im.count=0;im.castShadow=false;sc.add(im);return im;};
  NPCM[role]={body:mk(bodyGeo(role,P),CAP),leg:mk(legGeo(P,role),CAP*2),arm:mk(armGeo(P,role),CAP*2)};}
 {const mk2=g=>{const im=new THREE.InstancedMesh(g,W3.MAT,24);im.frustumCulled=false;im.castShadow=false;im.count=0;sc.add(im);return im;};HEADS=SK.map(c=>mk2(headGeo(c)));HAIRS=HAIR.map(c=>mk2(hairGeo(c)));}
 {const mb=new W3.MB();mb.B(-.16,0,-.13,.32,.22,.26,'#b58a55');mb.B(-.165,.1,-.0,.33,.02,.03,'#e8dcc0');BOXM=new THREE.InstancedMesh(mb.mesh().children[0].geometry,W3.MAT,24);BOXM.frustumCulled=false;BOXM.count=0;BOXM.castShadow=false;sc.add(BOXM);}
 W3.buildWalkways&&W3.buildWalkways();
 const bg=new THREE.CircleGeometry(.42,14);bg.rotateX(-Math.PI/2);
 blob=new THREE.InstancedMesh(bg,new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.26,depthWrite:false}),64);blob.frustumCulled=false;blob.count=0;blob.renderOrder=2;sc.add(blob);}
/* ---- Agenten ---- */
const agents=[];let rosterSig='',clock=0,rosterT=9;
const _M=new THREE.Matrix4(),_B=new THREE.Matrix4(),_U=new THREE.Matrix4(),_T=new THREE.Matrix4(),_R=new THREE.Matrix4(),_P=new THREE.Matrix4(),_Q=new THREE.Matrix4();
const _S=new THREE.Vector3(),_Z=new THREE.Quaternion(),_V=new THREE.Vector3(),_E=new THREE.Euler();
const rnd=(a,b)=>a+Math.random()*(b-a);
function onDuty(e){return e&&!(e.absent>0)&&e.unit!==-2&&shiftOf(e)===curShift();}
function mkAgent(role,unit,key,staffRef){const a={key,role,unit,x:0,z:0,yaw:0,mode:'idle',ph:Math.random()*6,path:null,pi:0,timer:rnd(.5,3),step:0,sc:rnd(.95,1.06),wd:rnd(.92,1.1),si:(Math.random()*SK.length)|0,hi:(Math.random()*HAIR.length)|0,spd:rnd(1.25,1.5),carry:false,tmp:false,leave:false,place:null,e:staffRef};return a;}
function spawnAt(a,pt){const f=pt&&nearestFree(pt.x!==undefined?pt.x:pt[0],pt.z!==undefined?pt.z:pt[1],2,30);if(f){a.x=f[0];a.z=f[1];}else{a.x=0;a.z=0;}}
function rebuildRoster(){
 const want=[];S.staff.forEach((e,idx)=>{if(!onDuty(e))return;want.push([e.role,e.unit,e.id||('s'+idx),e]);});
 const keep=new Set();const cap=40;
 want.slice(0,cap).forEach(w=>{const key='s'+w[2];keep.add(key);let a=agents.find(q=>q.key===key);
  if(!a){a=mkAgent(w[0],w[1],key,w[3]);spawnRole(a);agents.push(a);}a.unit=w[1];a.e=w[3];a.role=w[0];});
 if(keep.size>=6){keep.add('lead');if(!agents.some(q=>q.key==='lead')){const a=mkAgent('lead',-1,'lead',null);spawnRole(a);agents.push(a);}}
 for(let i=agents.length-1;i>=0;i--){const a=agents[i];if(a.tmp)continue;if(!keep.has(a.key))agents.splice(i,1);}}
function spawnRole(a){_pa=a;const sv=SERVICE[a.unit];if(a.role==='operator'&&sv&&a.unit>=0){const p=pick(sv.stand,0)||sv.entry;if(p){a.x=p.x;a.z=p.z;a.yaw=p.yaw;a.place=p;a.mode='control';a.timer=rnd(4,12);return;}}
 const ids=builtIds();const i=ids.length?ids[(Math.random()*ids.length)|0]:-1;const s2=SERVICE[i];const p=s2&&pick(s2.stand,1);if(p){a.x=p.x;a.z=p.z;a.yaw=p.yaw;a.place=p;}else spawnAt(a,[0,0]);a.timer=rnd(.5,3);}
function builtIds(){const r=[];for(const i in SERVICE){if(S.u[i]&&!S.u[i].stored)r.push(+i);}return r;}
function taken(a,pt){return agents.some(q=>q!==a&&((q.place&&q.mode!=='walk'&&Math.hypot(q.place.x-pt.x,q.place.z-pt.z)<1.0)||(q.next&&Math.hypot(q.next.pt.x-pt.x,q.next.pt.z-pt.z)<1.0)));}
function goTo(a,pt,mode,dur){if(!pt)return false;const p=findPath(a.x,a.z,pt.x,pt.z);if(!p){a.mode='idle';a.timer=rnd(2,4);a.path=null;return false;}a.path=p;a.pi=0;a.next={pt,mode,dur};a.mode='walk';return true;}
function arrive(a){const n=a.next;a.path=null;if(n){a.place=n.pt;a.mode=n.mode;a.timer=n.dur;}else{a.mode='idle';a.timer=2;}a.next=null;}
const OPCYCLE=['control','inspect','control','clean'];
function think(a){_pa=a;
 const sv=SERVICE[a.unit];
 if(a.leave){a.dead=true;return;}
 if(a.tmp){const u=S.u[a.unit];if(!u||!u.br||!u.rw||u.waitPart||u.stored){a.leave=true;if(a.home)goTo(a,a.home,'idle',1);else a.dead=true;return;}
  const rp=sv&&pick(sv.repair,0);if(rp&&(Math.hypot(a.x-rp.x,a.z-rp.z)>.6))goTo(a,rp,'repair',999);else{a.mode='repair';a.timer=4;}return;}
 if(a.role==='operator'){
  if(!sv||a.unit<0){patrol(a);return;}
  a.step=(a.step+1)%4;const m=OPCYCLE[a.step];
  const pts=m==='control'?sv.stand:m==='inspect'?sv.inspect:sv.clean;const p=pick(pts,m==='clean'?(Math.random()*4)|0:0)||sv.entry;
  const dur=m==='control'?rnd(9,16):rnd(5,9);
  goTo(a,p,m,dur);return;}
 patrol(a);}
function patrol(a){const ids=builtIds();if(!ids.length){a.mode='idle';a.timer=3;return;}
 let i=a.unit>=0&&SERVICE[a.unit]&&Math.random()<.5?a.unit:ids[(Math.random()*ids.length)|0];const sv=SERVICE[i];if(!sv){a.timer=2;return;}
 let pts,mode,dur;
 switch(a.role){
  case 'mechanic':pts=Math.random()<.5?sv.repair:sv.inspect;mode=Math.random()<.5?'repair':'inspect';dur=rnd(6,10);break;
  case 'lead':pts=Math.random()<.5?sv.stand:sv.inspect;mode='inspect';dur=rnd(5,9);break;
  case 'electrician':pts=sv.inspect;mode='inspect';dur=rnd(7,12);break;
  case 'technologist':pts=sv.stand;mode='inspect';dur=rnd(7,12);break;
  case 'lab':pts=sv.inspect;mode='inspect';dur=rnd(5,9);break;
  case 'seller':pts=sv.stand;mode='inspect';dur=rnd(4,8);break;
  default:pts=sv.stand;mode='control';dur=rnd(6,10);}
 a.carry=a.role==='lab'||a.role==='seller';
 goTo(a,pick(pts,(Math.random()*5)|0)||sv.entry,mode,dur);}
function tempMechanics(){
 for(let i=0;i<S.u.length&&agents.filter(q=>q.tmp).length<6;i++){const u=S.u[i];if(!u||u.stored||!u.br||!u.rw||u.waitPart||!SERVICE[i])continue;
  if(agents.some(q=>q.tmp&&q.unit===i))continue;const a=mkAgent('mechanic',i,'tmp'+i,null);a.tmp=true;const sv=SERVICE[i];const home=nearestFree(36.5,sv.rect.p[1],2,30);a.home=home?{x:home[0],z:home[1]}:null;
  if(a.home){a.x=a.home.x;a.z=a.home.z;}else spawnAt(a,sv.entry);a.timer=.1;agents.push(a);}}
/* ---- Pose ---- */
const P_={};
function pose(a,dt){const ph=a.ph,m=a.mode,w=Math.sin(ph),c=Math.sin(ph*.5);P_.y=0;P_.pit=0;P_.yaw=0;P_.l=0;P_.r=0;P_.al=0;P_.ar=0;
 const t=clock+a.key.length*1.7;
 switch(m){
  case 'walk':P_.l=.62*w;P_.r=-.62*w;if(a.carry){P_.al=P_.ar=-1.1;}else{P_.al=-.5*w;P_.ar=.5*w;}P_.y=Math.abs(w)*.035;P_.pit=.04;break;
  case 'control':P_.ar=-1.05+Math.sin(t*2.3)*.22;P_.al=-.3+Math.sin(t*.9)*.08;P_.yaw=Math.sin(t*.5)*.18;P_.pit=.05;break;
  case 'inspect':P_.ar=-1.25;P_.al=-.15;P_.pit=.12+Math.sin(t*.8)*.04;P_.yaw=Math.sin(t*.45)*.45;break;
  case 'clean':P_.pit=.28;P_.ar=-.85+Math.sin(t*5)*.45;P_.al=-.85-Math.sin(t*5)*.45;P_.yaw=Math.sin(t*2.5)*.3;P_.y=-.02;P_.l=.1;P_.r=-.1;break;
  case 'repair':P_.pit=.34;P_.y=-.1;P_.l=.5;P_.r=-.2;P_.ar=-1.0+Math.sin(t*11)*.7;P_.al=-1.05;P_.yaw=Math.sin(t*3)*.12;break;
  default:P_.al=Math.sin(t*1.1)*.05;P_.ar=-Math.sin(t*1.1)*.05;P_.y=Math.sin(t*1.3)*.004;P_.yaw=Math.sin(t*.35)*.3;}
 return P_;}
const _ax=new THREE.Vector3(1,0,0),_ay=new THREE.Vector3(0,1,0);
const rx=(m,a)=>{_Z.setFromAxisAngle(_ax,a);m.makeRotationFromQuaternion(_Z);return m;};
function setInst(im,j,M){im.setMatrixAt(j,M);}
function draw(){const cnt={};for(const r in NPCM){cnt[r]=0;}let nb=0,bc=0;const hc=HEADS.map(()=>0),hr=HAIRS.map(()=>0);
 const vis=W3.CS.zoom>.95;
 agents.forEach(a=>{const N=NPCM[a.role];if(!N)return;const G3=modelFor(a);if(G3){drawModel(a,G3,vis);if(nb<64){_V.set(a.x,.03,a.z);_Z.identity();_S.set(a.sc,1,a.sc);_P.compose(_V,_Z,_S);blob.setMatrixAt(nb++,_P);}return;}const j=cnt[a.role];if(j>=CAP)return;cnt[a.role]++;const p=pose(a);
  _Z.setFromAxisAngle(_ay,a.yaw+P_.yaw);_V.set(a.x,P_.y,a.z);_S.set(a.sc*a.wd,a.sc,a.sc*a.wd);_B.compose(_V,_Z,_S);
  // Oberkörper: Neigung um die Hüfte
  _T.makeTranslation(0,.9,0);_U.copy(_B).multiply(_T).multiply(rx(_R,p.pit));_T.makeTranslation(0,-.9,0);_U.multiply(_T);
  N.body.setMatrixAt(j,_U);if(hc[a.si]<24){HEADS[a.si].setMatrixAt(hc[a.si]++,_U);}if(hr[a.hi]<24){HAIRS[a.hi].setMatrixAt(hr[a.hi]++,_U);}
  _Z.setFromAxisAngle(_ay,a.yaw);_V.set(a.x,0,a.z);const B0=_Q.compose(_V,_Z,_S);
  for(let s=0;s<2;s++){const sx=s?1:-1;
   _T.makeTranslation(sx*.1,.92+P_.y*0,0);_M.copy(B0).multiply(_T).multiply(rx(_R,s?p.r:p.l));N.leg.setMatrixAt(j*2+s,_M);
   _T.makeTranslation(sx*.28,1.42,0);_M.copy(_U).multiply(_T).multiply(rx(_R,s?p.ar:p.al));N.arm.setMatrixAt(j*2+s,_M);}
  if(a.carry&&a.mode==='walk'&&bc<24){_T.makeTranslation(0,.95,.34);_M.copy(_U).multiply(_T);BOXM.setMatrixAt(bc++,_M);}
  if(nb<64){_V.set(a.x,.03,a.z);_Z.identity();_S.set(a.sc,1,a.sc);_P.compose(_V,_Z,_S);blob.setMatrixAt(nb++,_P);}});
 for(const r in NPCM){const N=NPCM[r];N.body.count=cnt[r];N.leg.count=cnt[r]*2;N.arm.count=cnt[r]*2;
  for(const k of ['body','leg','arm']){N[k].visible=vis;N[k].instanceMatrix.needsUpdate=true;}}
 HEADS.forEach((m,k)=>{m.count=hc[k];m.visible=vis;m.instanceMatrix.needsUpdate=true;});HAIRS.forEach((m,k)=>{m.count=hr[k];m.visible=vis;m.instanceMatrix.needsUpdate=true;});
 BOXM.count=bc;BOXM.visible=vis;BOXM.instanceMatrix.needsUpdate=true;
 cleanModels();
 blob.count=nb;blob.visible=vis;blob.instanceMatrix.needsUpdate=true;}
/* ---- optionale GLB-Figuren (models/worker*.glb) ---- */
const _mset=new Set();let lastDt=.016;
const CLIPRX={walk:/walk|run/i,idle:/idle|stand/i,control:/work|use|interact|idle/i,inspect:/inspect|look|check|idle/i,clean:/clean|sweep|work|idle/i,repair:/repair|hammer|work|attack|idle/i};
function modelFor(a){return W3.glb&&(W3.glb['worker_'+a.role]||W3.glb.worker)||null;}
const _mv=new THREE.Vector3();
function measureModel(root){root.updateMatrixWorld(true);let y0=1e9,y1=-1e9;root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;const pa=o.geometry.attributes.position,st=Math.max(1,Math.floor(pa.count/800));
  if(o.isSkinnedMesh){o.skeleton.update();for(let i=0;i<pa.count;i+=st){o.boneTransform(i,_mv.fromBufferAttribute(pa,i));_mv.applyMatrix4(o.matrixWorld);y0=Math.min(y0,_mv.y);y1=Math.max(y1,_mv.y);}}
  else for(let i=0;i<pa.count;i+=st){_mv.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);y0=Math.min(y0,_mv.y);y1=Math.max(y1,_mv.y);}});
 const h=y1-y0;return {s:h>.01?1.8/h:1,y0:isFinite(y0)?y0:0};}
/* Figur-Klon freigeben: nur EIGENE Teile (geklonte Materialien, Skelett-Textur); Geometrie/Texturen gehören dem GLB und bleiben */
function freeModel(a){const m=a.mdl;if(!m)return;W3.scene.remove(m.grp);try{m.mixer.stopAllAction();m.mixer.uncacheRoot(m.grp.children[0]);}catch(e){}
 m.grp.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton)o.skeleton.dispose();if(o.isMesh&&o.material&&!W3.isShared(o.material))o.material.dispose();});a.mdl=null;}
function ensureModel(a,g){if(a.mdl&&a.mdlSrc===g)return a.mdl;if(a.mdl)freeModel(a);
 const root=THREE.SkeletonUtils.clone(g.scene),grp=new THREE.Group();grp.add(root);
 if(!g.userData.fit){g.userData.fit=measureModel(root);}const ft=g.userData.fit;root.scale.multiplyScalar(ft.s);root.position.y=-ft.y0*ft.s;
 {const P=ROLE[a.role]||ROLE.operator;const sk=SK[(a.id|0)%SK.length];   // Materialien je Rolle einfärben (nach Materialname)
 const C={MI_Superhero_Male:sk,M_jacket:new THREE.Color(P.shirt).lerp(new THREE.Color('#4a4f55'),.45),M_pants:P.pants,M_boot:'#2b2b2b',M_glove:P.glove,M_vest:P.noVest?P.shirt:P.vest,M_stripe:P.noVest?P.shirt:'#e8ecef',M_helmet:P.helmet,MI_Hair_1:'#3a2a1e'};
 root.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.material=o.material.clone();const c=C[o.material.name];if(c){o.material.map=null;o.material.color.set(c);}
  o.material.emissive=new THREE.Color(o.material.color);o.material.emissiveIntensity=/Superhero|Hair|Eyes/.test(o.material.name)?.08:.2;o.material.needsUpdate=true;});}
 const mixer=new THREE.AnimationMixer(root),acts={};(g.animations||[]).forEach(c=>{acts[c.name]=mixer.clipAction(c);});
 a.mdl={grp,mixer,acts,cur:null};a.mdlSrc=g;W3.scene.add(grp);_mset.add(a);return a.mdl;}
function pickClip(m,mode,carry){const names=Object.keys(m.acts);if(mode==='walk'&&carry){const c=names.find(n=>/carry/i.test(n));if(c)return c;}
 const rx=CLIPRX[mode]||CLIPRX.idle;for(const n of names)if(rx.test(n))return n;return names[0]||null;}
function drawModel(a,g,vis){const m=ensureModel(a,g);m.grp.visible=vis;m.grp.position.set(a.x,0,a.z);m.grp.rotation.y=a.yaw;m.grp.scale.set(a.wd*a.sc,a.sc,a.wd*a.sc);
 const want=pickClip(m,a.mode,a.carry);if(want&&want!==m.cur){const nx=m.acts[want];nx.reset().play();if(m.cur&&m.acts[m.cur])m.acts[m.cur].crossFadeTo(nx,.25,false);m.cur=want;}
 m.mixer.update(lastDt);}
function cleanModels(){for(const a of _mset){if(!agents.includes(a)||!modelFor(a)){freeModel(a);_mset.delete(a);}}}
/* ---- Update ---- */
let mechCount=0;
W3.npcUpdate=function(dt){
 dt=Math.min(dt,.1);clock+=dt;lastDt=dt;buildMeshes();
 const sg=navSignature();if(sg!==navSig){navSig=sg;rebuildNav();agents.forEach(a=>{a.path=null;a.mode='idle';a.timer=.2;if(!free(a.x,a.z,1)){const f=nearestFree(a.x,a.z,1,30);if(f){a.x=f[0];a.z=f[1];}}});}
 rosterT+=dt;if(rosterT>1){rosterT=0;rebuildRoster();tempMechanics();}
 mechCount=0;
 for(let i=agents.length-1;i>=0;i--){const a=agents[i];if(a.dead){agents.splice(i,1);continue;}
  a.ph+=dt*(a.mode==='walk'?5.9:1);
  if(a.mode==='walk'&&a.path){const t=a.path[a.pi];if(!t){arrive(a);}else{const dx=t[0]-a.x,dz=t[1]-a.z,d=Math.hypot(dx,dz),st=a.spd*dt;
    if(d<=st+.02){a.x=t[0];a.z=t[1];a.pi++;}else{let ux=dx/d,uz=dz/d;for(const q of agents){if(q===a)continue;const ex=a.x-q.x,ez=a.z-q.z,ed=Math.hypot(ex,ez);if(ed>0&&ed<.7){const w=(.7-ed)/.7;ux+=ex/ed*w*1.2;uz+=ez/ed*w*1.2;}}const ul=Math.hypot(ux,uz)||1;const nx=a.x+ux/ul*st,nz=a.z+uz/ul*st;if(free(nx,nz,1)){a.x=nx;a.z=nz;}else{const fx=a.x+dx/d*st,fz=a.z+dz/d*st;if(free(fx,fz,0)){a.x=fx;a.z=fz;}else{a.path=null;a.mode='idle';a.timer=.3;}}const ty=Math.atan2(dx,dz);let dy=ty-a.yaw;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;a.yaw+=dy*Math.min(1,dt*9);}}}
  else{
   if(a.place&&(a.mode!=='idle')&&a.mode!=='walk'){let dy=a.place.yaw-a.yaw;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;a.yaw+=dy*Math.min(1,dt*5);}
   a.timer-=dt;if(a.timer<=0&&!(a.tmp&&a.mode==='repair'&&a.timer>-1e8&&false))think(a);}
  if(a.tmp&&a.mode==='repair'){mechCount++;const u=S.u[a.unit],sv=SERVICE[a.unit];
   if(sv&&W3.steamAt&&((clock*8)|0)%3===0&&((clock*8)|0)!==a._st){a._st=(clock*8)|0;W3.steamAt(a.x+Math.sin(a.yaw)*.7,1.3,a.z+Math.cos(a.yaw)*.7);}
   if(u&&((clock*.6+a.unit)|0)!==((clock*.6+a.unit-dt*.6)|0)&&typeof FX!=='undefined')FX.pop(a.unit,'Reparatur '+nf0(Math.min(1,u.rp||0)*100)+' %','#ffe45c');}}
 for(let i=0;i<agents.length;i++)for(let j=i+1;j<agents.length;j++){const A=agents[i],B=agents[j],dx=B.x-A.x,dz=B.z-A.z,d=Math.hypot(dx,dz);if(d>0&&d<.55){const push=(.55-d)/2,ux=dx/d,uz=dz/d;const wa=A.mode==='walk'?1.6:.4,wb=B.mode==='walk'?1.6:.4,sum=wa+wb;const ax=A.x-ux*push*2*wa/sum,az=A.z-uz*push*2*wa/sum,bx=B.x+ux*push*2*wb/sum,bz=B.z+uz*push*2*wb/sum;if(free(ax,az,1)){A.x=ax;A.z=az;}if(free(bx,bz,1)){B.x=bx;B.z=bz;}}}
 W3.mechN=mechCount;draw();};
/* ---- QA / Debug ---- */
W3.nav={free,findPath,nearestFree,blk,dst,NX,NZ,CELL,OX,OZ,rebuild:()=>{navSig='';},agents};
W3.navDebug=function(on){if(W3._nd){W3.scene.remove(W3._nd);W3._nd=null;}if(!on)return;const g=new THREE.PlaneGeometry(CELL*.92,CELL*.92);g.rotateX(-Math.PI/2);let n=0;for(let k=0;k<blk.length;k++)if(blk[k])n++;
 const im=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:'#ff2d2d',transparent:true,opacity:.45,depthWrite:false}),n);const m=new THREE.Matrix4();let j=0;
 for(let k=0;k<blk.length;k++)if(blk[k]){m.makeTranslation(wx_(k%NX),.45,wz_((k/NX)|0));im.setMatrixAt(j++,m);}im.frustumCulled=false;W3._nd=im;W3.scene.add(im);
 const g2=new THREE.CircleGeometry(.2,8);g2.rotateX(-Math.PI/2);const pts=[];for(const i in SERVICE){const sv=SERVICE[i];[['stand','#3ddc6a'],['inspect','#3a9bff'],['repair','#ffd400'],['clean','#ff9a2d']].forEach(([k,c])=>sv[k].slice(0,4).forEach(p=>pts.push([p,c])));}
 pts.forEach(([p,c])=>{const mm=new THREE.Mesh(g2,new THREE.MeshBasicMaterial({color:c}));mm.position.set(p.x,.2,p.z);im.add(mm);});};
})();
