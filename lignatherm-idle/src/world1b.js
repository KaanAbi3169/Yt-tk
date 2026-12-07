/* Teil 1b: Bodentextur, Umland (Felder, Hügel, Wald) und Werksgelände mit Nebengebäuden */
(function(){
const {scene,MB,COL,R}=W3,K=W3.kit,sh=K.sh;
const WORLD=130,N=2048;
const px=v=>(v+WORLD/2)/WORLD*N,S=N/WORLD;
function groundTex(){
 const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
 g.fillStyle='#5e9e50';g.fillRect(0,0,N,N);
 for(let i=0;i<420;i++){const gx=R()*N,gy=R()*N,r=40+R()*120;g.fillStyle=['rgba(120,170,70,.22)','rgba(40,110,60,.2)','rgba(170,190,90,.14)','rgba(60,120,70,.18)'][i%4];g.beginPath();g.ellipse(gx,gy,r,r*(.5+R()*.5),R()*3,0,7);g.fill();}
 for(let i=0;i<9000;i++){g.fillStyle=R()<.5?'rgba(255,255,255,.05)':'rgba(20,70,25,.09)';g.fillRect(R()*N,R()*N,2+R()*6,2+R()*10);}
 const rect=(x0,z0,x1,z1,col)=>{g.fillStyle=col;g.fillRect(px(x0),px(z0),(x1-x0)*S,(z1-z0)*S);};
 const spk=(x0,z0,x1,z1,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=R()<.5?`rgba(255,255,255,${a})`:`rgba(0,0,0,${a*1.3})`;g.fillRect(px(x0+R()*(x1-x0)),px(z0+R()*(z1-z0)),1+R()*3,1+R()*3);}};
 const line=(x0,z0,x1,z1)=>{g.beginPath();g.moveTo(px(x0),px(z0));g.lineTo(px(x1),px(z1));g.stroke();};
 // Betonhof
 rect(-39,-32,39,32,'#979ea8');spk(-39,-32,39,32,18000,.07);
 g.strokeStyle='rgba(60,66,76,.3)';g.lineWidth=1.3;for(let x=-39;x<=39;x+=6.5)line(x,-32,x,32);for(let z=-32;z<=32;z+=6.5)line(-39,z,39,z);
 for(let i=0;i<50;i++){g.fillStyle='rgba(30,34,42,.16)';g.beginPath();g.ellipse(px(-37+R()*74),px(-30+R()*60),(4+R()*14)*S/6,(2+R()*7)*S/6,R()*3,0,7);g.fill();}
 for(let i=0;i<34;i++){g.strokeStyle='rgba(30,34,42,.4)';g.lineWidth=1;g.beginPath();let cx=px(-37+R()*74),cy=px(-30+R()*60);g.moveTo(cx,cy);for(let k=0;k<5;k++){cx+=(R()-.5)*34;cy+=(R()-.5)*34;g.lineTo(cx,cy);}g.stroke();}
 g.strokeStyle='#5a606b';g.lineWidth=6;g.strokeRect(px(-39),px(-32),78*S,64*S);g.strokeStyle='#c8ccd2';g.lineWidth=2;g.strokeRect(px(-39)+4,px(-32)+4,78*S-8,64*S-8);
 // Maschinenfelder (30 Stellplätze) mit Sicherheitsmarkierung
 for(const [x,z] of W3.SLOTS){rect(x-4.8,z-4.8,x+4.8,z+4.8,'#868d98');spk(x-4.8,z-4.8,x+4.8,z+4.8,900,.09);g.strokeStyle='#e0b422';g.lineWidth=3;g.strokeRect(px(x-4.55),px(z-4.55),9.1*S,9.1*S);g.strokeStyle='rgba(40,44,52,.5)';g.lineWidth=2;g.strokeRect(px(x-4.8),px(z-4.8),9.6*S,9.6*S);}
 // Fußgänger-/Staplerwege in den Gassen
 g.setLineDash([16,12]);g.lineWidth=2;g.strokeStyle='rgba(255,255,255,.35)';for(const r of [-1.5,-.5,.5,1.5]){line(-39,(r*13)-.1+0,39,(r*13)-.1);}for(const c of [-2,-1,0,1,2]){line(c*13+6.5-.1,-32,c*13+6.5-.1,32);}g.setLineDash([]);
 // Zufahrtsstraße Ost (LKW) + Wendeplatz
 const road=(x0,z0,x1,z1)=>{rect(x0,z0,x1,z1,'#3d424d');spk(x0,z0,x1,z1,Math.round((x1-x0)*(z1-z0)*9),.11);};
 road(39.5,-64,48.5,64);
 g.lineWidth=3;g.strokeStyle='#b9bec6';line(39.5,-64,39.5,64);line(48.5,-64,48.5,64);
 g.lineWidth=2.2;g.strokeStyle='#f1f1f1';line(40.3,-64,40.3,64);line(47.7,-64,47.7,64);
 g.setLineDash([22,18]);g.lineWidth=3;g.strokeStyle='#f0c230';line(44,-64,44,64);g.setLineDash([]);
 g.strokeStyle='rgba(15,17,22,.25)';g.lineWidth=5;line(42,-64,42,64);line(46,-64,46,64);
 for(let i=0;i<14;i++){const z=-60+R()*120;g.fillStyle='rgba(20,22,28,.28)';g.fillRect(px(40.5+R()*7),px(z),(2+R()*3)*S/2,(2+R()*4)*S/2);}
 for(const z of [-40,-20,-5,10,30,50]){g.fillStyle='#2c3038';g.beginPath();g.arc(px(46),px(z),.55*S,0,7);g.fill();g.strokeStyle='#5d6470';g.lineWidth=2;g.stroke();}
 // Pfeile (LKW-Richtung) und Haltebuchten
 g.fillStyle='#f1f1f1';for(const z of [-45,40]){g.beginPath();g.moveTo(px(42),px(z)+14);g.lineTo(px(42)-9,px(z));g.lineTo(px(42)-3,px(z));g.lineTo(px(42)-3,px(z)-14);g.lineTo(px(42)+3,px(z)-14);g.lineTo(px(42)+3,px(z));g.lineTo(px(42)+9,px(z));g.closePath();g.fill();}
 for(const z of [-26,-13]){g.strokeStyle='#f0c230';g.lineWidth=3;g.strokeRect(px(40.4),px(z-3.6),3.4*S,7.2*S);}
 // Fahrzeugwaage
 rect(40.6,-44,47.4,-37,'#8d949e');g.strokeStyle='#e0b422';g.lineWidth=3;g.strokeRect(px(41),px(-43.5),6.4*S,6*S);g.fillStyle='#5a606b';for(let i=0;i<3;i++)g.fillRect(px(41.4+i*2.3),px(-43.5),.18*S,6*S);
 // LKW-Parkplätze (Ost, neben der Zufahrt): Hackschnitzel (Nord) und Brennstoff
 for(const [z0,z1] of [[-39,-31],[-23,-15]]){rect(49.5,z0,65,z1,'#4a505b');spk(49.5,z0,65,z1,1400,.1);g.strokeStyle='#f1f1f1';g.lineWidth=2;for(let k=0;k<=5;k++)line(49.5+k*3,z0+.5,49.5+k*3,z1-.5);g.strokeStyle='#e0b422';g.lineWidth=3;g.strokeRect(px(49.5)+2,px(z0)+2,15.5*S-4,(z1-z0)*S-4);}
 // Parkplatz (außerhalb, Nord-West)
 rect(-36,-46,-10,-35,'#4a505b');spk(-36,-46,-10,-35,3000,.1);g.strokeStyle='#f1f1f1';g.lineWidth=2;for(let i=0;i<=13;i++){line(-35+i*2,-45.5,-35+i*2,-41);line(-35+i*2,-39.5,-35+i*2,-35.5);}
 g.fillStyle='#4a86e8';g.fillRect(px(-34.9),px(-45),1.7*S,2*S);
 rect(-40,-45,-36,-33,'#4a505b');
 const tx=new THREE.CanvasTexture(c);tx.anisotropy=4;tx.generateMipmaps=true;tx.minFilter=THREE.LinearMipmapLinearFilter;return tx;}
function terrainTex(){
 const M=1024,c=document.createElement('canvas');c.width=c.height=M;const g=c.getContext('2d');const T=600,q=v=>(v+T/2)/T*M,ss=M/T;
 g.fillStyle='#6a9a4e';g.fillRect(0,0,M,M);
 // Feldmosaik
 const fc=['#7fae52','#8fb85a','#a6b95a','#c6b45a','#6f9f4d','#5d934a','#b9a95a','#7aa65a'];
 for(let gx=0;gx<T;gx+=46)for(let gz=0;gz<T;gz+=40){const jx=gx+(R()-.5)*12,jz=gz+(R()-.5)*12;g.fillStyle=fc[Math.floor(R()*fc.length)];g.fillRect(q(jx-T/2),q(jz-T/2),48*ss,42*ss);
  g.strokeStyle='rgba(0,0,0,.1)';g.lineWidth=1;const dir=R()<.5;for(let k=0;k<12;k++){g.beginPath();if(dir){g.moveTo(q(jx-T/2),q(jz-T/2)+k*3.5*ss);g.lineTo(q(jx-T/2)+48*ss,q(jz-T/2)+k*3.5*ss);}else{g.moveTo(q(jx-T/2)+k*4*ss,q(jz-T/2));g.lineTo(q(jx-T/2)+k*4*ss,q(jz-T/2)+42*ss);}g.stroke();}}
 g.strokeStyle='#3d7a3e';g.lineWidth=2.5;for(let gx=0;gx<T;gx+=46){g.beginPath();g.moveTo(q(gx-T/2),0);g.lineTo(q(gx-T/2),M);g.stroke();}
 // Fluss
 g.strokeStyle='#4f8fc0';g.lineWidth=11*ss;g.lineCap='round';g.beginPath();g.moveTo(0,q(-120));g.bezierCurveTo(q(-100),q(-100),q(-60),q(-170),q(40),q(-150));g.bezierCurveTo(q(120),q(-135),q(150),q(-190),M,q(-200));g.stroke();
 g.strokeStyle='#7fb8de';g.lineWidth=5*ss;g.stroke();
 // Landstraße
 g.strokeStyle='#4a505b';g.lineWidth=9*ss;g.beginPath();g.moveTo(q(44),q(-300));g.lineTo(q(44),q(64));g.lineTo(q(120),q(300));g.stroke();
 g.setLineDash([10,9]);g.strokeStyle='#f1f1f1';g.lineWidth=1.2;g.beginPath();g.moveTo(q(44),q(-300));g.lineTo(q(44),q(64));g.lineTo(q(120),q(300));g.stroke();g.setLineDash([]);
 // Wald-Flecken (dunkel)
 for(let i=0;i<70;i++){g.fillStyle=R()<.5?'rgba(30,90,50,.22)':'rgba(40,100,55,.18)';g.beginPath();g.ellipse(R()*M,R()*M,(10+R()*30)*ss/2,(8+R()*22)*ss/2,R()*3,0,7);g.fill();}
 const tx=new THREE.CanvasTexture(c);tx.anisotropy=2;return tx;}
function hgt(x,z){const r=Math.hypot(x,z);if(r<125)return 0;let f=Math.min(1,(r-125)/90);f=f*f*(3-2*f);
 const rd=Math.min(1,Math.abs(x-44)/28),rv=Math.min(1,Math.max(0,(Math.abs(z+150)-55)/30));
 const n=Math.sin(x*.021+1.3)*Math.cos(z*.017)+.6*Math.sin(x*.047+z*.039)+.35*Math.sin(z*.083-x*.05);
 return Math.max(0,(n+1.1))*5.2*f*rd*rv;}
function buildHills(){
 const mb=new MB();
 for(let i=0;i<22;i++){const a=i/22*Math.PI*2+R()*.2,r=240+R()*40,h=26+R()*38,w=48+R()*44;const x=Math.cos(a)*r,z=Math.sin(a)*r;
  mb.K(x,-4,z,w,h,'#6f9a62',6);mb.K(x,h*.35,z,w*.62,h*.7,'#5c8a58',6);if(h>45)mb.K(x,h*.78,z,w*.22,h*.3,'#dfe6ee',6);}
 const m=mb.mesh();m.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.material=new THREE.MeshLambertMaterial({vertexColors:true,fog:true});}});scene.add(m);}
