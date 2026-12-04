/* Industrial Simulation 4.0 – sichtbare Weltteile: Unternehmensstufen-Gebäude, Solarfeld, Bahnanlage mit animiertem Zug.
   Gemeinsame Einheitsbox + wenige gemeinsame Materialien (werden nie freigegeben). Zustand kommt ausschließlich aus S.i4. */
(function(){
const G=new THREE.Group();G.name='i4world';W3.scene.add(G);
const box=new THREE.BoxGeometry(1,1,1);
const M={};const mat=(k,c,o)=>{const m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:.05},o||{}));if(W3.share)W3.share(m);return M[k]=m;};
mat('wall',0xe9e5da);mat('dark',0x9aa3ad);mat('glass',0x6fa3c7,{roughness:.2,metalness:.3});mat('white',0xf2f4f5);mat('roof',0xa65a47);mat('solar',0x1c2f55,{roughness:.35,metalness:.4});mat('steel',0xc4cad1,{metalness:.5,roughness:.5});mat('rail',0x55585e,{metalness:.6});mat('sleeper',0x6b5a47);mat('loco',0xb5332e);mat('wag',0x3d6b8c);mat('wag2',0x7a6a3c);
const part=(parent,m,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(box,M[m]);o.position.set(x,y+sy/2,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
const stageG=[1,2,3,4,5].map(()=>{const g=new THREE.Group();g.visible=false;G.add(g);return g;});
/* Stufe 1: kleines Betriebsgebäude; 2: Verwaltung+Halle; 3: Labor, große Halle; 4: Zentrale; 5: Hightech-Park mit Glas und Antennen */
part(stageG[0],'wall',58.0,0,-24,9,4,6);part(stageG[0],'roof',58.0,4,-24,9.6,.5,6.6);part(stageG[0],'dark',54.0,0,-20.9,2,2.4,.3);
part(stageG[1],'wall',62.0,0,-8,16,8,10);part(stageG[1],'glass',62.0,2,-2.9,15,4.5,.3);part(stageG[1],'dark',62.0,8,-8,16.6,.6,10.6);part(stageG[1],'steel',58.0,0,-38,14,7,10);
part(stageG[2],'white',62.0,0,12,12,7,9);part(stageG[2],'glass',62.0,2.2,16.6,11,3.4,.3);part(stageG[2],'steel',60.0,0,34,18,10,12);part(stageG[2],'dark',60.0,10,34,18.6,.6,12.6);
part(stageG[3],'wall',72.0,0,-18,10,22,10);part(stageG[3],'glass',72.0,3,-12.9,9,17,.3);part(stageG[3],'dark',72.0,22,-18,10.6,.6,10.6);part(stageG[3],'steel',76.0,0,6,14,12,16);
part(stageG[4],'glass',72.0,0,18,14,15,14);part(stageG[4],'white',72.0,15,18,14.6,.6,14.6);part(stageG[4],'steel',80.0,0,-30,3,28,3);part(stageG[4],'steel',83.0,0,-30,1,34,1);part(stageG[4],'white',80.0,0,32,10,6,10);
/* Solarfeld (sichtbar sobald Solaranlage gekauft) */
const sol=new THREE.Group();sol.visible=false;G.add(sol);for(let r=0;r<3;r++)for(let c=0;c<8;c++){const p=part(sol,'solar',44+c*3.1,1,-60-r*4,2.8,.15,2.2);p.rotation.x=-.5;}
/* Bahnanlage: Gleis in Nord-Süd-Richtung außerhalb des Zauns */
const RX=100,rail=new THREE.Group();rail.visible=false;G.add(rail);
for(const dx of[-.72,.72])part(rail,'rail',RX+dx,.25,0,.12,.14,190);
for(let z=-92;z<=92;z+=1.6)part(rail,'sleeper',RX,.1,z,2.2,.14,.4);
const plat=new THREE.Group();plat.visible=false;rail.add(plat);part(plat,'steel',RX-4.5,0,0,3,.5,26);part(plat,'wall',RX-8,0,0,5,5,14);part(plat,'dark',RX-8,5,0,5.6,.5,14.6);
const train=new THREE.Group();train.visible=false;G.add(train);
function buildTrain(n){while(train.children.length)train.remove(train.children[0]);const loco=new THREE.Group();part(loco,'loco',0,.9,0,2.5,2.4,8);part(loco,'dark',0,3.3,-1.8,2.3,1.3,3);train.add(loco);loco.position.z=0;
 for(let k=1;k<=n;k++){const w=new THREE.Group();part(w,'dark',0,.7,0,2.3,.3,10.2);part(w,k%2?'wag':'wag2',0,1,0,2.5,2.4,9.6);w.position.z=-(8.4+(k-1)*10.8);train.add(w);}train.userData.n=n;}
let lastStage=0,lastN=-1;
W3.i4sync=function(){const s=S&&S.i4;if(!s)return;const st=s.stage||1;if(st!==lastStage){lastStage=st;stageG.forEach((g,k)=>g.visible=k<st);}
 sol.visible=(s.en.solar||0)>0;rail.visible=s.rail.lv>=1;plat.visible=s.rail.lv>=2;const n=s.rail.lv>=3?5:s.rail.lv>=2?3:2;if(n!==lastN){lastN=n;buildTrain(n);}};
const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
W3.i4frame=function(dt){const s=S&&S.i4;if(!s||!rail.visible)return;const t=s.rail.trains[0];if(!t){train.visible=false;return;}train.visible=true;
 const len=train.userData.n*10.8+8,z0=-92-len*.5,z1=-6+len*.1,z2=92+len;let z;
 if(t.ph==='in')z=z0+(z1-z0)*ease(t.p);else if(t.ph==='unload')z=z1;else z=z1+(z2-z1)*ease(t.p);
 train.position.set(RX,0,z);};
})();
