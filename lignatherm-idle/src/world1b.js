/* Teil 1b: Bodentextur, Umland (Felder, Hügel, Wald) und Werksgelände mit Nebengebäuden */
(function(){
const {scene,MB,COL,R}=W3,K=W3.kit,sh=K.sh;
const WORLD=130,N=2048;
const px=v=>(v+WORLD/2)/WORLD*N,S=N/WORLD;
function groundTex(){
 const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
 // Gras mit Flächen-Variation
 g.fillStyle='#5e9e50';g.fillRect(0,0,N,N);
 for(let i=0;i<420;i++){const gx=R()*N,gy=R()*N,r=40+R()*120;g.fillStyle=['rgba(120,170,70,.22)','rgba(40,110,60,.2)','rgba(170,190,90,.14)','rgba(60,120,70,.18)'][i%4];g.beginPath();g.ellipse(gx,gy,r,r*(.5+R()*.5),R()*3,0,7);g.fill();}
 for(let i=0;i<9000;i++){g.fillStyle=R()<.5?'rgba(255,255,255,.05)':'rgba(20,70,25,.09)';g.fillRect(R()*N,R()*N,2+R()*6,2+R()*10);}
 const rect=(x0,z0,x1,z1,col)=>{g.fillStyle=col;g.fillRect(px(x0),px(z0),(x1-x0)*S,(z1-z0)*S);};
 const spk=(x0,z0,x1,z1,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=R()<.5?`rgba(255,255,255,${a})`:`rgba(0,0,0,${a*1.3})`;g.fillRect(px(x0+R()*(x1-x0)),px(z0+R()*(z1-z0)),1+R()*3,1+R()*3);}};
 const line=(x0,z0,x1,z1)=>{g.beginPath();g.moveTo(px(x0),px(z0));g.lineTo(px(x1),px(z1));g.stroke();};
 // Erweiterungsflächen (Schotter) Nord/Süd-Ost
 for(const [a,b,c2,d] of [[40.5,-29,62,-14],[40.5,14,62,28]]){rect(a,b,c2,d,'#a39c82');spk(a,b,c2,d,2600,.18);g.strokeStyle='#d4b020';g.lineWidth=4;g.setLineDash([14,10]);g.strokeRect(px(a)+4,px(b)+4,(c2-a)*S-8,(d-b)*S-8);g.setLineDash([]);}
 // Betonhof
 rect(-40,-29,40,28,'#979ea8');spk(-40,-29,40,28,16000,.07);
 g.strokeStyle='rgba(60,66,76,.3)';g.lineWidth=1.3;for(let x=-40;x<=40;x+=6)line(x,-29,x,28);for(let z=-29;z<=28;z+=6)line(-40,z,40,z);
 g.strokeStyle='rgba(255,255,255,.1)';for(let x=-40;x<=40;x+=6)line(x+.12,-29,x+.12,28);
 for(let i=0;i<46;i++){g.fillStyle='rgba(30,34,42,.16)';g.beginPath();g.ellipse(px(-38+R()*76),px(-27+R()*53),(4+R()*14)*S/6,(2+R()*7)*S/6,R()*3,0,7);g.fill();}
 for(let i=0;i<30;i++){g.strokeStyle='rgba(30,34,42,.4)';g.lineWidth=1;g.beginPath();let cx=px(-38+R()*76),cy=px(-27+R()*53);g.moveTo(cx,cy);for(let k=0;k<5;k++){cx+=(R()-.5)*34;cy+=(R()-.5)*34;g.lineTo(cx,cy);}g.stroke();}
 g.strokeStyle='#5a606b';g.lineWidth=6;g.strokeRect(px(-40),px(-29),80*S,57*S);
 g.strokeStyle='#c8ccd2';g.lineWidth=2;g.strokeRect(px(-40)+4,px(-29)+4,80*S-8,57*S-8);
 // Stationssockel mit Sicherheitsmarkierung
 for(const [x,z] of W3.POS){rect(x-4.8,z-4.8,x+4.8,z+4.8,'#868d98');spk(x-4.8,z-4.8,x+4.8,z+4.8,900,.09);g.strokeStyle='#e0b422';g.lineWidth=3;g.strokeRect(px(x-4.55),px(z-4.55),9.1*S,9.1*S);g.strokeStyle='rgba(40,44,52,.5)';g.lineWidth=2;g.strokeRect(px(x-4.8),px(z-4.8),9.6*S,9.6*S);}
 // Straßen
 const asphalt='#3d424d';
 const road=(x0,z0,x1,z1)=>{rect(x0,z0,x1,z1,asphalt);spk(x0,z0,x1,z1,Math.round((x1-x0)*(z1-z0)*9),.11);};
 const roads=[[-62,-12.5,40,-7.5],[-62,6.5,40,11.5],[-62,23.5,40,28.5],[-20.5,-29,-15.5,28.5],[15.5,-29,20.5,28.5],[40,-12.5,62,11.5]];
 roads.forEach(r=>road(...r));
 // Bordsteine + Ränder
 g.lineWidth=3;g.strokeStyle='#b9bec6';
 for(const [x0,z0,x1,z1] of roads){const horiz=(x1-x0)>(z1-z0);if(horiz){line(x0,z0,x1,z0);line(x0,z1,x1,z1);}else{line(x0,z0,x0,z1);line(x1,z0,x1,z1);}}
 g.lineWidth=2.2;g.strokeStyle='#f1f1f1';
 for(const z of [-12.1,-7.9,6.9,11.1,23.9,28.1])line(-62,z,40,z);for(const x of [-20.1,-15.9,15.9,20.1])line(x,-29,x,28.5);
 g.setLineDash([22,18]);g.lineWidth=3;g.strokeStyle='#f0c230';line(-62,-10,40,-10);line(-62,9,40,9);line(-62,26,40,26);line(-18,-29,-18,28.5);line(18,-29,18,28.5);line(40,0,62,0);g.setLineDash([]);
 // Reifenspuren + Flicken + Gullys
 g.strokeStyle='rgba(15,17,22,.25)';g.lineWidth=5;for(const z of [-11.2,-8.8,7.8,10.2]){line(-60,z,38,z);}
 for(let i=0;i<14;i++){const x=-55+R()*90,z=[-10,9,26][i%3]+(R()-.5)*3;g.fillStyle='rgba(20,22,28,.28)';g.fillRect(px(x),px(z),(2+R()*4)*S/2,(1+R()*2)*S/2);}
 for(const [x,z] of [[-30,-8.3],[-5,-8.3],[25,-8.3],[-30,10.7],[-5,10.7],[25,10.7],[-17,-18],[17,-18],[-17,2],[17,2],[-17,18],[17,18]]){g.fillStyle='#2c3038';g.beginPath();g.arc(px(x),px(z),.55*S,0,7);g.fill();g.strokeStyle='#5d6470';g.lineWidth=2;g.stroke();g.beginPath();g.moveTo(px(x)-.5*S,px(z));g.lineTo(px(x)+.5*S,px(z));g.stroke();}
 // Zebrastreifen
 g.fillStyle='#f1f1f1';for(let i=0;i<8;i++){g.fillRect(px(-14.4+i*.9),px(-12.4),.5*S,4.8*S);}for(let i=0;i<5;i++){g.fillRect(px(-20.4),px(7+i*.9),4.8*S,.5*S);}
 // Haltelinie + Pfeile
 g.fillStyle='#f1f1f1';g.fillRect(px(36),px(-12.4),.5*S,2.2*S);g.fillRect(px(36),px(6.9),.5*S,2.2*S);
 for(const [x,z] of [[30,-8.6],[30,10.4]]){g.beginPath();g.moveTo(px(x)+8,px(z));g.lineTo(px(x)-10,px(z)-14);g.lineTo(px(x)-10,px(z)-5);g.lineTo(px(x)-26,px(z)-5);g.lineTo(px(x)-26,px(z)+5);g.lineTo(px(x)-10,px(z)+5);g.lineTo(px(x)-10,px(z)+14);g.closePath();g.fill();}
 // Parkplatz
 rect(-39,14,-23,27,'#4a505b');spk(-39,14,-23,27,2600,.1);g.strokeStyle='#f1f1f1';g.lineWidth=2;
 for(let i=0;i<=8;i++){line(-38+i*1.8,14.5,-38+i*1.8,19.5);line(-38+i*1.8,21.5,-38+i*1.8,26.5);}
 g.fillStyle='#4a86e8';g.fillRect(px(-37.9),px(15),1.5*S,2*S);
 // Verladezonen
 const hatch=(x0,z0,x1,z1)=>{g.save();g.beginPath();g.rect(px(x0),px(z0),(x1-x0)*S,(z1-z0)*S);g.clip();g.strokeStyle='rgba(255,200,30,.9)';g.lineWidth=5;g.setLineDash([]);for(let t=-40;t<60;t+=2.2)line(x0+t,z0,x0+t+(z1-z0),z1);g.restore();};
 hatch(-14,4.6,-4,6.4);hatch(-32,-13.4,-22,-12.4);
 // Fahrzeugwaage
 rect(41,-12.3,51,-7.7,'#8d949e');g.strokeStyle='#e0b422';g.lineWidth=3;g.strokeRect(px(41.3),px(-12.0),9.4*S,4.0*S);g.fillStyle='#5a606b';for(let i=0;i<4;i++)g.fillRect(px(42+i*2.4),px(-12.1),.18*S,4.2*S);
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
 g.strokeStyle='#4a505b';g.lineWidth=9*ss;g.beginPath();g.moveTo(q(-300),q(-8));g.lineTo(q(-62),q(-10));g.moveTo(q(62),q(0));g.lineTo(q(300),q(12));g.stroke();
 g.setLineDash([10,9]);g.strokeStyle='#f1f1f1';g.lineWidth=1.2;g.beginPath();g.moveTo(q(62),q(0));g.lineTo(q(300),q(12));g.moveTo(q(-300),q(-8));g.lineTo(q(-62),q(-10));g.stroke();g.setLineDash([]);
 // Wald-Flecken (dunkel)
 for(let i=0;i<70;i++){g.fillStyle=R()<.5?'rgba(30,90,50,.22)':'rgba(40,100,55,.18)';g.beginPath();g.ellipse(R()*M,R()*M,(10+R()*30)*ss/2,(8+R()*22)*ss/2,R()*3,0,7);g.fill();}
 const tx=new THREE.CanvasTexture(c);tx.anisotropy=2;return tx;}
function buildHills(){
 const mb=new MB();
 for(let i=0;i<22;i++){const a=i/22*Math.PI*2+R()*.2,r=240+R()*40,h=26+R()*38,w=48+R()*44;const x=Math.cos(a)*r,z=Math.sin(a)*r;
  mb.K(x,-4,z,w,h,'#6f9a62',6);mb.K(x,h*.35,z,w*.62,h*.7,'#5c8a58',6);if(h>45)mb.K(x,h*.78,z,w*.22,h*.3,'#dfe6ee',6);}
 const m=mb.mesh();m.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.material=new THREE.MeshLambertMaterial({vertexColors:true,fog:true});}});scene.add(m);}
