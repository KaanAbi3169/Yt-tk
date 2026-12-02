/* Teil 2: Anlagenmodelle (prozedural, Low-Poly). Jedes Modell: Gruppe + Animationsliste + Dampf-/Rauch-Emitter */
(function(){
const MB=W3.MB,C=W3.COL;
const rot=(axis,spd,extra)=>Object.assign({k:'rot',axis,spd},extra);
function part(ctx,mb,x,y,z,spec){const m=mb.mesh();m.position.set(x,y,z);ctx.grp.add(m);spec.obj=m;spec.base=m.position.clone();ctx.anim.push(spec);return m;}
function newCtx(){return {grp:new THREE.Group(),anim:[],emit:[],piles:[],top:8,beacon:[0,10,0]};}
function platformRails(mb,x,y,z,w,d,col){mb.B(x,y,z,w,.18,d,C.steelD);const h=.9;for(const sx of [-1,1]){mb.B(x+sx*w/2,y,z,.08,h,d,col);}for(const sz of [-1,1])mb.B(x,y,z+sz*d/2,w,.08,.08,col);mb.B(x,y+h,z+d/2,w,.07,.07,col);mb.B(x+w/2,y+h,z,.07,.07,d,col);}
function ladder(mb,x,y0,y1,z,col){mb.B(x-.25,y0,z,.07,y1-y0,.07,col);mb.B(x+.25,y0,z,.07,y1-y0,.07,col);for(let y=y0+.4;y<y1;y+=.5)mb.B(x,y,z,.5,.05,.05,col);}
function lightMast(mb,x,z,h){mb.C(x,0,z,.1,h,C.steelD,6);mb.B(x,h,z,.7,.2,.4,'#e8f4ff',0,true);}
function solarRow(mb,x,y,z,w,d,n){for(let i=0;i<n;i++)mb.B(x-w/2+(i+.5)*w/n,y,z,w/n-.12,.12,d,'#2c4f9e');}
function hazard(mb,x,y,z,w,d){const n=Math.round(w/.6);for(let i=0;i<n;i++)mb.B(x-w/2+(i+.5)*w/n,y,z,w/n,.22,d,i%2?'#ffc61a':'#2a2d36');}
/* ======== 1. Hackschnitzel-Annahme mit Walzensieb + Silos ======== */
function annahme(t){const c=newCtx(),mb=new MB();const hs=9+t*2;
 for(let i=0;i<3;i++){const x=-2.7+i*2.7;mb.C(x,0,-2.6,1.22,hs,'#dfe4ec',12);for(const y of [2,4.5,7]){if(y<hs)mb.C(x,y,-2.6,1.26,.18,'#9aa3b2',12);}mb.K(x,hs,-2.6,1.3,1.1,'#7d8798',12);}
 const lv=new MB();lv.B(0,0,0,.5,1,.1,'#5fd07a',0,true);for(let i=0;i<3;i++){const l=lv.mesh();l.position.set(-2.7+i*2.7,1.2,-1.38);l.userData.silo=i;c.grp.add(l);c.anim.push({k:'silo',obj:l,i,hs});}
 ladder(mb,3.9,0,hs,-2.6,C.steelD);
 if(t>=2){mb.C(5.2,0,-2.6,1.22,hs,'#dfe4ec',12);mb.K(5.2,hs,-2.6,1.3,1.1,'#7d8798',12);}
 mb.Beam(-3.4,2.4,0.4,-2.7,hs+.7,-2.6,.55,'#5a6372');mb.B(0,hs+.7,-2.6,6,.35,.9,'#4a5262');
 mb.B(-2.5,0,1.1,3.6,1.5,2.6,'#6d7c92');mb.B(-2.5,1.5,1.1,3.7,.25,2.7,'#4a5262');
 mb.B(-4.1,0,.2,.2,3.2,.2,C.steelD);mb.B(-.9,0,.2,.2,3.2,.2,C.steelD);
 for(let i=0;i<6;i++){const r=new MB().Ch(0,0,0,.2,2.2,'z','#b9c3d2',8);r.B(0,-.04,0,.46,.1,.5,'#7e8a9c');part(c,r,-3.9+i*.58,1.85,-.1,rot('z',-4,{util:true}));}
 mb.B(1.8,0,2.6,3.2,.9,2.8,'#a2a7b0');mb.B(1.8,.9,2.0,3.0,.3,1.2,'#3a4150');hazard(mb,1.8,.9,3.3,3.2,.3);
 if(t>=1){for(const dx of [-1.4,1.4]){mb.B(1.8+dx,0,1.2,.2,4.2,.2,C.steelD);mb.B(1.8+dx,0,3.9,.2,4.2,.2,C.steelD);}mb.B(1.8,4.2,2.6,3.6,.25,3.4,'#6a7384');}
 const pile=new MB();pile.K(0,0,0,2.1,2.3,'#d9a24a',9);pile.K(.9,0,.6,1.3,1.4,'#c98a2b',8);
 c.piles.push(part(c,pile,-3.4,0,3.1,{k:'pile',i:0}));
 lightMast(mb,4.2,3.6,7);if(t>=1)lightMast(mb,-4.2,3.6,7);
 if(t>=3)solarRow(mb,-2.5,1.8,1.1,3.2,2,4);
 c.top=hs+3;c.beacon=[0,hs+2.5,-2.6];c.grp.add(mb.mesh());return c;}
/* ======== 2. Energiezentrale (Rostfeuerung) ======== */
function energie(t){const c=newCtx(),mb=new MB();const hh=8+t;
 mb.B(.6,0,-.8,4.6,hh,4.2,'#b2503c');mb.B(.6,hh,-.8,4.8,.35,4.4,'#7a3a2c');
 for(let f=0;f<3;f++)for(let k=0;k<3;k++)mb.B(-.7+k*1.3,1.4+f*2.4,1.33,.7,1.1,.06,f===0?'#ffb347':'#7fb4d8',0,f===0);
 mb.Ch(-1.6,hh+.9,-.8,.6,4.4,'x','#9aa3b2',12);mb.B(.6,hh+.35,-.8,3.6,.5,1.6,'#5a6372');
 const ch=17+t*3;mb.C(2.7,0,-2.6,.75,ch,'#cfd3da',14,.62);for(let k=0;k<3;k++)mb.C(2.7,ch-1.2-k*2.2,-2.6,.7-k*.01,.9,'#d83a2a',14,.62);
 mb.B(-2.9,1.6,-2.7,2.4,3.6,2.4,'#7f8ea3');for(let i=0;i<4;i++){mb.Kd(-3.7+i*.52,0,-2.7,.5,1.6,'#6a7890',6);}
 mb.B(-2.9,5.2,-2.7,2.6,.3,2.6,'#5a6372');mb.P_(-1.7,4,-2.7,2.7,4,-2.7,.35,'#7d8798');
 for(let i=0;i<3;i++)mb.C(-3.6+i*.7,5.5,-2.7,.28,.8,'#d9dde4',8);
 mb.B(-2.9,0,1.9,2.8,2.2,3.8,'#7a6a55');mb.B(-2.9,2.2,1.9,3,.2,4,'#5a4d3d');
 const pile=new MB();pile.K(0,0,0,1.5,1.2,'#8a6a3a',8);c.piles.push(part(c,pile,-2.9,2.35,1.6,{k:'pile',i:1}));
 mb.Beam(-2.9,0,4.9,-2.9,2.2,3.9,.9,'#a2a7b0');mb.B(-2.9,2.0,3.5,3.2,.25,.5,'#ffc61a');mb.B(-4.55,0,3.2,.2,2.4,1.6,'#8d939d');mb.B(-1.25,0,3.2,.2,2.4,1.6,'#8d939d');
 mb.C(2.6,0,2.5,.85,3,'#eef2f6',10);mb.C(3.3,0,.9,.55,4.6,'#9a9fa8',9);mb.K(3.3,4.6,.9,.6,.8,'#7d8798',9);
 mb.Ch(-.4,1.2,3.3,.55,3.4,'x','#c8ced8',10);
 mb.P_(.6,hh+.9,-.8,.6,hh+3,-.8,.22,C.pipeO);mb.P_(.6,hh+3,-.8,.6,hh+3,-4,.22,C.pipeO);mb.P_(3.3,2,.9,2.6,3,2.5,.14,C.steelD);
 ladder(mb,3.2,0,hh,1.5,C.steelD);
 if(t>=1)lightMast(mb,4,3.4,7);if(t>=2){solarRow(mb,.6,hh+.55,-.8,3.8,1.8,4);mb.C(-4.2,0,.2,.6,3.4,'#eef2f6',9);}
 if(t>=3)mb.B(.6,hh+.2,-.8,5,.1,4.6,'#ffcf33');
 const gl=new MB();gl.B(0,0,0,1.8,1.1,.05,'#ff7a1a',0,true);part(c,gl,-.7,1.4,1.38,{k:'flicker'});
 c.emit.push({x:2.7,y:ch+.3,z:-2.6,kind:'smoke',rate:2.6});
 c.emit.push({x:-1.6,y:hh+1.8,z:-.8,kind:'steam',rate:.8});
 c.top=ch+2;c.beacon=[.6,hh+2.5,-.8];c.grp.add(mb.mesh());return c;}
/* ======== 3. Druckzerfaserung ======== */
function refiner(t){const c=newCtx(),mb=new MB();const kh=11+t;
 for(const [x,z] of [[-2.6,-2.6],[2.6,-2.6],[-2.6,1.8],[2.6,1.8]])mb.B(x,0,z,.28,kh-1,.28,'#7a8696');
 for(const y of [4.5,8.5]){mb.B(0,y,-.4,5.8,.2,4.8,'#6c7a8f');}
 platformRails(mb,0,4.6,-.4,5.8,4.8,C.yel);platformRails(mb,0,8.6,-.4,5.8,4.8,C.yel);
 for(let y=0;y<kh-1;y+=3){mb.Beam(-2.6,y,1.8,2.6,y+3,1.8,.1,'#8896a8');mb.Beam(2.6,y,1.8,-2.6,y+3,1.8,.1,'#8896a8');}
 mb.C(0,0,-.6,1.25,kh,'#9fb0c6',14);for(const y of [3,6.5,9.5])mb.C(0,y,-.6,1.3,.16,'#6c7a8f',14);
 mb.C(0,kh,-.6,1.85,3.3,'#aebdd1',14);mb.C(0,kh+1.2,-.6,1.9,.18,'#6c7a8f',14);mb.K(0,kh+3.3,-.6,1.85,1.2,'#8794a8',14);
 mb.B(1.9,kh-.2,-.6,.15,2.4,.2,'#5fd07a',0,true);
 mb.Beam(-4.1,8.9,1.2,-1.2,kh+.4,-.6,.9,'#4a5566');mb.B(-4.3,7.4,1.4,1.3,1.5,1.3,C.blue);
 const sc=new MB();sc.C(0,0,0,.35,1.4,'#d9dde4',8);sc.B(0,.3,0,1.2,.12,.12,'#5a6372');part(c,sc,-4.3,8.9,1.4,rot('y',5,{util:true}));
 mb.C(0,0,-.6,1.5,.9,'#7d8aa0',12);mb.Ch(.9,1.0,-.6,.5,2.2,'x','#5a6879',8);
 mb.Ch(2.2,1.6,1.2,1.35,1.6,'x','#7d8aa0',14);mb.B(3.5,0,1.2,2.4,2.4,2.4,C.blue);mb.B(3.5,2.4,1.2,2.4,.4,1.2,'#2a468a');
 const fw=new MB();fw.Ch(0,0,0,.95,.25,'x','#d0d5de',14);fw.B(0,-.8,0,.12,1.6,.12,'#4a5566');fw.B(0,-.06,-.8,.12,.12,1.6,'#4a5566');part(c,fw,1.5,1.6,1.2,rot('x',6,{util:true}));
 mb.P_(1.2,1.6,2.6,-3.4,1.6,2.6,.34,'#c9d0da');mb.P_(-3.4,1.6,2.6,-3.4,6.5,2.6,.34,'#c9d0da');
 mb.C(-3.4,6.5,2.6,.85,1.8,'#b7c1cf',10);mb.Kd(-3.4,4.6,2.6,.85,1.9,'#a0acbc',10);mb.P_(-3.4,8.3,2.6,-3.4,10,2.6,.25,'#c9d0da');
 mb.P_(0,kh-1,-.6,3.8,kh-1,-.6,.2,C.pipeO);mb.P_(3.8,kh-1,-.6,3.8,2.2,.4,.2,C.pipeO);
 ladder(mb,3.2,0,8.6,1.9,C.steelD);if(t>=1)ladder(mb,-3.2,0,8.6,1.9,C.steelD);
 if(t>=1)lightMast(mb,4.4,3.4,8);if(t>=2){mb.B(-1.8,4.7,.9,1.6,1.4,.9,'#e8edf3');mb.B(-1.8,4.7,.96,1.2,.5,.05,'#7fd0ff',0,true);}
 if(t>=3){mb.B(-3.2,8.7,-.4,.5,1.2,.9,'#ffcf33');}
 // Filteranlage F1–F4 mit Doppelzyklon (Fasertransport/Entstaubung)
 for(let i=0;i<4;i++){const x=-2.4+i*1.6;mb.B(x,0,4.5,1.2,2.6,1.5,'#7f8ea3');mb.Kd(x,0,4.5,.5,.8,'#5a6879',6);mb.B(x,2.6,4.5,1.0,.25,1.3,'#b9c3d2');mb.B(x,1.2,5.27,.6,.5,.05,'#5fd07a',0,true);}
 mb.Ch(0,3.4,4.5,.28,6.4,'x','#c9d0da',8);mb.P_(-3.4,3.4,4.5,-3.4,6.5,2.6,.22,'#c9d0da');
 if(t>=1){for(const x of [1.4,3.0]){mb.C(x,5.2,4.5,.6,1.1,'#c6ccd6',9);mb.Kd(x,3.5,4.5,.6,1.7,'#adb6c4',9);mb.P_(x,3.4,4.5,x,5.2,4.5,.12,'#c9d0da');}}
 c.emit.push({x:0,y:kh+4.8,z:-.6,kind:'steam',rate:1.6});c.emit.push({x:-3.4,y:10.1,z:2.6,kind:'steam',rate:1.2});c.emit.push({x:2.2,y:3.4,z:1.2,kind:'steam',rate:.7});
 c.top=kh+6;c.beacon=[0,kh+5.2,-.6];c.grp.add(mb.mesh());return c;}
/* ======== 4. Trockner ======== */
function trockner(t){const c=newCtx(),mb=new MB();
 for(const x of [-3.2,-.5,2.2])for(const z of [-1.4,1.4])mb.B(x,0,z,.3,2.4,.3,'#6c7a8f');
 const dr=new MB();dr.Ch(0,0,0,1.5,7.2,'x','#e3b94a',16);for(let i=0;i<6;i++)dr.B(-3+i*1.2,1.42,0,.22,.12,1.6,'#8a6a14');dr.B(-1.2,-1.52,0,.3,.1,1.2,'#8a6a14');
 part(c,dr,-3.6,3.9,0,rot('x',1.6,{util:true}));
 mb.Ch(-3.95,3.9,0,1.3,.3,'x','#4a5566',14);mb.Ch(3.65,3.9,0,1.3,.3,'x','#4a5566',14);
 mb.B(-4.4,0,2.6,1.8,1.8,1.8,'#5a6879');const fan=new MB();fan.B(0,-.8,0,.18,1.6,.14,'#d9dde4');fan.B(0,-.8,0,1.6,.18,.14,'#d9dde4');part(c,fan,-4.4,.9,3.52,rot('z',7,{util:true}));
 for(const x of [2.6,4.1]){mb.C(x,4.2,-2.2,.8,1.6,'#c6ccd6',10);mb.Kd(x,1.6,-2.2,.8,2.6,'#adb6c4',10);mb.P_(x,5.8,-2.2,x,7,-2.2,.2,'#c9d0da');}
 mb.P_(2.6,7,-2.2,-3.8,7,-2.2,.22,'#c9d0da');mb.P_(-3.4,5.2,0,-3.4,7,-2.2,.24,'#c9d0da');
 mb.B(-2.8,0,-2.6,3.2,3.6,1.6,'#7f8ea3');for(let i=0;i<4;i++){mb.B(-4.0+i*.8,3.6,-2.6,.6,.9,1.3,'#b9c3d2');mb.Kd(-4.0+i*.8,0,-2.6,.35,.9,'#5a6879',6);}
 mb.C(2.8,0,2.8,.75,3.4,'#eef2f6',10);mb.C(4.1,0,3.3,.5,2.4,'#fff3c4',9);mb.P_(2.8,2.6,2.8,1.4,1.4,1.6,.12,'#f2c230');
 mb.B(1.4,0,3.4,1.5,1.7,1.1,'#e7ebf1');mb.B(1.4,.9,3.96,1.1,.4,.05,'#7fd0ff',0,true);
 mb.C(4.1,0,-.3,.4,8+t,'#9aa3b2',8);
 mb.C(-1.0,0,3.0,.6,3.2,'#c9ced8',10);mb.K(-1.0,3.2,3.0,.65,.7,'#8d96a6',10);mb.Ch(-1.0,.5,3.0,.2,1.6,'x','#59606d',7);
 if(t>=1){mb.B(-2.3,0,3.6,1.3,1.3,1.0,'#2f6fb5');mb.B(-2.3,.7,4.12,.9,.4,.05,'#7fd0ff',0,true);mb.P_(-2.3,1.2,3.6,-1.0,2.4,3.0,.1,'#e8edf3');}
 if(t>=1)lightMast(mb,-4.4,-3.6,7);if(t>=2){mb.B(.6,6.4,0,6.8,.15,1.4,'#7d8798');solarRow(mb,.6,6.6,0,6.4,1.2,5);}
 if(t>=3){mb.P_(-3.4,7.4,0,3.4,7.4,0,.18,C.pipeO);}
 c.emit.push({x:4.1,y:8.2+t,z:-.3,kind:'steam',rate:1.7});c.emit.push({x:2.6,y:7.2,z:-2.2,kind:'steam',rate:.9});
 c.top=10;c.beacon=[0,7.4,0];c.grp.add(mb.mesh());return c;}
/* ======== 5. Formstation ======== */
function form(t){const c=newCtx(),mb=new MB();
 mb.B(0,.9,.4,8,.3,2.2,'#3a4150');for(let i=0;i<9;i++)mb.B(-3.6+i*.9,0,.4,.2,.9,1.8,'#59606d');
 for(let i=0;i<(t>=2?3:2);i++){const x=-2.2+i*1.7;mb.B(x,3.4,.4,1.5,1.5,1.9,'#79c18b');mb.Kd(x,2.0,.4,.9,1.4,'#5faa75',4);mb.B(x,2.0,.4,1.1,.12,1.4,'#3a5a45');}
 mb.B(-2.2,4.9,-.3,6.6,.35,.7,'#59606d');mb.B(-3.9,0,-1.5,.3,5,.3,'#6c7a8f');mb.B(3.9,0,-1.5,.3,5,.3,'#6c7a8f');
 mb.B(0,0,-2.6,8,2.6,2.4,'#79c18b');for(let i=0;i<4;i++){mb.B(-3+i*2,2.6,-2.6,1.2,1.8,2.4,'#5faa75');mb.B(-3+i*2+.55,2.6,-2.6,.12,1.8,2.2,'#b8e6f2',0,true);}
 const mat=new MB();mat.B(0,0,0,.9,.28,1.6,'#e9d8a8');mat.B(.1,.1,0,.6,.2,1.4,'#f0e2b8');
 const mm=new THREE.Group();for(let i=0;i<9;i++){const g=mat.mesh();g.position.set(-4.0+i*1.0,1.2,.4);mm.add(g);}c.grp.add(mm);c.anim.push({k:'slideX',obj:mm,len:1.0,spd:1.0,util:true,base:mm.position.clone()});
 for(const dy of [0,1.2]){const r=new MB().Ch(0,0,0,.55,2,'z','#b9c3d2',12);part(c,r,3.0,1.6+dy,.4,rot('z',dy?-4:4,{util:true}));}
 mb.B(3.0,0,-.7,.4,3.6,.3,'#6c7a8f');mb.B(3.0,0,1.5,.4,3.6,.3,'#6c7a8f');
 // Vorpresse: Rahmen, Hydraulikzylinder, beweglicher Pressstempel
 for(const z of [-.9,1.7])for(const x of [4.2,5.4]){mb.B(x,0,z,.28,3.9,.28,'#4a5566');}
 mb.B(4.8,3.9,.4,1.5,.3,2.9,'#5f6978');for(const z of [-.2,1.0]){mb.C(4.8,4.2,z,.22,.9,'#cfd5e0',8);}
 mb.B(4.8,1.0,.4,1.3,.25,2.4,'#59606d');mb.B(4.8,.9,.4,1.3,.12,2.5,'#ffc61a');
 const vp=new MB();vp.B(0,0,0,1.2,.3,2.2,'#c4cad6');vp.B(0,.3,0,1.0,.08,2.0,'#e6a23a');part(c,vp,4.8,2.4,.4,{k:'press',base0:2.4,amp:.9,util:true});
 mb.B(4.8,1.25,.4,1.5,.15,2.6,'#d9c28a');
 mb.B(-3.3,1.0,.4,.8,.5,2.4,C.yel);
 for(let i=0;i<3;i++)mb.P_(.6+i*.5,2.7,.4-.9,.6+i*.5,2.7,.4+.9,.06,'#7fd0ff');
 mb.B(1.6,0,2.3,1.4,1.6,1.1,'#e8edf3');mb.B(1.6,.8,2.86,1.0,.4,.05,'#7fd0ff',0,true);
 if(t>=1)lightMast(mb,4.2,3.4,6.5);if(t>=2)solarRow(mb,0,4.3,-2.6,7,2,5);
 if(t>=3){mb.B(0,5.4,.4,7.8,.2,2.2,'#e8edf3');}
 c.emit.push({x:3,y:3.8,z:.4,kind:'steam',rate:.6});
 c.top=7;c.beacon=[0,5.6,.4];c.grp.add(mb.mesh());return c;}
/* ======== 6. Eindampfanlage ======== */
function wasser(t){const c=newCtx(),mb=new MB();const eh=12+t*1.5;
 mb.C(-1.9,0,-1.3,1.05,eh,'#cdd5e0',14);for(let y=2.5;y<eh;y+=3)mb.C(-1.9,y,-1.3,1.1,.16,'#7a8aa0',14);mb.C(-1.9,eh,-1.3,1.05,.4,'#9aa9bd',14,.7);
 mb.C(.5,0,-2.2,.7,eh*.68,'#d3dbe4',12);mb.C(.5,eh*.68,-2.2,.7,.3,'#9aa9bd',12,.6);
 mb.P_(-1.9,eh*.9,-1.3,.5,eh*.64,-2.2,.28,'#c1ccd9');
 mb.Ch(-1.2,1.5,.6,1.15,2.8,'x','#4a8dbd',14);const imp=new MB();imp.Ch(0,0,0,.9,.18,'x','#e8edf3',12);for(let i=0;i<4;i++){imp.B(0,-.85,0,.1,1.7,.18,'#c7d0dc');imp.B(0,-.1,-.85,.1,.1,1.7,'#c7d0dc');}part(c,imp,-1.0,1.5,.6,rot('x',9,{util:true}));
 mb.B(-1.7,0,.6,.5,.8,.9,'#2a5c88');mb.B(1.9,0,.6,.9,1.0,1.1,'#2a5c88');
 mb.C(2.6,0,1.9,1.7,3.6,'#9ec3dc',16);mb.C(2.6,3.6,1.9,1.7,.2,'#7ea3bc',16);mb.C(-2.6,0,2.4,1.35,3.0,'#9ec3dc',14);mb.C(-2.6,3.0,2.4,1.35,.2,'#7ea3bc',14);
 const lvl=new MB();lvl.B(0,0,0,.3,1,.1,'#5fd0ff',0,true);c.piles.push(part(c,lvl,2.6,.3,3.62,{k:'pile',i:2,vertical:true}));
 mb.B(3.2,0,-2.4,1.8,2.4,2.2,'#8fb0c4');mb.B(3.2,2.4,-2.4,1.9,.25,2.3,'#5a7284');
 mb.B(-.4,0,3.4,3.2,2.2,1.3,'#2f6fb5');mb.B(-.4,2.2,3.4,3.3,.2,1.4,'#1f4f88');for(let i=0;i<5;i++)mb.B(-1.7+i*.65,.4,4.07,.4,1.3,.04,'#8fc4ff');
 if(t>=1){mb.B(-.4,2.4,3.4,3.2,2.0,1.3,'#2f6fb5');mb.B(-.4,4.4,3.4,3.3,.2,1.4,'#1f4f88');}
 mb.B(3.6,0,3.5,.9,1.1,.9,'#d9534f');mb.B(2.6,0,3.9,.9,1.1,.9,'#e8edf3');
 mb.P_(-1.9,1.2,-.2,.5,1.2,-.2,.2,C.pipeB);mb.P_(2.6,3.9,1.9,.5,eh*.5,-2.2,.18,C.pipeB);mb.P_(-2.6,.8,2.4,-2.6,.8,.8,.16,C.pipeB);
 if(t>=1)lightMast(mb,4.3,-3.8,7);if(t>=2)solarRow(mb,3.2,2.55,-2.4,1.6,1.6,3);if(t>=3)ladder(mb,-3.1,0,eh,-1.3,C.steelD);
 c.emit.push({x:-1.9,y:eh+.6,z:-1.3,kind:'steam',rate:2.0});c.emit.push({x:.5,y:eh*.68+.5,z:-2.2,kind:'steam',rate:1.2});
 c.top=eh+3;c.beacon=[-1.9,eh+2.6,-1.3];c.grp.add(mb.mesh());return c;}
/* ======== 7. Dampfpresse ======== */
function presse(t){const c=newCtx(),mb=new MB();const ph=8+t;
 mb.B(0,0,0,7.4,1.5,5,'#575e70');hazard(mb,0,1.5,2.52,7.4,.12);
 for(const [x,z] of [[-3.2,-1.9],[3.2,-1.9],[-3.2,1.9],[3.2,1.9]]){mb.B(x,1.5,z,.85,ph-1.5,.85,'#6f46a6');}
 mb.B(0,ph,0,7.6,1.7,5.2,'#8d6cb8');mb.B(0,ph+1.7,0,6.8,.3,4.4,'#6f46a6');
 for(const x of [-2.4,0,2.4])for(const z of [-1.2,1.2]){mb.C(x,ph+2.0,z,.4,1.4,'#cfd5e0',10);mb.C(x,ph+3.4,z,.5,.3,'#4a5566',10);}
 const pl=new MB();pl.B(0,0,0,6.4,.55,4.2,'#c4cad6');pl.B(0,.55,0,6.0,.12,3.8,'#e6a23a');for(const x of [-2.4,0,2.4])pl.C(x,.67,0,.3,ph-3.4,'#cfd5e0',8);
 part(c,pl,0,2.2,0,{k:'press',base0:2.2,amp:1.5,util:true});
 mb.B(0,1.55,0,6.6,.3,3.4,'#7a6a55',0);mb.B(0,1.85,0,6.4,.15,3.2,'#d9c28a');
 mb.B(4.2,0,.2,1.0,2.1,1.4,'#e8edf3');mb.B(4.2,1.0,.92,.8,.6,.05,'#7fd0ff',0,true);
 mb.Ch(-3.5,ph-.4,3.1,.3,7,'x','#c9ced8',10);mb.P_(-3.5,ph-.4,3.1,-3.5,ph-.4,1.9,.2,C.pipeO);mb.P_(3.5,ph-.4,3.1,3.5,ph-.4,1.9,.2,C.pipeO);mb.P_(-3.9,ph-.4,3.1,-3.9,0.3,3.1,.25,C.pipeO);
 if(t>=1){lightMast(mb,4.3,3.6,7);}
 if(t>=2){mb.B(0,ph+2.0,2.3,6.6,.1,.1,C.yel);solarRow(mb,0,ph+2.05,-2.3,6.6,1.2,5);}
 if(t>=3){mb.B(-3.9,ph+1.7,0,.15,1.3,4.4,'#ffcf33');}
 c.emit.push({x:-3.6,y:3,z:2.8,kind:'steam',rate:2.0});c.emit.push({x:3.6,y:3,z:2.8,kind:'steam',rate:2.0});c.emit.push({x:0,y:2,z:2.7,kind:'steam',rate:1.1});
 c.top=ph+5;c.beacon=[0,ph+3.8,0];c.grp.add(mb.mesh());return c;}
/* ======== 8. Diagonalsäge + Profilierer ======== */
function saege(t){const c=newCtx(),mb=new MB();
 for(const [x,z] of [[-3.7,-2.6],[3.7,-2.6],[-3.7,2.4],[3.7,2.4]])mb.B(x,0,z,.3,5.6,.3,'#8a6a52');
 mb.B(0,5.6,0,8.2,.3,5.8,'#ee9a68');for(let i=0;i<5;i++)mb.B(-3.2+i*1.6,5.6,0,.9,.1,5.2,'#b9ffee',0,true);
 mb.B(0,.9,0,8,.3,2.0,'#3a4150');for(let i=0;i<9;i++)mb.B(-3.6+i*.9,0,0,.2,.9,1.7,'#59606d');
 for(let i=0;i<3;i++)mb.B(-3.0+i*1.2,1.2,0,.9,.35,1.6,'#e0cd9a');
 mb.Beam(-.6,4.8,-2.4,.6,.9,2.2,.28,'#4a5566');mb.B(-.6,0,-2.4,.3,4.8,.3,'#6c7a8f');mb.B(.6,0,2.2,.3,.9,.3,'#6c7a8f');
 const saw=new MB();saw.Ch(0,0,0,1.0,.1,'z','#e8ebf0',20);for(let i=0;i<10;i++){const a=i/10*Math.PI*2;saw.B(Math.cos(a)*1.0,Math.sin(a)*1.0-.12,0,.18,.18,.14,'#c9ccd2');}saw.B(0,-.1,0,.3,.3,.3,'#5a6372');
 part(c,saw,0,2.4,0,{k:'sawrail',util:true});
 mb.B(2.6,0,-1.9,2.4,2.4,2.2,'#5f6978');mb.B(2.6,2.4,-1.9,2.6,.3,2.4,'#3a4150');mb.B(2.6,0.9,-.78,1.6,.7,.05,'#7fd0ff',0,true);
 for(let i=0;i<2;i++){const cu=new MB().Ch(0,0,0,.3,1.4,'z','#c6ccd6',8);part(c,cu,2.1+i*1,1.7,-.7,rot('z',9,{util:true}));}
 mb.C(-3.3,3.6,-1.2,.7,1.4,'#c6ccd6',9);mb.Kd(-3.3,1.4,-1.2,.7,2.2,'#adb6c4',9);mb.P_(-3.3,5,-1.2,-3.3,5.4,-2.4,.2,'#c9d0da');mb.B(-3.3,0,-1.2,1.3,1.3,1.5,'#d9a85c');
 mb.B(-3.7,0,2.9,1.6,1.1,1.1,'#d9a85c');
 // Verpackung: Stapler, Folienwickler (dreht), Palette
 mb.B(0,0,4.6,6.4,.35,2.2,'#59606d');mb.B(-2.4,.35,4.6,1.8,.4,1.4,'#e0cd9a');mb.B(-2.4,.75,4.6,1.7,.3,1.3,'#d6c28a');
 const wr=new MB();wr.Ch(0,0,0,.9,.14,'x','#e8edf3',14);wr.B(0,-.9,0,.12,1.8,.12,'#4a5566');part(c,wr,0,1.3,4.6,rot('x',2.8,{util:true}));
 mb.B(0,.35,4.6,.9,.9,.9,'#e8edf3');mb.B(0,1.3,3.5,.14,1.0,.14,'#59606d');
 mb.B(2.3,.35,4.6,1.3,.2,1.3,'#a98a56');for(let k=0;k<4;k++)mb.B(2.3,.55+k*.28,4.6,1.2,.26,1.2,'#e8d4a8');
 mb.B(3.6,0,4.6,.3,2.4,.3,'#6c7a8f');mb.B(3.6,2.4,4.6,.8,.5,.3,'#ffc61a');
 if(t>=1)lightMast(mb,4.4,3.7,7);if(t>=2)solarRow(mb,0,5.95,0,7.6,4.8,6);
 c.emit.push({x:-3.3,y:5.5,z:-2.4,kind:'steam',rate:.5});
 c.top=8;c.beacon=[0,7,0];c.grp.add(mb.mesh());return c;}
/* ======== 9. Fertigwarenlager ======== */
function lager(t){const c=newCtx(),mb=new MB();const hh=6+t*.6;
 mb.B(0,0,-.9,8,hh,5.6,'#8a98ee');mb.B(0,hh,-.9,8.2,.35,5.8,'#5f6cbc');
 const n=4+Math.min(2,t);for(let i=0;i<n;i++){const x=-3.4+i*(6.8/(n-1));mb.B(x,0,1.93,1.3,2.5,.08,'#2a3060');mb.B(x,2.5,1.93,1.3,.12,.1,'#ffd23a');mb.B(x,0,2.05,1.5,.7,.5,'#3a3f6b');}
 mb.B(0,3.2,2.35,8.4,.2,1.4,'#6f7bd6');for(const x of [-4.1,4.1])mb.B(x,0,2.9,.15,3.3,.15,'#59606d');
 for(let i=0;i<4;i++)mb.B(-2.7+i*1.8,hh+.3,-.9,1.2,.18,3.8,'#c8e8f5',0,true);
 mb.B(5.4,0,-1.5,2.4,.4,3,'#59606d');const ring=new MB();ring.Ch(0,0,0,.95,.2,'x','#e8edf3',14);ring.Ch(0,0,0,.8,.1,'x','#4a5566',14);part(c,ring,5.4,1.3,-1.5,rot('x',2.5,{util:true}));
 mb.B(5.4,.4,-1.5,.9,1.4,.9,'#e8d4a8');mb.B(6.4,0,-.2,.2,3,.2,'#6c7a8f');
 const lb=document.createElement('canvas');lb.width=256;lb.height=64;const g=lb.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,256,64);g.fillStyle='#2a8a42';g.fillRect(0,50,256,14);g.fillStyle='#26304a';g.font='900 34px system-ui';g.textAlign='center';g.fillText('LIGNATHERM',128,42);
 const sgn=new THREE.Mesh(new THREE.PlaneGeometry(4.4,1.1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(lb)}));sgn.position.set(0,hh-1.2,1.97);c.grp.add(sgn);
 c.palletSpots=[];for(let r=0;r<3;r++)for(let k=0;k<8;k++)c.palletSpots.push([-3.5+k*1.0,3.9+r*1.4-1.0]);
 if(t>=1)lightMast(mb,-4.4,3.6,7);if(t>=2)solarRow(mb,0,hh+.4,-.9,7.4,4.6,6);if(t>=3){mb.B(0,hh+.36,-.9,8.2,.1,5.8,'#ffcf33');}
 c.top=hh+3;c.beacon=[0,hh+2.2,-.9];c.grp.add(mb.mesh());return c;}