function buildForest(){
 const near=new MB(),far=new MB();
 const inYard=(x,z)=>(x>-45&&x<52&&z>-50&&z<38)||(x>50&&x<74&&z>-36&&z<36)||(x>-64&&x<-44&&z>-8&&z<14);
 const tree=(mb,x,z,s,k)=>{
  if(k<.7){mb.C(x,0,z,.26*s,1.3*s,'#6b4a26',5);const g=['#2b7a46','#33884e','#3f9a58'];for(let j=0;j<3;j++)mb.K(x,(.9+j*1.2)*s,z,(1.9-j*.42)*s,2.0*s,g[j],6);}
  else if(k<.9){mb.C(x,0,z,.22*s,1.2*s,'#6b4a26',5);mb.C(x,1.0*s,z,1.45*s,1.6*s,['#5fae4e','#7cbc46','#4f9e4a'][Math.floor(R()*3)],8,.4);mb.C(x+.6*s,1.4*s,z+.3*s,.9*s,1.0*s,'#6fb852',7,.4);}
  else{mb.C(x,0,z,.2*s,2.4*s,'#c9c2b0',5);mb.C(x,2.0*s,z,1.1*s,1.8*s,'#8fc25a',7,.35);}};
 for(let i=0;i<230;i++){const x=(R()-.5)*150,z=(R()-.5)*150;if(inYard(x,z)||Math.abs(x-44)<5)continue;tree(near,x,z,.8+R()*.8,R());}
 for(let i=0;i<300;i++){const a=R()*Math.PI*2,r=82+R()*140;const x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(x-44)<6&&Math.abs(z)<120)continue;far.oy=hgt(x,z)-.2;tree(far,x,z,1+R()*1.2,R()*.9);}far.oy=0;
 const mk=(mb,shadow)=>{const m=mb.mesh();m.traverse(o=>{if(o.isMesh){o.castShadow=shadow;}});scene.add(m);return m;};
 mk(near,true);mk(far,false);}
