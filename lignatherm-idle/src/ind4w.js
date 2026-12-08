/* Industrial Simulation 4.0 – sichtbare Weltteile: Unternehmensstufen-Gebäude, Solarfeld, Bahnanlage mit animiertem Zug.
   Gemeinsame Einheitsbox + wenige gemeinsame Materialien (werden nie freigegeben). Zustand kommt ausschließlich aus S.i4. */
(function(){
const G=new THREE.Group();G.name='i4world';W3.scene.add(G);
const box=new THREE.BoxGeometry(1,1,1);
const M={};const mat=(k,c,o)=>{const m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:.05},o||{}));if(W3.share)W3.share(m);return M[k]=m;};
mat('wall',0xe9e5da);mat('dark',0x9aa3ad);mat('glass',0x6fa3c7,{roughness:.2,metalness:.3});mat('white',0xf2f4f5);mat('roof',0xa65a47);mat('solar',0x1c2f55,{roughness:.35,metalness:.4});mat('steel',0xc4cad1,{metalness:.5,roughness:.5});mat('rail',0x55585e,{metalness:.6});mat('sleeper',0x6b5a47);mat('loco',0xb5332e);mat('wag',0x3d6b8c);mat('wag2',0x7a6a3c);
const part=(parent,m,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(box,M[m]);o.position.set(x,y+sy/2,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
const stageG=[1,2,3,4,5].map(()=>{const g=new THREE.Group();g.visible=false;G.add(g);return g;});
/* ---- Fassadentexturen (einmalig per Canvas, geteilt, nie freigegeben) ---- */
const cvT=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=2;if(W3.share)W3.share(t);return t;};
const glassG=(x,a,y,b,c1,c2)=>{const g=x.createLinearGradient(0,a,0,b);g.addColorStop(0,c1);g.addColorStop(1,c2);return g;};
const T={
 off:cvT(128,128,(x,w,h)=>{x.fillStyle='#e6e2d6';x.fillRect(0,0,w,h);x.fillStyle='#c9c4b6';x.fillRect(0,h-12,w,12);x.fillStyle='#454c55';x.fillRect(12,20,w-24,70);x.fillStyle=glassG(x,24,0,86,'#a8cde4','#4f7fa6');x.fillRect(15,23,w-30,64);x.fillStyle='#454c55';x.fillRect(w/2-1.5,20,3,70);x.fillRect(12,52,w-24,3);x.fillStyle='rgba(255,255,255,.25)';x.beginPath();x.moveTo(18,86);x.lineTo(44,24);x.lineTo(58,24);x.lineTo(32,86);x.fill();x.fillStyle='#b9b4a6';x.fillRect(10,90,w-20,4);}),
 hall:cvT(128,128,(x,w,h)=>{x.fillStyle='#d0d6db';x.fillRect(0,0,w,h);x.fillStyle='#b8c0c7';for(let i=0;i<w;i+=8)x.fillRect(i,0,2,h);x.fillStyle='#8b949c';x.fillRect(0,100,w,28);x.fillStyle='#3d5266';x.fillRect(0,10,w,22);x.fillStyle='#7ea0bd';for(let i=4;i<w;i+=32)x.fillRect(i,13,26,16);x.fillStyle='#6d767e';x.fillRect(0,96,w,4);}),
 curt:cvT(64,64,(x,w,h)=>{x.fillStyle=glassG(x,0,0,64,'#8cc0e0','#4d86b0');x.fillRect(0,0,w,h);x.strokeStyle='#2b3138';x.lineWidth=3;x.strokeRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.moveTo(6,58);x.lineTo(30,6);x.lineTo(40,6);x.lineTo(16,58);x.fill();}),
 door:cvT(128,128,(x,w,h)=>{x.fillStyle='#98a1ab';x.fillRect(0,0,w,h);x.fillStyle='#7a838d';for(let i=0;i<w;i+=16)x.fillRect(0,i,w,3);x.fillStyle='#2c3b48';x.fillRect(10,22,w-20,14);x.strokeStyle='#505861';x.lineWidth=4;x.strokeRect(2,2,w-4,h-4);})};
const tex=(k,c,t,o)=>{const m=mat(k,c,Object.assign({map:T[t]},o||{}));return m;};
tex('off',0xffffff,'off');tex('lab',0xf2f7fa,'off');tex('hall',0xffffff,'hall');tex('curt',0xffffff,'curt',{roughness:.25,metalness:.35});tex('door',0xffffff,'door');
mat('conc',0xb7b3aa);mat('roofm',0x4d535a,{roughness:.9});mat('asph',0x3a3d42,{roughness:.95,metalness:0});mat('hedge',0x4f7a3a,{roughness:1});mat('red',0xc0392b);mat('car1',0xb03a2e);mat('car2',0x2e5f9e);mat('car3',0xe8e8e8);mat('car4',0x3b3f45);mat('lamp',0xfff2c0,{emissive:0x222211});mat('pad',0x8e918f,{roughness:.95});
/* Merge-Helfer: alle Boxen eines Materials je Stufe → ein Mesh (wenige Draw-Calls) */
const BK=[{},{},{},{},{}];
function B(st,mk,cx,cz,w,h,d,y0,cell){y0=y0||0;const g=new THREE.BoxGeometry(w,h,d);const uv=g.attributes.uv,cw=cell?cell[0]:0,ch=cell?cell[1]:0;
 if(cell){const dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*dims[f][0]/cw,uv.getY(i)*dims[f][1]/ch);}}
 g.translate(cx,y0+h/2,cz);const k=BK[st][mk]||(BK[st][mk]={g:[]});k.g.push(g);}
