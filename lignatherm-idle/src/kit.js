/* Detail-Baukasten: realistische Industrie-Bauteile aus gemergten Primitiven.
   Die Kamera sieht die +x- und +z-Seiten, dort sitzt der Großteil der Details. */
(function(){
const MB=W3.MB;const K={};
/* ===== Kleingebäude (Pförtner, Steuerkabine, Technikraum, Schaltschrank-Haus) =====
   K.cabin(mb,x,z,w,d,h,{col,trim,roof:'flat'|'gable',ry,door:{face,at},win:[{face,at,w,h}],ac,glassCol})
   Sockel, Fassadenfugen, Eckprofile, Dachüberstand mit Blende/Regenrinne, Tür mit Zarge/Vordach/Stufen, Fenster mit Rahmen/Kreuz/Fensterbank. ry nur Vielfache von 90°. */
const WV=(c,s)=>{const f=.62+.38*(((Math.sin(s*12.9898)*43758.5453)%1+1)%1);const n=parseInt(c.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v*f).toString(16).padStart(2,'0')).join('');};
K.cabin=(mb,x,z,w,d,h,o)=>{o=o||{};const col=o.col||'#dfe3e8',trim=o.trim||'#2f6fb5',ry=o.ry||0,cs=Math.cos(ry),sn=Math.sin(ry);
 const P=(a,f)=>[x+a*cs+f*sn,z-a*sn+f*cs];
 const Bl=(a,y,f,bw,bh,bd,c,gl)=>{const p=P(a,f);mb.B(p[0],y,p[1],bw,bh,bd,c,ry,gl);};
 // Seitenflächen-Helfer: tangential t, Höhe y, Vorsprung e, Breite bw, Höhe bh, Tiefe bd
 const FB=(face,t,y,e,bw,bh,bd,c,gl)=>{if(face==='z+')Bl(t,y,d/2+e,bw,bh,bd,c,gl);else if(face==='z-')Bl(-t,y,-d/2-e,bw,bh,bd,c,gl);else if(face==='x+')Bl(w/2+e,y,t,bd,bh,bw,c,gl);else Bl(-w/2-e,y,-t,bd,bh,bw,c,gl);};
 const rc=sh(col,-.18),dk='#2f3542',base=.28;
 Bl(0,0,0,w+.18,base,d+.18,'#8d939d');Bl(0,base,0,w,h-base,d,col);
 for(let y=base+.45;y<h-.1;y+=.45)Bl(0,y,0,w+.03,.03,d+.03,rc);          // Fassadenfugen
 for(const sx of [-1,1])for(const sz of [-1,1])Bl(sx*w/2,base,sz*d/2,.11,h-base,.11,sh(col,.25));   // Eckprofile
 // Dach
 if(o.roof==='gable'){const D=d+.7,rise=Math.max(.9,d*.34),W=w+.6;const rcol=o.roofCol||'#4a5160';
  const p1=P(0,D/4),p2=P(0,-D/4);mb.W(p1[0],h,p1[1],W,rise,D/2,rcol,ry+Math.PI);mb.W(p2[0],h,p2[1],W,rise,D/2,rcol,ry);
  Bl(0,h+rise-.02,0,W,.08,.14,sh(rcol,.2));Bl(0,h-.1,D/2-.05,W,.12,.08,trim);Bl(0,h-.1,-D/2+.05,W,.12,.08,trim);
  if(!o.ry||ry%Math.PI===0){const pa=P(0,D/2),pb=P(0,-D/2);const ax=Math.abs(sn)>.5?'z':'x';mb.Ch(pa[0],h-.18,pa[1],.05,W,ax,'#aeb7c4',6);mb.Ch(pb[0],h-.18,pb[1],.05,W,ax,'#aeb7c4',6);}
  Bl(w/2-.1,.3,D/2-.15,.07,h-.45,.07,'#aeb7c4');
 }else{const e=.25;Bl(0,h,0,w+e*2,.14,d+e*2,sh(trim,-.2));Bl(0,h+.14,0,w+e*2-.1,.05,d+e*2-.1,'#5a606b');
  for(const sz of [-1,1])Bl(0,h+.14,sz*(d/2+e-.04),w+e*2,.14,.08,trim);for(const sx of [-1,1])Bl(sx*(w/2+e-.04),h+.14,0,.08,.14,d+e*2-.1,trim);
  Bl(-w/4,h+.19,-d/4,.3,.25,.3,'#aeb7c4');Bl(-w/4,h+.44,-d/4,.4,.05,.4,'#59606d');}
 // Tür
 if(o.door){const f=o.door.face||'z+',t=o.door.at||0;
  FB(f,t,0,.02,1.2,2.2,.07,dk);FB(f,t,.05,.07,1.0,2.1,.05,sh(trim,-.05));FB(f,t,.9,.1,.8,.5,.03,sh(trim,-.25));FB(f,t,.2,.1,.8,.5,.03,sh(trim,-.25));
  FB(f,t-.36,1.0,.12,.05,.14,.06,'#c9ced8');FB(f,t,.05,.1,.9,.2,.03,'#6c7a8f');
  FB(f,t,2.3,.45,1.5,.1,1.0,sh(trim,-.15));for(const s2 of [-1,1])FB(f,t+s2*.65,2.2,.2,.07,.1,.5,'#59606d');
  FB(f,t,.0,.4,1.4,.14,.5,'#a2a7b0');FB(f,t,.14,.28,1.2,.14,.3,'#b4b9c2');
  FB(f,t+.95,1.9,.12,.18,.1,.1,'#ffe9a8',true);}
 // Fenster
 for(const wi of (o.win||[])){const f=wi.face||'x+',t=wi.at||0,ww=wi.w||1.1,wh=wi.h||1.0,y0=wi.y||1.0;
  FB(f,t,y0-.07,.02,ww+.16,wh+.14,.07,sh(col,.5));FB(f,t,y0,.06,ww,wh,.04,WV(o.glass||'#5d93b8',x*7+z*3+t*11),2);
  FB(f,t,y0+wh/2-.02,.09,ww,.04,.03,'#e8edf3');FB(f,t,y0,.09,.04,wh,.03,'#e8edf3');FB(f,t,y0-.1,.14,ww+.24,.06,.14,'#b4b9c2');}
 if(o.ac){const f=o.acFace||'x-',at=-((f[0]==='x'?d:w)/2-.75);FB(f,at,1.5,.3,.9,.5,.5,'#e7eaee');FB(f,at,1.62,.57,.3,.3,.04,'#59606d');FB(f,at,2.05,.1,.07,.1,.07,'#2a2d34');}
 // Zusatzdetails: Schmutzsockel, Lüftungsgitter, Schaltkasten mit Leerrohr, Fallrohre, Dachluke, Blitzfänger, Geländer an der Treppe
 Bl(0,base,0,w+.01,.32,d+.01,sh(col,-.12));
 {const lf=o.louvFace||'z-',lt=o.louvAt!=null?o.louvAt:w/4;if(!(o.door&&o.door.face===lf)||true){FB(lf,lt,.9,.02,.8,.6,.05,'#59606d');for(let k=0;k<4;k++)FB(lf,lt,1.0+k*.12,.05,.7,.05,.05,'#9aa3b0');}}
 {const ef=(o.door&&o.door.face==='x+')?'x-':'x+',et=-d/2+.7;FB(ef,et,1.15,.02,.42,.55,.14,'#aeb7c4');FB(ef,et,1.2,.1,.3,.4,.03,'#8d96a6');FB(ef,et,1.7,.03,.05,Math.max(.3,h-1.8),.05,'#3a4150');FB(ef,et,.28,.03,.05,.9,.05,'#3a4150');}
 if(o.roof!=='gable'){for(const [sx,sz] of [[-1,1],[1,-1]])Bl(sx*(w/2+.02),base,sz*(d/2+.02),.1,h-base+.05,.1,'#6c7a8f');
  Bl(w/4,h+.19,d/4,.7,.14,.7,'#8d96a6');Bl(w/4,h+.33,d/4,.6,.04,.6,'#59606d');Bl(w/3,h+.19,-d/3,.04,1.3,.04,'#8d96a6');Bl(w/3,h+1.45,-d/3,.14,.04,.14,'#c9ced8');}
 if(o.door){const f=o.door.face||'z+',t=o.door.at||0;FB(f,t+.78,.05,.55,.05,.95,.05,'#f2c12a');FB(f,t+.78,1.0,.3,.05,.05,.5,'#f2c12a');FB(f,t+.78,.5,.3,.04,.04,.5,'#f2c12a');}
 return mb;};

W3.kit=K;
const sh=(c,f)=>{const n=parseInt(c.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255,t=f<0?0:255,a=Math.abs(f);return '#'+[r,g,b].map(v=>Math.round(v+(t-v)*a).toString(16).padStart(2,'0')).join('');};
K.sh=sh;
/* Geländer */
K.rail=(mb,x0,z0,x1,z1,y,h,col)=>{h=h||1.05;col=col||'#f2c12a';const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/1.5));
 for(let i=0;i<=n;i++){const t=i/n;mb.B(x0+(x1-x0)*t,y,z0+(z1-z0)*t,.07,h,.07,col);}
 mb.Beam(x0,y+h,z0,x1,y+h,z1,.07,col);mb.Beam(x0,y+h*.5,z0,x1,y+h*.5,z1,.05,col);mb.Beam(x0,y+.02,z0,x1,y+.02,z1,.04,'#3a4150');};