/* Nebengebäude, Zaun, Fahrzeuge, Deko */
function car(mb,x,z,c,ry,type){
 type=type||0;const t=ry||0,cs=Math.cos(t),sn=Math.sin(t),dk='#1d2026';
 const P=(a,f)=>[x+cs*a+sn*f,z-sn*a+cs*f];
 const B=(a,y,f,w,h,d,col,glow)=>{const p=P(a,f);mb.B(p[0],y,p[1],w,h,d,col,t,glow);};
 const Wd=(a,y,f,w,h,d,col,flip)=>{const p=P(a,f);mb.W(p[0],y,p[1],w,h,d,col,t+(flip?Math.PI:0));};
 const L=type===3?4.8:type===1?4.5:type===2?3.9:4.4,gl='#7fb2cc',gd='#27323c';
 const bh=type===1?.66:type===3?.7:.5;
 B(0,.24,0,1.82,bh,L,c);                                   // Karosserie
 B(0,.24+bh,L/2-.62,1.7,.07,1.1,sh(c,.12));                // Motorhaube
 B(0,.24+bh,-L/2+.5,1.7,.07,.8,sh(c,.1));                  // Kofferraum
 const gh=type===3?.95:type===1?.52:.44,gz=type===3?0:-.1,gl2=type===3?3.4:type===1?2.5:1.9;  // Glashaus
 B(0,.24+bh+.07,gz,1.6,gh,gl2,c);
 B(0,.24+bh+.07+gh,gz,1.56,.07,gl2-.25,sh(c,.15));         // Dach
 if(type!==3){Wd(0,.24+bh+.07,gz+gl2/2,1.6,gh,.75,gd,true);Wd(0,.24+bh+.07,gz-gl2/2,1.6,gh,type===1?.2:.6,gd,false);}
 for(const s of [-1,1]){B(s*.82,.24+bh+.12,gz,.05,gh-.1,gl2-.5,gd);B(s*.83,.24+bh+.1,gz+gl2/2-.35,.05,gh-.08,.05,c);B(s*.83,.24+bh+.1,gz-gl2/2+.35,.05,gh-.08,.05,c);B(s*.83,.24+bh+.1,gz+.05,.05,gh-.08,.07,c);
  B(s*.915,.4,gz+.5,.02,bh-.2,.03,dk);B(s*.915,.4,gz-.6,.02,bh-.2,.03,dk);B(s*.93,.5,gz+.9,.07,.05,.18,'#cfd5dc');}
 B(0,.2,L/2,1.84,.28,.16,dk);B(0,.2,-L/2,1.84,.28,.16,dk);B(0,.24+bh*.55,L/2+.01,1.0,.2,.05,dk);B(0,.24+bh*.55,L/2+.02,.95,.04,.04,'#a9b0ba');
 B(-.66,.24+bh*.6,L/2+.01,.34,.13,.05,'#fff2c8',true);B(.66,.24+bh*.6,L/2+.01,.34,.13,.05,'#fff2c8',true);
 B(-.7,.24+bh*.7,-L/2-.01,.36,.12,.05,'#d83a2a',true);B(.7,.24+bh*.7,-L/2-.01,.36,.12,.05,'#d83a2a',true);B(0,.3,-L/2-.02,.5,.14,.03,'#f2f2f2');
 for(const s of [-1,1]){B(s*1.0,.24+bh+.2,L/2-1.15,.12,.1,.22,c);}
 for(const s of [-1,1])for(const f of [L/2-.95,-L/2+.95]){const p=P(s*.84,f);mb.Ch(p[0],.34,p[1],.34,.24,'x',dk,10);mb.Ch(p[0]+s*.1,.34,p[1],.2,.05,'x','#c5cbd4',8);B(s*.9,.5,f,.06,.34,.8,'#14161a');}}
