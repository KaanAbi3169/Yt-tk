/* ===== Modell-Pipeline: eingebettete GLB-Dateien (models/*.glb, siehe models/README.md) =====
   Ohne Dateien in models/ bleibt alles prozedural (Standard). Mit Dateien werden sie automatisch verwendet:
   building_<art>.glb  → ersetzt die gleichnamige prozedurale Kabine (cabin, office, gatehouse, substation …)
   worker.glb / worker_<rolle>.glb → ersetzt die Mitarbeiter-Figuren (Animationsclips idle/walk/work/repair/inspect/clean/carry) */
(function(){
W3.glb={};W3.glbHooks=[];W3.glbReq=[];W3.glbPlaced={};
/* Ressourcen-Besitz: gemeinsam genutzte Geometrien/Materialien/Texturen (GLB-Quellen, AO, Förderband) werden NIE per dispose() freigegeben */
const SHARED=new WeakSet();
W3.share=o=>{if(o)SHARED.add(o);return o;};W3.isShared=o=>SHARED.has(o);
W3.shareTree=root=>root.traverse(o=>{if(o.geometry)SHARED.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(mt=>{if(!mt)return;SHARED.add(mt);for(const k in mt){const v=mt[k];if(v&&v.isTexture)SHARED.add(v);}});});
/* Asset-Zustände: unloaded | loading | ready | failed */
W3.assetState={};W3.assetReady=n=>W3.assetState[n]==='ready'&&!!W3.glb[n];
W3.hasModel=n=>typeof MODELDATA!=='undefined'&&!!MODELDATA[n];
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer;};
function prep(g,nm){W3.shareTree(g.scene);const prop=/^(prop|building)_/.test(nm||'');g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){o.material.side=THREE.FrontSide;
  if(prop&&o.material.isMeshStandardMaterial){const M=o.material;M.metalness=Math.min(M.metalness,.35);M.emissive=new THREE.Color(1,1,1);M.emissiveMap=M.map||null;if(!M.map)M.emissive.copy(M.color).multiplyScalar(.9);M.emissiveIntensity=.3;}}}});}
/* Modell-Klon, Längsachse auf Z gedreht, Länge L, Unterkante y=0, Mitte x=0, z von z0 bis z0+L */
W3.fitLong=function(src,L,z0,flip){const m=src.clone(true),w=new THREE.Group();w.add(m);const bb=new THREE.Box3().setFromObject(m),sz=bb.getSize(new THREE.Vector3());if(typeof flip==='number')w.rotation.y=flip;else if(sz.x>sz.z)w.rotation.y=Math.PI/2*(flip?-1:1);else if(flip)w.rotation.y=Math.PI;w.updateMatrixWorld(true);
 const b1=new THREE.Box3().setFromObject(w),s1=b1.getSize(new THREE.Vector3()),k=L/Math.max(s1.x,s1.z);m.scale.multiplyScalar(k);w.updateMatrixWorld(true);const b2=new THREE.Box3().setFromObject(w),c=b2.getCenter(new THREE.Vector3());m.position.add(new THREE.Vector3(-c.x,-b2.min.y,-c.z));w.position.z=z0+L/2;return w;};
function fitTo(obj,w,d,h){const bb=new THREE.Box3().setFromObject(obj),sz=bb.getSize(new THREE.Vector3());
 let s=Math.min(w?w/sz.x:1e9,d?d/sz.z:1e9,h?h/sz.y:1e9);if(!isFinite(s)||s>1e8)s=1;obj.scale.multiplyScalar(s);
 const b2=new THREE.Box3().setFromObject(obj),c=b2.getCenter(new THREE.Vector3());obj.position.set(obj.position.x-c.x,obj.position.y-b2.min.y,obj.position.z-c.z);}
let _aoM=null,_aoG=null;function aoMat(){if(_aoM)return _aoM;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,6,32,32,32);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.55,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=W3.share(new THREE.CanvasTexture(c));_aoM=W3.share(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:true}));return _aoM;}
/* ein gemeinsames Einheits-Quad für alle AO-Decals; Größe per scale */
W3.aoMesh=function(w,d,y){if(!_aoG)_aoG=W3.share(new THREE.PlaneGeometry(1,1));const a=new THREE.Mesh(_aoG,aoMat());a.scale.set(w,d,1);a.rotation.x=-Math.PI/2;a.position.y=y||.045;a.renderOrder=1;return a;};
W3.unitPlane=()=>{if(!_aoG)_aoG=W3.share(new THREE.PlaneGeometry(1,1));return _aoG;};
W3.cloneFit=function(name,w,d,h){if(!W3.assetReady(name))return null;const m=W3.glb[name].scene.clone(true),wr=new THREE.Group();fitTo(m,w,d,h);wr.add(m);return wr;};
function inst(r){const g=W3.glb[r.name];if(!g||W3.glbPlaced[r.key])return;const wrap=new THREE.Group(),m=g.scene.clone(true);fitTo(m,r.w,r.d,r.h);wrap.add(m);{const bb=new THREE.Box3().setFromObject(m),sz=bb.getSize(new THREE.Vector3());wrap.add(W3.aoMesh(sz.x*1.5+.6,sz.z*1.5+.6));}wrap.position.set(r.x,0,r.z);wrap.rotation.y=r.ry||0;W3.scene.add(wrap);W3.glbPlaced[r.key]=wrap;W3.shadowDirty=true;}
/* statisches Gebäude platzieren (Fußabdruck w×d, max. Höhe h); Fallback macht der Aufrufer */
W3.placeModel=function(name,x,z,w,d,h,ry){const key=name+'@'+x+','+z;if(W3.glbReq.some(q=>q.key===key))return;const r={key,name,x,z,w,d,h,ry};W3.glbReq.push(r);inst(r);};
W3.loadModels=function(){if(typeof MODELDATA==='undefined'||W3._glbLoading)return;W3._glbLoading=true;const names=Object.keys(MODELDATA);if(!names.length)return;
 const fire=nm=>{W3.glbReq.forEach(inst);W3.glbHooks.forEach(h=>{try{h(nm)}catch(e){console.warn('GLB-Hook',e.message)}});};
 const load=(nm,tries)=>{W3.assetState[nm]='loading';let done=false;
  const fail=e=>{if(done)return;done=true;if(tries<2){setTimeout(()=>load(nm,tries+1),300*(tries+1));return;}W3.assetState[nm]='failed';console.warn('GLB-Fehler',nm,e&&e.message);fire(nm);};
  try{new THREE.GLTFLoader().parse(b64(MODELDATA[nm]),'',g=>{if(done)return;done=true;prep(g,nm);W3.glb[nm]=g;W3.assetState[nm]='ready';fire(nm);},fail);}catch(e){fail(e);}};
 names.forEach(nm=>{W3.assetState[nm]='unloaded';});names.forEach(nm=>load(nm,0));};
/* Kabine: Modell, wenn vorhanden, sonst prozedural */
W3.kit.cabinOrModel=(mb,kind,x,z,w,d,h,o)=>{const n='building_'+kind;if(W3.hasModel(n)){W3.placeModel(n,x,z,w+.4,d+.4,h+(o&&o.roof==='gable'?1.2:.6),(o&&o.ry)||0);return mb;}return W3.kit.cabin(mb,x,z,w,d,h,o);};
})();