function flush(st){for(const mk in BK[st]){const gs=BK[st][mk].g;let nv=0,ni=0;gs.forEach(g=>{nv+=g.attributes.position.count;ni+=g.index.count;});const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new Uint32Array(ni);let vo=0,io=0;
  gs.forEach(g=>{P.set(g.attributes.position.array,vo*3);N.set(g.attributes.normal.array,vo*3);U.set(g.attributes.uv.array,vo*2);const ix=g.index.array;for(let i=0;i<ix.length;i++)I[io+i]=ix[i]+vo;vo+=g.attributes.position.count;io+=ix.length;g.dispose();});
  const mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.BufferAttribute(P,3));mg.setAttribute('normal',new THREE.BufferAttribute(N,3));mg.setAttribute('uv',new THREE.BufferAttribute(U,2));mg.setIndex(new THREE.BufferAttribute(I,1));
  const m=new THREE.Mesh(mg,M[mk]);m.castShadow=mk!=='asph'&&mk!=='pad';m.receiveShadow=true;stageG[st].add(m);}BK[st]={};}
/* Gebäude: Baukörper mit Fassadentextur, Dachplatte mit Überstand, Dachaufbauten; Front (Eingang/Tore) zeigt nach −x zur Werkstraße */
function bld(st,cx,cz,w,d,h,wm,cell,o){o=o||{};B(st,'conc',cx,cz,w+.2,.35,d+.2,0);B(st,wm,cx,cz,w,h-.35,d,.35,cell);B(st,'roofm',cx,cz,w+.5,.4,d+.5,h);
 B(st,'conc',cx,cz-d/2-.2,w+.5,.7,.25,h+.4);B(st,'conc',cx,cz+d/2+.2,w+.5,.7,.25,h+.4);B(st,'conc',cx-w/2-.2,cz,.25,.7,d+.5,h+.4);B(st,'conc',cx+w/2+.2,cz,.25,.7,d+.5,h+.4);
 const n=o.hvac==null?Math.max(1,Math.round(w*d/70)):o.hvac;for(let i=0;i<n;i++){const hx=cx+(((i*37)%5)-2)*w*.16,hz=cz+(((i*53)%5)-2)*d*.14;B(st,'steel',hx,hz,2.2,1.3,1.6,h+.4);B(st,'dark',hx,hz,1.2,.25,1.2,h+1.7);}
 if(o.door)for(let i=0;i<o.door.length;i++){B(st,'door',cx-w/2-.07,o.door[i],.14,3.6,3.4,.35,[4,4]);B(st,'conc',cx-w/2-1.1,o.door[i],2.2,.3,4.4,0);}
 if(o.entry){B(st,'curt',cx-w/2-.07,cz,.14,3,o.entry,.35,[1.5,1.5]);B(st,'dark',cx-w/2-1.4,cz,3,.3,o.entry+2,3.4);B(st,'steel',cx-w/2-2.6,cz-o.entry/2-.8,.25,3.1,.25,.35);B(st,'steel',cx-w/2-2.6,cz+o.entry/2+.8,.25,3.1,.25,.35);B(st,'conc',cx-w/2-1.4,cz,3.2,.2,o.entry+2.4,.15);}}