function container(mb,x,y,z,col,ry){const t=ry||0,cs=Math.cos(t),sn=Math.sin(t);
 const P=(a,f)=>[x+cs*a+sn*f,z-sn*a+cs*f];const B=(a,yy,f,w,h,d,c)=>{const p=P(a,f);mb.B(p[0],yy,p[1],w,h,d,c,t);};
 B(0,y,0,2.44,2.55,6.06,col);const rb=sh(col,-.2);
 for(let i=0;i<9;i++){const f=-2.7+i*.675;B(1.235,y+.15,f,.06,2.25,.2,rb);B(-1.235,y+.15,f,.06,2.25,.2,rb);}
 B(0,y+2.55,0,2.5,.08,6.1,rb);B(0,y-.04,0,2.5,.12,6.1,'#2a2d34');
 B(0,y+.1,3.04,2.3,2.35,.06,sh(col,-.08));B(-.55,y+.15,3.1,.07,2.2,.05,'#cfd5dc');B(.55,y+.15,3.1,.07,2.2,.05,'#cfd5dc');B(0,y+.7,3.1,1.3,.05,.05,'#8d939d');B(0,y+1.6,3.1,1.3,.05,.05,'#8d939d');
 for(const sx of [-1,1])for(const sz of [-1,1])B(sx*1.2,y+2.4,sz*3.0,.18,.18,.18,'#2a2d34');}
