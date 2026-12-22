/* ===== Asset-Testscene (nur mit #assettest in der URL): professionelle Fremdmodelle in der echten Spielwelt =====
   Zweck: visuelle Abnahme vor dem Austausch aller Assets. Modelle: models/test_*.glb (Quellen/Lizenzen: ASSET_LICENSES.md). */
(function(){
function mkEnv(){const r=W3.renderer,pm=new THREE.PMREMGenerator(r),sc=new THREE.Scene();
 const g=new THREE.Mesh(new THREE.SphereGeometry(50,24,12),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{},vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 p;void main(){float h=p.y*.5+.5;vec3 c=mix(vec3(.42,.40,.36),vec3(.72,.82,.95),smoothstep(.35,1.,h));c+=vec3(1.,.93,.8)*pow(max(dot(p,normalize(vec3(.5,.7,.4))),0.),24.)*2.2;gl_FragColor=vec4(c*1.15,1.);}'}));sc.add(g);
 const t=pm.fromScene(sc,0.02).texture;pm.dispose();return t;}
W3.assetTest=function(ox,oz){
 const mk=(n,tw,td,th,x,z,ry,o)=>{const g=W3.glb['test_'+n];if(!g)return null;const root=THREE.SkeletonUtils.clone(g.scene),grp=new THREE.Group();grp.add(root);
  const bb=new THREE.Box3().setFromObject(root),sz=bb.getSize(new THREE.Vector3());
  let s=1e9;if(tw)s=Math.min(s,tw/sz.x);if(td)s=Math.min(s,td/sz.z);if(o&&o.L)s=o.L/Math.max(sz.x,sz.z);if(th)s=Math.min(s,th/sz.y);if(s>1e8)s=1;root.scale.multiplyScalar(s);
  const b2=new THREE.Box3().setFromObject(root),c=b2.getCenter(new THREE.Vector3());root.position.set(-c.x,-b2.min.y,-c.z);
  grp.position.set(ox+x,0,oz+z);grp.rotation.y=ry||0;
  root.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;if(m.material&&m.material.isMeshStandardMaterial){const M=m.material;M.emissive=new THREE.Color(1,1,1);M.emissiveMap=M.map||null;if(!M.map)M.emissive.copy(M.color).multiplyScalar(.9);M.emissiveIntensity=.38;if(M.metalness>.35)M.metalness=.35;M.needsUpdate=true}if(o&&o.fix)o.fix(m);}});
  W3.scene.add(grp);if(g.animations&&g.animations.length&&o&&o.anim){const mx=new THREE.AnimationMixer(root);mx.clipAction(g.animations[0]).play();mx.update(o.t||0);(W3.testMix=W3.testMix||[]).push(mx);}
  return grp;};
 // Boden/Asphalt-Platz
 const pad=new THREE.Mesh(new THREE.PlaneGeometry(64,46),new THREE.MeshStandardMaterial({color:0x4a4d52,roughness:.95}));pad.rotation.x=-Math.PI/2;pad.position.set(ox,.02,oz);pad.receiveShadow=true;W3.scene.add(pad);
 W3.vegOff=true;(W3.vegMeshes||[]).forEach(m=>m.visible=false);mk('factory',null,null,null,-12,-8,0,{L:30});
 mk('silo',null,null,12,12,-14,0);
 mk('truck',null,null,null,6,8,Math.PI/2,{L:6.2});mk('trailer',null,null,null,-9,8,0,{L:13.6});
 mk('forklift',null,null,null,-1,-1,Math.PI*.8,{L:3.1});
 mk('loader',null,null,null,14,3,-.6,{L:8.6});
 mk('worker',null,null,1.8,-3.5,3,Math.PI*.9,{anim:1});mk('worker',null,null,1.8,3,0,-1.2,{anim:1,t:.8});mk('worker',null,null,1.8,-6,-0.5,.3,{anim:1,t:1.6});
 for(let i=0;i<9;i++)mk('modular_chainlink_fence',8,null,null,-28+i*7.8,22,0);
 for(let i=0;i<4;i++)mk('street_lamp_01',null,null,6,-24+i*16,16,0);
 mk('utility_box_02',null,null,1.8,10,-6,0);mk('portable_generator',null,null,.9,16,-8,.5);
 [[2,-4],[3.2,-3.6],[-14,-2]].forEach(p=>mk('Barrel_01',null,null,.95,p[0]+8,p[1]+4,0));
 mk('plastic_crate_03',null,null,.4,5,2,.3);
 for(let i=0;i<6;i++)mk(i%2?'shrub_03':'shrub_04',null,null,i%2?1.1:.9,-26+i*10,19,i);
 mk('concrete_road_barrier_02',3,null,null,-22,12,0);
 let lt=performance.now();(function lp(){const t=performance.now();(W3.testMix||[]).forEach(m=>m.update(Math.min(.1,(t-lt)/1000)));lt=t;requestAnimationFrame(lp);})();
 // Licht: etwas kräftiger für Nahansicht
 W3.CS.gtx=ox;W3.CS.gtz=oz;
};
})();