/* Stufe 1 – Betriebsgebäude + Werkstraße mit Laternen + Carport */
B(0,'asph',49.9,0,2.6,.1,92,0);for(let z=-42;z<=42;z+=12){B(0,'steel',52.1,z,.16,4.6,.16,0);B(0,'steel',51.5,z,1.3,.14,.14,4.4);B(0,'lamp',50.95,z,.5,.16,.3,4.35);}
B(0,'pad',58,-22,16,.08,18,0);bld(0,58,-24,10,7,4.2,'off',[3,4.2],{hvac:1,entry:2.4});B(0,'dark',58,-17.6,9,.3,3.2,3);for(const x of[53.8,62.2]){B(0,'steel',x,-16.2,.2,3,.2,0);B(0,'steel',x,-19,.2,3,.2,0);}
B(0,'car1',56,-17.6,1.8,.8,4.2,.2);B(0,'car3',60,-17.6,1.8,.8,4.2,.2);for(const x of[56,60])B(0,'curt',x,-17.4,1.6,.7,2.2,1);
for(let x=54;x<=62;x+=2)B(0,'hedge',x,-27.8,1.7,.9,.9,0);
/* Stufe 2 – Verwaltung (zwei Geschosse) mit Eingangsvordach, Parkplatz, Lager-/Montagehalle mit Rolltoren */
bld(1,62,-8,16,10,8,'off',[3,4],{entry:3.2});B(1,'pad',62,2,20,.08,8,0);bld(1,58,-38,14,10,7,'hall',[3,4],{door:[-41,-35],hvac:1});
for(let i=0;i<5;i++){const x=55.5+i*2.6,k='car'+(1+(i*3)%4);B(1,k,x,1.6,1.8,.8,4.2,.2);B(1,'curt',x,1.8,1.6,.7,2.2,1);}
for(let z=-12;z<=-4;z+=2)B(1,'hedge',52.8,z,.9,.8,1.6,0);
/* Stufe 3 – Labor mit Abluftkaminen, großes Lager mit drei Rampen */
bld(2,62,12,12,9,8,'lab',[3,4],{hvac:2,entry:2.6});for(let i=0;i<2;i++){B(2,'steel',58.5+i*2.2,9,.7,3,.7,8.4);B(2,'dark',58.5+i*2.2,9,1,.25,1,11.4);}
bld(2,60,34,18,12,10,'hall',[3,4],{door:[30,34,38],hvac:3});
/* Stufe 4 – Zentrale: Sockel + Glasturm, Produktionshalle mit Abluftschächten */
B(3,'pad',76,-20,18,.08,18,0);bld(3,76,-20,14,14,4,'conc',[3,4],{hvac:0});B(3,'curt',76,-20,10,16,10,4.2,[1.5,1.5]);B(3,'roofm',76,-20,11,.5,11,20.2);B(3,'dark',76,-20,6,2.2,6,20.7);B(3,'steel',76,-20,.3,6,.3,22.9);
bld(3,76,6,14,16,12,'hall',[3,4],{door:[2,10],hvac:2});for(let i=0;i<2;i++){B(3,'steel',83.8,1+i*10,1.1,15,1.1,0);B(3,'dark',83.8,1+i*10,1.5,.3,1.5,15);}
/* Stufe 5 – Glas-Atrium mit Dach-PV, Funkmasten, Datencontainer */
B(4,'pad',78,27,20,.08,20,0);bld(4,78,27,14,14,15,'curt',[1.5,1.5],{hvac:1,entry:4});for(let r=0;r<3;r++)for(let c=0;c<4;c++)B(4,'solar',73+c*3.1,24+r*3,2.8,.15,2.4,15.8);
for(const x of[82,85]){B(4,'steel',x,-32,.8,30,.8,0);for(let k=0;k<5;k++){B(4,k%2?'red':'white',x,-32,.9,3,.9,k*6);}B(4,'dark',x,-32,1.8,.15,.15,31);}
B(4,'dark',83,-34.5,1.4,2.6,4,0);for(let i=0;i<4;i++){B(4,'white',70+i*3.2,-38,3,2.6,6,0,[3,2.6]);B(4,'dark',70+i*3.2,-34.9,2.4,.4,.3,2.3);}
for(let i=0;i<5;i++)flush(i);
/* Solarfeld (sichtbar sobald Solaranlage gekauft) – auf Freifläche östlich der Werkstraße */
const sol=new THREE.Group();sol.visible=false;G.add(sol);for(let r=0;r<3;r++)for(let c=0;c<8;c++){const p=part(sol,'solar',55+c*3.1,1,-62-r*4,2.8,.15,2.2);p.rotation.x=-.5;part(sol,'steel',55+c*3.1,0,-62-r*4,.12,1,.12);}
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