/* Bühne mit Gitterrost und Geländer (nur zwei sichtbare Seiten) */
K.deck=(mb,x,y,z,w,d,col,rails)=>{mb.B(x,y,z,w,.14,d,'#6c7a8f');mb.B(x,y+.14,z,w-.1,.03,d-.1,'#4a5160');
 if(rails!==false){K.rail(mb,x-w/2,z+d/2,x+w/2,z+d/2,y+.17,1.0,col);K.rail(mb,x+w/2,z-d/2,x+w/2,z+d/2,y+.17,1.0,col);}
 mb.B(x-w/2+.2,y-.9,z+d/2-.2,.12,.9,.12,'#6c7a8f');mb.B(x+w/2-.2,y-.9,z+d/2-.2,.12,.9,.12,'#6c7a8f');};
/* Treppe: Start (x,y0,z), Richtung (dx,dz) horizontal, Höhe rise */
K.stairs=(mb,x,y0,z,dx,dz,rise,w,col)=>{const n=Math.max(3,Math.round(rise/.24)),run=.27,ex=x+dx*run*n,ez=z+dz*run*n;const px=-dz,pz=dx;
 for(let i=0;i<n;i++){const cx=x+dx*run*(i+.5),cz=z+dz*run*(i+.5),y=y0+rise/n*(i+1);const sx=Math.abs(dx)>.5?run:w,sz=Math.abs(dx)>.5?w:run;mb.B(cx,y-.05,cz,sx,.05,sz,'#5a6272');}
 for(const s of [-1,1]){const ox=px*w/2*s,oz=pz*w/2*s;mb.Beam(x+ox,y0,z+oz,ex+ox,y0+rise,ez+oz,.08,'#59606d');mb.Beam(x+ox,y0+1.0,z+oz,ex+ox,y0+rise+1.0,ez+oz,.06,col||'#f2c12a');}
 return [ex,y0+rise,ez];};
