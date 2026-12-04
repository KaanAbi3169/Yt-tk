/* ===== Modell-Pipeline: eingebettete GLB-Dateien (models/*.glb, siehe models/README.md) =====
   Ohne Dateien in models/ bleibt alles prozedural (Standard). Mit Dateien werden sie automatisch verwendet:
   building_<art>.glb  → ersetzt die gleichnamige prozedurale Kabine (cabin, office, gatehouse, substation …)
   worker.glb / worker_<rolle>.glb → ersetzt die Mitarbeiter-Figuren (Animationsclips idle/walk/work/repair/inspect/clean/carry) */
(function(){
W3.glb={};W3.glbHooks=[];W3.glbReq=[];W3.glbPlaced={};
W3.hasModel=n=>typeof MODELDATA!=='undefined'&&!!MODELDATA[n];
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer;};
function prep(g,nm){const prop=/^(prop|building)_/.test(nm||'');g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){o.material.side=THREE.FrontSide;
  if(prop&&o.material.isMeshStandardMaterial){const M=o.material;M.metalness=Math.min(M.metalness,.35);M.emissive=new THREE.Color(1,1,1);M.emissiveMap=M.map||null;if(!M.map)M.emissive.copy(M.color).multiplyScalar(.9);M.emissiveIntensity=.3;}}}});}
/* Modell-Klon, Längsachse auf Z gedreht, Länge L, Unterkante y=0, Mitte x=0, z von z0 bis z0+L */
W3.fitLong=function(src,L,z0,flip){const m=src.clone(true),w=new THREE.Group();w.add(m);const bb=new THREE.Box3().setFromObject(m),sz=bb.getSize(new THREE.Vector3());if(typeof flip==='number')w.rotation.y=flip;else if(sz.x>sz.z)w.rotation.y=Math.PI/2*(flip?-1:1);else if(flip)w.rotation.y=Math.PI;w.updateMatrixWorld(true);
 const b1=new THREE.Box3().setFromObject(w),s1=b1.getSize(new THREE.Vector3()),k=L/Math.max(s1.x,s1.z);m.scale.multiplyScalar(k);w.updateMatrixWorld(true);const b2=new THREE.Box3().setFromObject(w),c=b2.getCenter(new THREE.Vector3());m.position.add(new THREE.Vector3(-c.x,-b2.min.y,-c.z));w.position.z=z0+L/2;return w;};
function fitTo(obj,w,d,h){const bb=new THREE.Box3().setFromObject(obj),sz=bb.getSize(new THREE.Vector3());
 let s=Math.min(w?w/sz.x:1e9,d?d/sz.z:1e9,h?h/sz.y:1e9);if(!isFinite(s)||s>1e8)s=1;obj.scale.multiplyScalar(s);
 const b2=new THREE.Box3().setFromObject(obj),c=b2.getCenter(new THREE.Vector3());obj.position.set(obj.position.x-c.x,obj.position.y-b2.min.y,obj.position.z-c.z);}
let _aoM=null;function aoMat(){if(_aoM)return _aoM;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,6,32,32,32);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(.55,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);_aoM=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:true});return _aoM;}
W3.aoMat=aoMat;
W3.cloneFit=function(name,w,d,h){const g=W3.glb[name];if(!g)return null;const m=g.scene.clone(true),wr=new THREE.Group();fitTo(m,w,d,h);wr.add(m);return wr;};
function inst(r){const g=W3.glb[r.name];if(!g||W3.glbPlaced[r.key])return;const wrap=new THREE.Group(),m=g.scene.clone(true);fitTo(m,r.w,r.d,r.h);wrap.add(m);{const bb=new THREE.Box3().setFromObject(m),sz=bb.getSize(new THREE.Vector3());const ao=new THREE.Mesh(new THREE.PlaneGeometry(sz.x*1.5+.6,sz.z*1.5+.6),aoMat());ao.rotation.x=-Math.PI/2;ao.position.y=.045;ao.renderOrder=1;wrap.add(ao);}wrap.position.set(r.x,0,r.z);wrap.rotation.y=r.ry||0;W3.scene.add(wrap);W3.glbPlaced[r.key]=wrap;W3.shadowDirty=true;}
/* statisches Gebäude platzieren (Fußabdruck w×d, max. Höhe h); Fallback macht der Aufrufer */
W3.placeModel=function(name,x,z,w,d,h,ry){const key=name+'@'+x+','+z;if(W3.glbReq.some(q=>q.key===key))return;const r={key,name,x,z,w,d,h,ry};W3.glbReq.push(r);inst(r);};
W3.loadModels=function(){if(typeof MODELDATA==='undefined'||W3._glbLoading)return;W3._glbLoading=true;const names=Object.keys(MODELDATA);let n=names.length;if(!n)return;
 names.forEach(nm=>{try{new THREE.GLTFLoader().parse(b64(MODELDATA[nm]),'',g=>{prep(g,nm);W3.glb[nm]=g;W3.glbReq.forEach(inst);W3.glbHooks.forEach(h=>{try{h(nm)}catch(e){console.warn('GLB-Hook',e.message)}});},e=>console.warn('GLB-Fehler',nm,e&&e.message));}catch(e){console.warn('GLB-Fehler',nm,e.message);}});};
/* Kabine: Modell, wenn vorhanden, sonst prozedural */
W3.kit.cabinOrModel=(mb,kind,x,z,w,d,h,o)=>{const n='building_'+kind;if(W3.hasModel(n)){W3.placeModel(n,x,z,w+.4,d+.4,h+(o&&o.roof==='gable'?1.2:.6),(o&&o.ry)||0);return mb;}return W3.kit.cabin(mb,x,z,w,d,h,o);};
})();