function buildForest(){
 const near=new MB(),far=new MB();
 const inYard=(x,z)=>x>-44&&x<66&&z>-32&&z<31;
 const tree=(mb,x,z,s,k)=>{
  if(k<.7){mb.C(x,0,z,.26*s,1.3*s,'#6b4a26',5);const g=['#2b7a46','#33884e','#3f9a58'];for(let j=0;j<3;j++)mb.K(x,(.9+j*1.2)*s,z,(1.9-j*.42)*s,2.0*s,g[j],6);}
  else if(k<.9){mb.C(x,0,z,.22*s,1.2*s,'#6b4a26',5);mb.C(x,1.0*s,z,1.45*s,1.6*s,['#5fae4e','#7cbc46','#4f9e4a'][Math.floor(R()*3)],8,.4);mb.C(x+.6*s,1.4*s,z+.3*s,.9*s,1.0*s,'#6fb852',7,.4);}
  else{mb.C(x,0,z,.2*s,2.4*s,'#c9c2b0',5);mb.C(x,2.0*s,z,1.1*s,1.8*s,'#8fc25a',7,.35);}};
 for(let i=0;i<230;i++){const x=(R()-.5)*150,z=(R()-.5)*150;if(inYard(x,z)||(Math.abs(z+10)<5&&x<-40)||(Math.abs(z-9)<5&&x<-40)||(Math.abs(z+10)<6&&x>40)||(Math.abs(z-3)<10&&x>40&&x<64&&Math.abs(z)<12))continue;
  if(x>40&&x<64&&((z>-29&&z<-14)||(z>14&&z<28)))continue;tree(near,x,z,.8+R()*.8,R());}
 for(let i=0;i<300;i++){const a=R()*Math.PI*2,r=82+R()*140;const x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(z)<8&&Math.abs(x)>60)continue;tree(far,x,z,1+R()*1.2,R()*.9);}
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
 // Zaun (Maschendraht-Optik: Pfosten + 2 Holme + Stacheldraht)
 const fence=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/2.5);for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;mb.B(x,0,z,.14,2.1,.14,'#6b7480');}mb.Beam(x0,1.95,z0,x1,1.95,z1,.07,'#9aa3af');mb.Beam(x0,.9,z0,x1,.9,z1,.06,'#9aa3af');mb.Beam(x0,.2,z0,x1,.2,z1,.05,'#9aa3af');mb.Beam(x0,2.15,z0,x1,2.15,z1,.04,'#4a5160');};
 fence(-40.5,-29.5,-40.5,-13.2);fence(-40.5,-6.8,-40.5,5.4);fence(-40.5,12.8,-40.5,22.2);fence(-40.5,-29.5,40.5,-29.5);fence(40.5,-29.5,40.5,-13.2);fence(40.5,-6.8,40.5,5.4);fence(40.5,12.8,40.5,28.5);fence(-40.5,28.5,40.5,28.5);fence(-40.5,24.5,-40.5,28.5);
 // Pförtnerhaus + Schranke + Flaggen (Ost-Einfahrt)
 K.hall(mb,44.5,-4.6,3.6,3.4,3.0,'#e7eaee',{trim:'#2f6fb5',winx:[1.1,2.4],win:[1.1,2.4],ribs:false});mb.B(44.5,3.4,-4.6,4.0,.3,3.8,'#2f6fb5');
 mb.B(42.8,0,-7.0,.3,1.2,.3,'#4a5160');mb.Beam(42.8,1.2,-7.0,42.9,4.2,-7.0,.14,'#d93a3a');for(let i=0;i<5;i++)mb.B(42.85,1.5+i*.55,-7.0,.16,.2,.16,'#f2f2f2');
 for(const [fx,fz,fc] of [[41.2,-3.2,'#d93a3a'],[41.2,-4.6,'#f2f2f2'],[41.2,-6.0,'#2f6fb5']]){mb.C(fx,0,fz,.07,7.5,'#aeb7c4',6);mb.B(fx+.5,6.2,fz,1.0,.6,.04,fc);}
 // Bürogebäude außerhalb (West) mit Verglasung
 K.hall(mb,-53,2,12,8,7.2,'#dfe3e8',{trim:'#2f6fb5',win:[.9,6.4],winx:[.9,6.4],ribs:false,hvac:[[-3,0],[2,1]]});mb.B(-53,.9,2+4.04,12,.2,.12,'#2f6fb5');mb.B(-53,3.9,2+4.04,12,.2,.12,'#2f6fb5');
 mb.B(-53,0,2+5.5,4,.2,3,'#7d838e');mb.B(-54.8,0,2+6.7,.14,3.3,.14,'#59606d');mb.B(-51.2,0,2+6.7,.14,3.3,.14,'#59606d');mb.B(-53,3.3,2+5.5,4.4,.14,3.2,'#2f6fb5');
 for(let i=0;i<8;i++)car(mb,-60+(i%4)*3.3,12+Math.floor(i/4)*5.8,['#c63b3b','#3a6fc4','#f2f2f2','#2b2f3a','#e8b830','#3f9a6a','#9aa3b0','#e8e8e8'][i],0,i%4);
 // Parkplatz innen
 for(let i=0;i<14;i++){if(R()<.15)continue;const x=-38+(i%7)*1.8,z=i<7?17:24.2;car(mb,x+.9,z,['#c63b3b','#3a6fc4','#f2f2f2','#2b2f3a','#e8b830','#3f9a6a','#9aa3b0'][Math.floor(R()*7)],i<7?Math.PI:0,Math.floor(R()*4));}
 // Carport
 for(const x of [-38,-30,-24]){mb.B(x,0,15.4,.14,2.6,.14,'#59606d');mb.B(x,0,19.0,.14,2.6,.14,'#59606d');}mb.B(-31,2.6,17.2,15,.14,4.6,'#2f6fb5');K.solar(mb,-31,2.8,17.2,14,4,7);
 // Container (Süd-Ost)
 const cc=['#c8553d','#2f6fb5','#d9a02a','#5a7d4a','#8d939d','#a83a3a','#3a8aa0'];
 for(let col=0;col<7;col++)for(let row=0;row<2;row++){const hgt=1+Math.floor(R()*3);for(let lv=0;lv<hgt;lv++)container(mb,43.4+col*2.7,lv*2.6,18.4+row*6.5,cc[Math.floor(R()*cc.length)],0);}
 // Trafostation (Nord-Ost)
 for(let i=0;i<2;i++){const x=45+i*5;mb.B(x,0,-25,2.2,2.4,1.6,'#8d939d');for(let k=0;k<6;k++)mb.B(x-.9+k*.36,.3,-24.15,.16,1.8,.1,'#59606d');mb.B(x,2.4,-25,2.4,.18,1.8,'#5a606b');for(const dx of [-.6,0,.6])mb.C(x+dx,2.6,-25,.14,.7,'#d9d0c0',6);}
 mb.B(50,0,-22,.2,7,.2,'#6b7480');mb.B(50,6.4,-22,3.2,.18,.18,'#6b7480');mb.B(50,5.6,-22,2.4,.14,.14,'#6b7480');
 K.hall(mb,56,-24,4,3.4,3.6,'#cfd4da',{trim:'#59606d',ribs:false,doorsZ:[[0,2,2.6]]});
 // Wasserturm
 mb.C(58,0,-26,.5,11,'#9aa3af',10);mb.C(58,11,-26,2.4,2.8,'#c9d0da',16);mb.K(58,13.8,-26,2.6,1.2,'#7d8798',16);mb.C(58,9.6,-26,2.5,.2,'#6c7a8f',16);
 // Tanklager (Diesel)
 for(const z of [20,23.5]){mb.Ch(50,1.4,z,1.2,5,'x','#d9d4c4',14);mb.B(48,0,z,.3,1.0,1.3,'#59606d');mb.B(52,0,z,.3,1.0,1.3,'#59606d');}
 mb.B(50,0,25.3,6.2,.4,1.2,'#8d939d');
 // Rundholzlager (Stämme)
 for(let r=0;r<3;r++)for(let k=0;k<5-r;k++){mb.Ch(47+k*1.1+r*.55,.55+r*.95,-18.5,.52,8,'z',['#8a5f3a','#9a6c42','#7a5232'][(k+r)%3],8);}
 for(let r=0;r<2;r++)for(let k=0;k<4-r;k++){mb.Ch(47+k*1.1+r*.55,.55+r*.95,-22,.52,8,'z',['#8a5f3a','#9a6c42','#7a5232'][(k+r+1)%3],8);}
 // Hackschnitzel-Halde (Außenlager)
 mb.K(-44.5,0,-25,5.5,3.2,'#c98f3a',9);mb.K(-41.8,0,-26.5,4.0,2.4,'#d9a24a',8);
 // Betonleitplanken + Poller an Verladezone
 for(let i=0;i<6;i++)mb.B(-14.5+i*1.9,0,4.0,1.8,.8,.5,'#aeb3bb');for(let i=0;i<5;i++){mb.C(-31.5+i*2.4,0,-13.8,.14,.9,'#f2c12a',6);}
 // Hecken + Büsche entlang der Straße
 for(let i=0;i<13;i++){mb.B(-62+i*2.6,0,-14.6,2.4,.9,.8,'#3f8f46');mb.B(-62+i*2.6,0,5.4,2.4,.9,.8,'#3f8f46');}
 // Werbetafel
 const lb=document.createElement('canvas');lb.width=512;lb.height=160;const g=lb.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,512,160);g.fillStyle='#2a8a42';g.fillRect(0,0,512,22);g.fillRect(0,138,512,22);g.fillStyle='#26304a';g.font='900 66px system-ui';g.textAlign='center';g.fillText('LIGNATHERM',256,92);g.font='700 26px system-ui';g.fillStyle='#4a5160';g.fillText('Holzfaser-Dämmstoffe',256,124);
 mb.B(40.5,0,-15.6,.3,5.4,.3,'#59606d');mb.B(40.5,0,-22.4,.3,5.4,.3,'#59606d');mb.B(40.4,3.0,-19,.3,3.2,7.6,'#3a4150');
 const m=mb.mesh();m.traverse(o=>{if(o.isMesh){o.castShadow=true;}});scene.add(m);
 const sgn=new THREE.Mesh(new THREE.PlaneGeometry(7.2,2.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(lb)}));sgn.rotation.y=Math.PI/2;sgn.position.set(40.62,4.6,-19);scene.add(sgn);
}
W3.buildStatic=function(){
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(WORLD,WORLD),new THREE.MeshLambertMaterial({map:groundTex()}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 const ter=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshLambertMaterial({map:terrainTex()}));ter.rotation.x=-Math.PI/2;ter.position.y=-.1;scene.add(ter);
 const far=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400),new THREE.MeshLambertMaterial({color:'#6a9a4e'}));far.rotation.x=-Math.PI/2;far.position.y=-.3;scene.add(far);
 buildHills();buildForest();buildSite();
 // Straßenlampen (gemergt, wächst mit Fortschritt)
 W3.lampSpots=[];for(let x=-36;x<=36;x+=9){W3.lampSpots.push([x,-6.6,0],[x,12.0,Math.PI]);}for(let z=-26;z<=24;z+=10){W3.lampSpots.push([-14.4,z,Math.PI*.5],[21.4,z,-Math.PI*.5]);}
 W3.lampGroup=new THREE.Group();scene.add(W3.lampGroup);W3.lampN=-1;
 W3.setLamps=function(n){if(n===W3.lampN)return;W3.lampN=n;W3.lampGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();});W3.lampGroup.clear();
  const lm=new MB();W3.lampSpots.slice(0,n).forEach(([x,z,r])=>{const sx=Math.sin(r),cz=Math.cos(r);lm.C(x,0,z,.12,5.6,'#59606d',6);lm.Beam(x,5.4,z,x+sx*.9,5.9,z+cz*.9,.09,'#59606d');lm.B(x+sx*1.1,5.75,z+cz*1.1,.6,.14,.34,'#ffe9a8',r,true);lm.B(x+sx*1.1,5.85,z+cz*1.1,.7,.08,.44,'#3a4150',r);});
  W3.lampGroup.add(lm.mesh());};
};
})();