function buildSite(){
 const mb=new MB();
 // Werkszaun-Modul: Betonsockel, verzinkte Pfosten mit Kappe, Maschendraht-Feld (Textur), Ober-/Unterriegel, Stacheldraht auf Auslegern
 const fcv=document.createElement('canvas');fcv.width=fcv.height=64;{const g=fcv.getContext('2d');g.clearRect(0,0,64,64);g.strokeStyle='rgba(150,158,170,1)';g.lineWidth=2.2;for(let k=-64;k<=128;k+=16){g.beginPath();g.moveTo(k,0);g.lineTo(k+64,64);g.stroke();g.beginPath();g.moveTo(k+64,0);g.lineTo(k,64);g.stroke();}}
 const ftex=new THREE.CanvasTexture(fcv);ftex.wrapS=ftex.wrapT=THREE.RepeatWrapping;
 const fenceMesh=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0);const t=ftex.clone();t.needsUpdate=true;t.repeat.set(L/1.0,1.8/1.0);const m=new THREE.Mesh(new THREE.PlaneGeometry(L,1.8),new THREE.MeshLambertMaterial({map:t,transparent:true,alphaTest:.4,side:THREE.DoubleSide,color:'#cfd6e0'}));m.position.set((x0+x1)/2,.3+.9,(z0+z1)/2);m.rotation.y=Math.atan2(-(z1-z0),x1-x0);scene.add(m);};
 const fence=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/2.5)),hz=Math.abs(z1-z0)<.01;
  const cx=(x0+x1)/2,cz=(z0+z1)/2;mb.B(cx,0,cz,hz?L+.3:.34,.3,hz?.34:L+.3,'#9a9fa8');           // Betonsockel
  for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;mb.B(x,0,z,.13,2.45,.13,'#8a939f');mb.B(x,2.45,z,.19,.07,.19,'#59606d');
   const ox=hz?0:(x0<0?1:-1)*.28,oz=hz?(z0<0?1:-1)*.28:0;mb.Beam(x,2.3,z,x+ox,2.7,z+oz,.05,'#8a939f');}
  mb.Beam(x0,2.2,z0,x1,2.2,z1,.07,'#8a939f');mb.Beam(x0,.42,z0,x1,.42,z1,.06,'#8a939f');
  const ox=hz?0:(x0<0?1:-1)*.28,oz=hz?(z0<0?1:-1)*.28:0;mb.Beam(x0+ox,2.7,z0+oz,x1+ox,2.7,z1+oz,.025,'#3a4150');mb.Beam(x0,2.55,z0,x1,2.55,z1,.025,'#3a4150');
  fenceMesh(x0,z0,x1,z1);};
 fence(-39.5,-32.5,39.5,-32.5);fence(-39.5,32.5,39.5,32.5);fence(-39.5,-32.5,-39.5,32.5);fence(39.5,-32.5,39.5,32.5);
 // Pförtnerhaus, Schranke, Waage an der Zufahrt (Nord-Ost)
 K.cabinOrModel(mb,'gatehouse',52,-41,4.4,3.2,2.9,{col:'#e7eaee',trim:'#2f6fb5',roof:'flat',door:{face:'z+',at:1.4},win:[{face:'z+',at:-.6,w:1.8,h:1.1},{face:'x-',at:0,w:1.6,h:1.1},{face:'x+',at:0,w:1.6,h:1.1},{face:'z-',at:0,w:1.8,h:1.1}],ac:true,acFace:'z-'});
 // Profi-Props (CC0/CC BY, ASSET_LICENSES.md): Lagerecke am Tor, nur wenn die Modelle eingebettet sind
 if(W3.hasModel&&W3.hasModel('prop_forklift')){const P=W3.placeModel;P('prop_forklift',66,-32,0,3.1,0,.5);P('prop_portable_generator',61.5,-38,0,.9,.9,2.6);P('prop_utility_box_02',48,-46,0,1.1,1.8,0);
  [[67.5,-37],[68.6,-36.5],[68,-38.2]].forEach(q=>P('prop_Barrel_01',q[0],q[1],.0,.0,.95,0));P('prop_plastic_crate_03',63,-35,.7,.7,.4,.3);}
 mb.B(49.6,0,-45.4,.3,1.2,.3,'#4a5160');mb.Beam(49.6,1.2,-45.4,49.8,4.2,-45.4,.14,'#d93a3a');for(let i=0;i<5;i++)mb.B(49.7,1.5+i*.55,-45.4,.16,.2,.16,'#f2f2f2');
 for(const [fz,fc] of [[-38.6,'#d93a3a'],[-40,'#f2f2f2'],[-41.4,'#2f6fb5']]){mb.C(50,0,fz,.07,7.5,'#aeb7c4',6);mb.B(50.1,6.2,fz+.5,.04,.6,1.0,fc);}
 // Bürogebäude (West, außerhalb) mit Parkplatz
 K.cabinOrModel(mb,'office',-54,2,12,8,7.2,{col:'#dfe3e8',trim:'#2f6fb5',roof:'flat',door:{face:'z+',at:0},louvFace:'z-',louvAt:-3,win:[{face:'z+',at:-4.4,w:1.1,h:1.5,y:1.0},{face:'z+',at:-3.0,w:1.1,h:1.5,y:1.0},{face:'z+',at:3.0,w:1.1,h:1.5,y:1.0},{face:'z+',at:4.4,w:1.1,h:1.5,y:1.0},{face:'x+',at:-2.6,w:1.2,h:1.5,y:1.0},{face:'x-',at:-2.6,w:1.2,h:1.5,y:1.0},{face:'x+',at:0,w:1.2,h:1.5,y:1.0},{face:'x-',at:0,w:1.2,h:1.5,y:1.0},{face:'x+',at:2.6,w:1.2,h:1.5,y:1.0},{face:'x-',at:2.6,w:1.2,h:1.5,y:1.0},{face:'z-',at:-4.2,w:1.2,h:1.5,y:1.0},{face:'z-',at:-1.4,w:1.2,h:1.5,y:1.0},{face:'z-',at:1.4,w:1.2,h:1.5,y:1.0},{face:'z-',at:4.2,w:1.2,h:1.5,y:1.0},{face:'z+',at:-4.4,w:1.1,h:1.5,y:4.3},{face:'z+',at:-3.0,w:1.1,h:1.5,y:4.3},{face:'z+',at:3.0,w:1.1,h:1.5,y:4.3},{face:'z+',at:4.4,w:1.1,h:1.5,y:4.3},{face:'x+',at:-2.6,w:1.2,h:1.5,y:4.3},{face:'x-',at:-2.6,w:1.2,h:1.5,y:4.3},{face:'x+',at:0,w:1.2,h:1.5,y:4.3},{face:'x-',at:0,w:1.2,h:1.5,y:4.3},{face:'x+',at:2.6,w:1.2,h:1.5,y:4.3},{face:'x-',at:2.6,w:1.2,h:1.5,y:4.3},{face:'z-',at:-4.2,w:1.2,h:1.5,y:4.3},{face:'z-',at:-1.4,w:1.2,h:1.5,y:4.3},{face:'z-',at:1.4,w:1.2,h:1.5,y:4.3},{face:'z-',at:4.2,w:1.2,h:1.5,y:4.3}],ac:true,acFace:'x-'});mb.B(-54,3.6,2+4.04,12,.12,.1,'#2f6fb5');
 mb.B(-54,0,2+5.5,4,.2,3,'#7d838e');mb.B(-55.8,0,2+6.7,.14,3.3,.14,'#59606d');mb.B(-52.2,0,2+6.7,.14,3.3,.14,'#59606d');mb.B(-54,3.3,2+5.5,4.4,.14,3.2,'#2f6fb5');
 for(let i=0;i<8;i++)car(mb,-62+(i%4)*3.4,13+Math.floor(i/4)*5.8,['#c63b3b','#3a6fc4','#f2f2f2','#2b2f3a','#e8b830','#3f9a6a','#9aa3b0','#e8e8e8'][i],0,i%4);
 // Parkplatz (Nord) mit Carport
 for(let i=0;i<14;i++){if(R()<.2)continue;const x=-34+(i%7)*2+.5,z=i<7?-43.2:-37.7;car(mb,x+.5,z,['#c63b3b','#3a6fc4','#f2f2f2','#2b2f3a','#e8b830','#3f9a6a','#9aa3b0'][Math.floor(R()*7)],i<7?Math.PI:0,Math.floor(R()*4));}
 for(const x of [-35,-27,-21,-12]){mb.B(x,0,-46.2,.14,2.6,.14,'#59606d');mb.B(x,0,-41.2,.14,2.6,.14,'#59606d');}mb.B(-23.5,2.6,-43.7,24,.14,5.2,'#2f6fb5');K.solar(mb,-23.5,2.8,-43.7,23,4.6,10);
 // Container-Lager, Trafostation, Wasserturm, Tanklager, Rundholz (Ost, hinter der Straße)
 const cc=['#c8553d','#2f6fb5','#d9a02a','#5a7d4a','#8d939d','#a83a3a','#3a8aa0'];
 for(let col=0;col<3;col++)for(let row=0;row<3;row++){const hgt=1+Math.floor(R()*3);for(let lv=0;lv<hgt;lv++)container(mb,54.5+col*2.7,lv*2.6,8+row*6.5,cc[Math.floor(R()*cc.length)],0);}
 for(let i=0;i<2;i++){const x=56+i*5;K.cabinOrModel(mb,'substation',x,-28.5,2.6,2.0,2.7,{col:'#b9bec7',trim:'#59606d',roof:'flat',door:{face:'z+',at:0},win:[]});for(const dx of [-.7,0,.7])mb.C(x+dx,2.95,-28.5,.14,.7,'#d9d0c0',6);}
 mb.B(61,0,-26,.2,7,.2,'#6b7480');mb.B(61,6.4,-26,3.2,.18,.18,'#6b7480');mb.B(61,5.6,-26,2.4,.14,.14,'#6b7480');
 if(W3.hasModel&&W3.hasModel('building_watertower'))W3.placeModel('building_watertower',66,-25,5,5,12.8,0);else{mb.C(64,0,-26,.5,11,'#9aa3af',10);mb.C(64,11,-26,2.4,2.8,'#c9d0da',16);mb.K(64,13.8,-26,2.6,1.2,'#7d8798',16);mb.C(64,9.6,-26,2.5,.2,'#6c7a8f',16);}
 for(const z of [28,31.5]){mb.Ch(58,1.4,z,1.2,5,'x','#d9d4c4',14);mb.B(56,0,z,.3,1.0,1.3,'#59606d');mb.B(60,0,z,.3,1.0,1.3,'#59606d');}mb.B(58,0,33.3,6.2,.4,1.2,'#8d939d');
 for(let r=0;r<3;r++)for(let k=0;k<5-r;k++){mb.Ch(-49+k*1.1+r*.55,.55+r*.95,-30,.52,8,'z',['#8a5f3a','#9a6c42','#7a5232'][(k+r)%3],8);}
 mb.K(-46,0,-46,5.5,3.2,'#c98f3a',9);mb.K(-43,0,-47.5,4.0,2.4,'#d9a24a',8);
 for(let i=0;i<48;i++){mb.B(40.7,0,-60+i*2.5,.9,.8,2.4,'#3f8f46');}
 // Werkhof-Details: Paletten, Poller, Schilder, Rohrbrücke, Hecke
 for(let i=0;i<14;i++){const px=-30+(i%7)*2.3,pz=-30.6+Math.floor(i/7)*1.6,hh=1+Math.floor(R()*3);mb.B(px,0,pz,1.2,.14,1.0,'#b58a55');for(let k=0;k<3;k++)mb.B(px,.14,pz-.4+k*.4,1.2,.08,.12,'#9a7344');
  for(let l=0;l<hh;l++)mb.B(px,.22+l*.42,pz,1.05,.4,.88,['#d9c9a3','#c9b88c','#e4e0d4'][(i+l)%3]);mb.B(px,.22,pz,1.1,.05,.92,'#8da4c4');}
 for(let i=0;i<9;i++){const bx=44+Math.floor(i/3)*0,bz=-52+i*1.9;if(bz>-35)break;mb.C(bx,0,bz,.14,.9,'#e8b830',8);mb.C(bx,.55,bz,.15,.12,'#2a2d34',8);}
 for(const [sx,sz,c] of [[47,-44,'#2f6fb5'],[36,-30,'#d93a3a'],[-37,-30,'#2a8a42']]){mb.B(sx,0,sz,.08,2.2,.08,'#59606d');mb.B(sx,1.5,sz,.05,.7,.7,c);mb.B(sx,1.78,sz,.06,.18,.5,'#ffffff');}
 for(let i=0;i<7;i++){const rx=-36+i*5.5;mb.B(rx,0,-34.2,.2,4.0,.2,'#59606d');mb.B(rx,3.8,-34.2,.2,.14,2.0,'#59606d');}
 for(const [hy,hc] of [[3.9,'#b8c0cc'],[3.55,'#c8553d'],[3.2,'#3a8aa0']])mb.Beam(-36,hy+.1,-34.2,-3,hy+.1,-34.2,.13,hc);
 for(let i=0;i<30;i++){mb.C(-41.5,0,-30+i*2.0,.55+R()*.25,.7+R()*.4,['#2a5a30','#3a6a38','#4a7a3c'][i%3],7);}
 // Werbetafel an der Straße
 const lb=document.createElement('canvas');lb.width=512;lb.height=160;const g=lb.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,512,160);g.fillStyle='#2a8a42';g.fillRect(0,0,512,22);g.fillRect(0,138,512,22);g.fillStyle='#26304a';g.font='900 66px system-ui';g.textAlign='center';g.fillText('LIGNATHERM',256,92);g.font='700 26px system-ui';g.fillStyle='#4a5160';g.fillText('Holzfaser-Dämmstoffe',256,124);
 mb.B(50.5,0,0,.3,5.4,.3,'#59606d');mb.B(50.5,0,-7.6,.3,5.4,.3,'#59606d');mb.B(50.4,3.0,-3.8,.3,3.2,7.6,'#3a4150');
 const m=mb.mesh();m.traverse(o=>{if(o.isMesh){o.castShadow=true;}});scene.add(m);
 const sgn=new THREE.Mesh(new THREE.PlaneGeometry(7.2,2.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(lb)}));sgn.rotation.y=Math.PI/2;sgn.position.set(50.72,4.6,-3.8);scene.add(sgn);
}
W3.buildStatic=function(){
 const far=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000),new THREE.MeshLambertMaterial({color:'#7d9a6a'}));far.rotation.x=-Math.PI/2;far.position.y=-.6;scene.add(far);
 W3.buildEnv();buildSite();
 // Straßenlampen (gemergt, wächst mit Fortschritt)
 W3.lampSpots=[];for(let x=-32.5;x<=19.5;x+=13){for(const z of [-19.5,-6.5,6.5,19.5]){W3.lampSpots.push([x+6.5,z,0]);}}for(let z=-60;z<=60;z+=15)W3.lampSpots.push([Math.abs(z)<=30?37.85:41.2,z,Math.PI*.5]);
 W3.lampGroup=new THREE.Group();scene.add(W3.lampGroup);W3.lampN=-1;
 W3.setLamps=function(n){if(n===W3.lampN)return;W3.lampN=n;W3.lampGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();});W3.lampGroup.clear();
  const lm=new MB();W3.lampSpots.slice(0,n).forEach(([x,z,r])=>{const sx=Math.sin(r),cz=Math.cos(r);lm.C(x,0,z,.12,5.6,'#59606d',6);lm.Beam(x,5.4,z,x+sx*.9,5.9,z+cz*.9,.09,'#59606d');lm.B(x+sx*1.1,5.75,z+cz*1.1,.6,.14,.34,'#ffe9a8',r,true);lm.B(x+sx*1.1,5.85,z+cz*1.1,.7,.08,.44,'#3a4150',r);});
  W3.lampGroup.add(lm.mesh());
  if(!W3.poolMat){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,220,150,.95)');gr.addColorStop(.45,'rgba(255,200,120,.35)');gr.addColorStop(1,'rgba(255,190,110,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
   W3.poolMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});}
  const gm=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),W3.poolMat,Math.max(1,n)),d=new THREE.Object3D();
  W3.lampSpots.slice(0,n).forEach(([x,z,r],i)=>{d.position.set(x+Math.sin(r)*1.1,.5,z+Math.cos(r)*1.1);d.scale.set(11,1,11);d.updateMatrix();gm.setMatrixAt(i,d.matrix);});gm.count=n;gm.frustumCulled=false;gm.renderOrder=3;W3.lampGroup.add(gm);};
};
/* Qualitätslabor westlich vom Büro: Bauplatz bis die Presse steht, danach ein Gebäude, das mit S.lab.lv wächst. */
let labSig='',labGrp=null;
function dropLab(g){if(!g)return;scene.remove(g);g.traverse(o=>{if(o.geometry&&!(W3.isShared&&W3.isShared(o.geometry)))o.geometry.dispose();
 (o.material?(Array.isArray(o.material)?o.material:[o.material]):[]).forEach(m=>{if(!m||m===W3.MAT||m===W3.glowMat||m===W3.winMat||(W3.isShared&&W3.isShared(m)))return;if(m.map&&!(W3.isShared&&W3.isShared(m.map)))m.map.dispose();m.dispose();});});}