/* Leiter mit Rückenschutz */
K.ladder=(mb,x,y0,y1,z,axis)=>{const col='#8d96a6';const a=axis==='x';
 for(const s of [-.25,.25]){mb.B(a?x:x+s,y0,a?z+s:z,.06,y1-y0,.06,col);}
 for(let y=y0+.35;y<y1;y+=.34){mb.B(x,y,z,a?.05:.5,.05,a?.5:.05,col);}
 for(let y=y0+2.2;y<y1;y+=1.1){mb.B(a?x+.28:x,y,a?z:z+.28,a?.05:.62,.05,a?.62:.05,'#6c7a8f');}};
/* Rohr mit Flanschen und Isolierbändern */
K.pipe=(mb,ax,ay,az,bx,by,bz,r,col,ins)=>{mb.P_(ax,ay,az,bx,by,bz,r,col,10);const L=Math.hypot(bx-ax,by-ay,bz-az),ux=(bx-ax)/L,uy=(by-ay)/L,uz=(bz-az)/L,fc=sh(col,-.25);
 const ring=(t)=>{const x=ax+ux*t,y=ay+uy*t,z=az+uz*t;mb.P_(x-ux*.05,y-uy*.05,z-uz*.05,x+ux*.05,y+uy*.05,z+uz*.05,r*1.45,fc,10);};
 ring(.15);ring(L-.15);for(let t=2.4;t<L-.6;t+=2.4)ring(t);};