/* ======== Bauplatz ======== */
function plot(next){const c=newCtx(),mb=new MB();
 mb.B(0,0,0,8.4,.12,8.4,next?'#e9e6b0':'#c4cbb6');
 for(let i=0;i<14;i++){const col=i%2?'#ffc61a':'#2a2d36';mb.B(-4.1+i*.63,.12,4.15,.63,.09,.3,col);mb.B(-4.1+i*.63,.12,-4.15,.63,.09,.3,col);mb.B(4.15,.12,-4.1+i*.63,.3,.09,.63,col);mb.B(-4.15,.12,-4.1+i*.63,.3,.09,.63,col);}
 mb.B(-2.8,.12,-2.6,2.4,1.8,1.4,next?'#4a7fd9':'#7a8696');mb.B(-2.8,1.9,-2.6,2.5,.1,1.5,'#3a4150');
 for(let i=0;i<4;i++)mb.Ch(2.2,.5+(i%2)*.55,-2.9+i*.3,.28,3,'x','#9aa7b8',8);
 mb.B(2.8,.12,2.6,1.2,.7,1.2,'#d9a85c');mb.B(1.7,.12,2.9,.9,.5,.9,'#b0b6c0');
 if(next){mb.B(-3,.12,2.6,.5,9,.5,'#ffc61a');for(let y=1;y<9;y+=1.2)mb.Beam(-3,y,2.6,-3.3,y+1.2,2.6,.08,'#e0a800');
  const jib=new MB();jib.B(3,0,0,7,.35,.35,'#ffc61a');jib.B(-1.8,0,0,2.4,.9,.9,'#59606d');jib.P_(4.8,0,0,4.8,-2.4,0,.04,'#222');jib.B(4.8,-3,0,.5,.6,.5,'#e24b4b');part(c,jib,-3,9.3,2.6,rot('y',.35,{always:true}));}
 c.top=next?10:3;c.beacon=[0,4,0];c.grp.add(mb.mesh());return c;}
W3.MODELS={annahme,energie,refiner,trockner,form,wasser,presse,saege,lager,plot};
})();