function labSign(text,sub){const c=document.createElement('canvas');c.width=512;c.height=sub?180:140;const g=c.getContext('2d');g.fillStyle='#f4f7fb';g.fillRect(0,0,512,c.height);g.fillStyle='#1d6aa5';g.fillRect(0,0,512,26);g.fillRect(0,c.height-26,512,26);g.fillStyle='#1a2744';g.font='900 72px system-ui';g.textAlign='center';g.fillText(text,256,sub?88:96);if(sub){g.font='700 32px system-ui';g.fillStyle='#3d4e68';g.fillText(sub,256,132);}return new THREE.CanvasTexture(c);}
W3.syncLab=function(){if(typeof S==='undefined'||!S)return;if(typeof labInit==='function')labInit();
 const on=typeof labActive==='function'&&labActive()?1:0,lv=(S.lab&&S.lab.lv)||0,sig=on+':'+lv;if(sig===labSig&&labGrp)return;labSig=sig;dropLab(labGrp);labGrp=new THREE.Group();
 const mb=new MB(),x=-54,z=-18;
 if(!on){mb.B(x,0,z,12,.16,8.2,'#c9c3b4');for(const [dx,dz] of [[-5.4,3.6],[5.4,3.6],[-5.4,-3.6],[5.4,-3.6]])mb.B(x+dx,0,z+dz,.14,1.15,.14,'#8d939d');
  labGrp.add(mb.mesh());const sg=new THREE.Mesh(new THREE.PlaneGeometry(5.4,1.9),new THREE.MeshBasicMaterial({map:labSign('LABOR','mit der Presse')}));sg.position.set(x,2.15,z+4.2);labGrp.add(sg);}
 else{const h=lv>=4?6.7:5.3;
  K.cabin(mb,x,z,10.6,7.2,h,{col:'#e7eef6',trim:'#1d6aa5',roof:'flat',door:{face:'z+',at:-2.4},
   win:[{face:'z+',at:-4.3,w:1.25,h:1.15,y:1.35},{face:'z+',at:.2,w:1.35,h:1.15,y:1.35},{face:'z+',at:2.6,w:1.2,h:1.15,y:1.35},{face:'z+',at:4.15,w:1.05,h:1.15,y:1.35},
    {face:'z+',at:-4.3,w:1.25,h:1.05,y:3.75},{face:'z+',at:.2,w:1.35,h:1.05,y:3.75},{face:'z+',at:2.6,w:1.2,h:1.05,y:3.75},
    {face:'x+',at:-1.5,w:1.2,h:1.15,y:1.35},{face:'x+',at:1.4,w:1.2,h:1.15,y:1.35},{face:'x+',at:0,w:1.3,h:1.0,y:3.7},
    {face:'x-',at:-1.2,w:1.3,h:1.15,y:1.35},{face:'x-',at:1.6,w:1.2,h:1.15,y:1.35},{face:'z-',at:-2.2,w:1.3,h:1.0,y:3.65},{face:'z-',at:2,w:1.3,h:1.0,y:3.65}],ac:lv>=2,acFace:'x+'});
  mb.B(x-3.2,h,z-1.6,1.5,.55,1.2,'#d5dbe3');mb.C(x-3.2,h+.55,z-1.6,.26,1.35,'#c5ccd6',8);mb.C(x-3.2,h+1.85,z-1.6,.4,.14,'#8d96a6',8);
  if(lv>=3){mb.B(x+6.5,0,z-1.1,2.5,3.3,3.5,'#f4f7fb');mb.B(x+6.5,1.25,z+.68,2.15,1.25,.08,'#9fd0ea',0,2);mb.B(x+5.2,0,z-1.1,.12,3.3,.14,'#1d6aa5');}
  if(lv>=6){mb.B(x-1,h+.12,z+2.1,2.3,.4,1.2,'#d5dbe3');mb.B(x+1.6,h+.1,z-2.1,1.7,.28,1.1,'#c9d0da');mb.B(x,h+.5,z,.2,1.6,.2,'#1d6aa5');}
  labGrp.add(mb.mesh());const sg=new THREE.Mesh(new THREE.PlaneGeometry(4.2,1.15),new THREE.MeshBasicMaterial({map:labSign('LABOR','')}));sg.position.set(x-1.1,h-.35,z+3.72);labGrp.add(sg);}
 scene.add(labGrp);W3.labPos=[x,on?(lv>=4?7.6:6.1):3.1,z];W3.shadowDirty=true;};
})();