/* Ventilhandrad */
K.valve=(mb,x,y,z,c)=>{mb.B(x,y,z,.16,.3,.16,'#59606d');mb.B(x,y+.3,z,.4,.05,.4,c||'#d83a2a');};
/* Tank mit Schweißringen, Sockel, Dach, Leiter mit Rückenschutz, Geländer */
K.tank=(mb,x,z,r,h,col,o)=>{o=o||{};const seg=o.seg||18;const rc=sh(col,-.2);
 mb.C(x,0,z,r*1.05,.4,'#8d939d',seg);mb.C(x,.4,z,r,h-.4,col,seg);
 for(let y=h*.25;y<h-.3;y+=h*.25)mb.C(x,y,z,r*1.015,.12,rc,seg);
 if(o.cone){mb.K(x,h,z,r*1.03,o.cone,sh(col,-.1),seg);mb.C(x,h+o.cone*.92,z,r*.16,.4,'#59606d',8);}
 else{mb.C(x,h,z,r*1.04,.18,sh(col,.12),seg);mb.C(x,h+.18,z,r*.62,.35,sh(col,-.08),seg);mb.C(x,h+.53,z,r*.3,.2,'#59606d',8);}
 if(o.ladder!==false)K.ladder(mb,x+r*.8,.4,h+.1,z+r*.62,'z');
 if(o.rail)K.rail(mb,x-r*.9,z+r*.45,x+r*.45,z+r*.9,h+.2,.9);
 if(o.gauge){mb.B(x+r*.55,1.0,z+r*.86,.12,h*.6,.08,'#5fd07a',0,true);mb.B(x+r*.55,1.0,z+r*.82,.2,h*.6,.04,'#3a4150');}
 if(o.legs){}};
/* Silo (Stahl/Zink, Schweißringe, Konusdach, Plattform, Leiter) */
K.silo=(mb,x,z,r,h,col)=>{K.tank(mb,x,z,r,h,col,{cone:r*.9,seg:20,ladder:true});mb.C(x,h+r*.9-.2,z,r*.4,.3,'#8a93a3',10);};
/* Zyklon: Zylinder + Konus + Auslauf + Zellenradschleuse */
K.cyclone=(mb,x,y,z,r,h,col)=>{col=col||'#c9d0da';mb.C(x,y+h*.45,z,r,h*.55,col,16);mb.C(x,y+h*.45,z,r*1.03,.1,sh(col,-.15),16);mb.Kd(x,y,z,r,h*.45,sh(col,-.08),16);
 mb.C(x,y-.5,z,r*.22,.5,'#59606d',8);mb.B(x,y-.95,z,r*.5,.45,r*.5,'#3d63b8');mb.C(x,y+h,z,r*.45,.9,'#aeb7c4',10);mb.B(x+r*.9,y+h*.8,z,r*.9,r*.5,r*.5,col);};
/* Förderband-Galerie (Fachwerk + Abdeckung) zwischen zwei Punkten */
K.gallery=(mb,ax,ay,az,bx,by,bz,w)=>{w=w||.9;const L=Math.hypot(bx-ax,by-ay,bz-az);const dx=bx-ax,dz=bz-az,l2=Math.hypot(dx,dz)||1,px=-dz/l2*w/2,pz=dx/l2*w/2;
 mb.Beam(ax,ay,az,bx,by,bz,w,'#4a5262');mb.Beam(ax,ay+.55,az,bx,by+.55,bz,w*1.05,'#b7bfcb');
 for(const s of [-1,1])mb.Beam(ax+px*s,ay+.1,az+pz*s,bx+px*s,by+.1,bz+pz*s,.12,'#59606d');
 const n=Math.round(L/2.6);for(let i=0;i<=n;i++){const t=i/n;const x=ax+(bx-ax)*t,y=ay+(by-ay)*t,z=az+(bz-az)*t;mb.B(x+px*1.05,y-Math.min(y,2.4),z+pz*1.05,.14,Math.min(y,2.4),.14,'#6c7a8f');}};
/* Fensterband auf +z (face='z') bzw. +x-Seite */
const wv=(c,s)=>{const f=.55+.45*((Math.sin(s*12.9898)*43758.5453)%1+1)%1;const o=new THREE.Color(c);return '#'+new THREE.Color(o.r*f,o.g*f,o.b*f).getHexString();};
K.windows=(mb,face,x,z,w,d,y0,y1,n,glass,skip)=>{glass=glass||'#5d93b8';const fr='#3a4150';
 for(let i=0;i<n;i++){const t=(i+.5)/n;
  {const pos=face==='z'?x-w/2+w*t:z-d/2+d*t,pw0=(face==='z'?w:d)/n*.72/2+.1;if(skip&&skip.some(q=>pos+pw0>q[0]&&pos-pw0<q[1]&&y0<q[2]))continue;}
  if(face==='z'){const cx=x-w/2+w*t,cz=z+d/2;const pw=w/n*.72;mb.B(cx,y0-.06,cz+.01,pw+.12,y1-y0+.12,.06,fr);mb.B(cx,y0,cz+.04,pw,y1-y0,.04,wv(glass,i+x*7+z*3),0,2);mb.B(cx,(y0+y1)/2,cz+.07,.05,y1-y0,.03,fr);}
  else{const cz=z-d/2+d*t,cx=x+w/2;const pw=d/n*.72;mb.B(cx+.01,y0-.06,cz,.06,y1-y0+.12,pw+.12,fr);mb.B(cx+.04,y0,cz,.04,y1-y0,pw,wv(glass,i+x*5+z*11),0,2);mb.B(cx+.07,(y0+y1)/2,cz,.03,y1-y0,.05,fr);}}};
/* Rolltor auf +z */
K.door=(mb,x,z,d,wd,ht,col,face,at)=>{col=col||'#cfd5de';
 if(face==='x'){const cx=x+d/2;mb.B(cx+.01,0,at,.06,ht+.25,wd+.3,'#2f3542');mb.B(cx+.05,0,at,.06,ht,wd,col);for(let y=.5;y<ht;y+=.5)mb.B(cx+.09,y,at,.03,.05,wd,'#8d96a6');mb.B(cx+.12,0,at-wd/2-.18,.2,1.1,.12,'#f2c12a');mb.B(cx+.12,0,at+wd/2+.18,.2,1.1,.12,'#f2c12a');}
 else{const cz=z+d/2;mb.B(at,0,cz+.01,wd+.3,ht+.25,.06,'#2f3542');mb.B(at,0,cz+.05,wd,ht,.06,col);for(let y=.5;y<ht;y+=.5)mb.B(at,y,cz+.09,wd,.05,.03,'#8d96a6');mb.B(at-wd/2-.18,0,cz+.12,.12,1.1,.2,'#f2c12a');mb.B(at+wd/2+.18,0,cz+.12,.12,1.1,.2,'#f2c12a');}};
/* Halle: Sockel, Wandverkleidung mit Rippen, Gesims, Dach mit Lüftern */
K.hall=(mb,x,z,w,d,h,col,o)=>{o=o||{};const trim=o.trim||sh(col,-.3);
 mb.B(x,0,z,w+.12,.9,d+.12,'#7d838e');mb.B(x,.9,z,w,h-.9,d,col);
 const rb=sh(col,-.1);
 if(o.ribs!==false){for(let i=0;i<=Math.round(w/1.2);i++){const px=x-w/2+i*w/Math.round(w/1.2);mb.B(px,1.0,z+d/2+.02,.08,h-1.2,.05,rb);}
  for(let i=0;i<=Math.round(d/1.2);i++){const pz=z-d/2+i*d/Math.round(d/1.2);mb.B(x+w/2+.02,1.0,pz,.05,h-1.2,.08,rb);}}
 mb.B(x,h,z,w+.3,.3,d+.3,trim);mb.B(x,h+.3,z,w-.2,.1,d-.2,'#7a828d');
 for(const [vx,vz] of (o.vents||[])){mb.C(x+vx,h+.4,z+vz,.32,.55,'#aeb7c4',8);mb.C(x+vx,h+.95,z+vz,.45,.08,'#59606d',8);}
 if(o.hvac)for(const [vx,vz] of o.hvac){mb.B(x+vx,h+.4,z+vz,1.4,.8,1.0,'#cfd5de');mb.B(x+vx,h+1.2,z+vz,1.2,.1,.8,'#8d96a6');mb.C(x+vx+.3,h+1.2,z+vz,.3,.08,'#3a4150',8);}
 if(o.sky)for(let i=0;i<o.sky;i++){mb.B(x-w/2+(i+.5)*w/o.sky,h+.4,z,w/o.sky*.6,.25,d*.5,'#8fc3e0');}
 if(o.win)K.windows(mb,'z',x,z,w,d,o.win[0],o.win[1],Math.max(2,Math.round(w/1.6)),null,(o.doorsZ||[]).map(([at,wd,ht])=>[x+at-wd/2-.2,x+at+wd/2+.2,ht+.3]));
 if(o.winx)K.windows(mb,'x',x,z,w,d,o.winx[0],o.winx[1],Math.max(2,Math.round(d/1.6)),null,(o.doorsX||[]).map(([at,wd,ht])=>[z+at-wd/2-.2,z+at+wd/2+.2,ht+.3]));
 if(o.doorsZ)o.doorsZ.forEach(([at,wd,ht])=>K.door(mb,x,z,d,wd,ht,'#cfd5de','z',x+at));
 if(o.doorsX)o.doorsX.forEach(([at,wd,ht])=>K.door(mb,x,z,w,wd,ht,'#cfd5de','x',z+at));};
/* Flutlichtmast */
K.mast=(mb,x,z,h)=>{mb.C(x,0,z,.11,h,'#59606d',6);mb.B(x,h,z,.8,.22,.5,'#e8f4ff',0,true);mb.B(x,h-.1,z,.9,.1,.6,'#3a4150');};
K.solar=(mb,x,y,z,w,d,n)=>{mb.B(x,y,z,w+.2,.08,d+.2,'#59606d');for(let i=0;i<n;i++)mb.B(x-w/2+(i+.5)*w/n,y+.08,z,w/n-.1,.08,d,'#27478f');};
K.hazard=(mb,x,y,z,w,d)=>{const n=Math.round(w/.5);for(let i=0;i<n;i++)mb.B(x-w/2+(i+.5)*w/n,y,z,w/n,.2,d,i%2?'#f2c12a':'#2a2d36');};
K.box=(mb,x,y,z,w,h,d,col)=>{mb.B(x,y,z,w,h,d,col);mb.B(x,y+h,z,w+.1,.08,d+.1,sh(col,-.25));};
/* Sensorportal (Messrahmen) über einer Bahn: Pfosten, Querträger, Statusleuchte */
K.sensor=(mb,x,y,z,w,h,axis)=>{const a=axis==='z';const d=w/2;if(a){mb.B(x,y,z-d,.18,h,.18,'#3a4150');mb.B(x,y,z+d,.18,h,.18,'#3a4150');mb.B(x,y+h,z,.28,.28,w+.3,'#59606d');mb.B(x,y+h-.1,z,.1,.1,w,'#ffc61a');mb.B(x,y+h+.28,z,.3,.2,.3,'#2aff6a',0,true);}else{mb.B(x-d,y,z,.18,h,.18,'#3a4150');mb.B(x+d,y,z,.18,h,.18,'#3a4150');mb.B(x,y+h,z,w+.3,.28,.28,'#59606d');mb.B(x,y+h+.28,z,.3,.2,.3,'#2aff6a',0,true);}};
W3.kit=K;
})();
