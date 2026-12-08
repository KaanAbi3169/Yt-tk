/* Teil 2: Anlagenmodelle. Realitätsnahe, prozedural gebaute Industrieanlagen.
   Konventionen: Ursprung = Mitte der Station, Sockel ±4,8; sichtbar sind die +x- und +z-Seiten. */
(function(){
const MB=W3.MB,K=W3.kit,sh=K.sh;
const rot=(axis,spd,extra)=>Object.assign({k:'rot',axis,spd},extra);
function part(ctx,mb,x,y,z,spec){const m=mb.mesh();m.position.set(x,y,z);ctx.grp.add(m);spec.obj=m;spec.base=m.position.clone();ctx.anim.push(spec);return m;}
function newCtx(){return {grp:new THREE.Group(),anim:[],emit:[],piles:[],top:8,beacon:[0,10,0]};}
const ALU='#c3cbd6',ALUD='#98a3b3',STEEL='#7d8aa0',YEL='#f2c12a',BLU='#2f5fb0';
const chips=(mb,x,z,r,h)=>{mb.K(x,0,z,r,h,'#cf9a45',10);mb.K(x+r*.28,0,z+r*.2,r*.7,h*.8,'#bd8434',9);mb.K(x-r*.3,0,z+r*.35,r*.55,h*.62,'#dba955',8);};
/* ======================= 1. Hackschnitzel-Annahme ======================= */
function annahme(t){const c=newCtx(),mb=new MB();const hs=8+Math.min(t,6)*1.7,r=1.22,n=t>=3?4:t>=1?3:2,xs=[-3.2,-.55,2.1,4.75];
 for(let i=0;i<n;i++)K.silo(mb,xs[i],-2.9,r,hs,t>=3?'#e3e7ed':'#d0d5dc');
 // Stufenausbau: Entstaubung, Steuerhaus, Überdachung (alles innerhalb des Hüllraums)
 if(t>=2){const fx=-5.2;mb.C(fx,0,-4.6,.5,hs*.5,'#aeb7c4',10);mb.K(fx,hs*.5,-4.6,.65,.9,'#7d8798',10);mb.Beam(fx,hs*.45,-4.6,xs[0]-.9,hs-.5,-2.9,.12,'#8d939d');}
 if(t>=3)W3.kit.cabin(mb,4.6,3.7,2.6,2.4,2.8,{col:'#e7eaee',trim:'#2f6fb5',roof:'flat',door:{face:'z+',at:-.3},win:[{face:'x-',at:0},{face:'x+',at:0}]});
 if(t>=4){mb.B(1.5,3.3,3.7,4.2,.2,3.0,'#2f6fb5');for(const [px,pz] of [[-.5,2.4],[3.5,2.4],[-.5,5],[3.5,5]])mb.B(px,0,pz,.2,3.3,.2,'#59606d');}
 if(t>=5){for(let i=0;i<n;i++)mb.Ch(xs[i],hs+.5,-2.9,.12,2.2,'y','#d93a3a',6);}
 // weitere Silos in zweiter Reihe (ab Ausbaustufe 4 / 5 / 6)
 [[-1.9,-5.5,4],[.8,-5.5,5],[3.5,-5.5,6]].forEach(([x,z,tt])=>{if(t>=tt){K.silo(mb,x,z,r,hs-2,'#d3d9e2');}});
 // Plattform + Galerie über den Silos
 mb.B((xs[0]+xs[n-1])/2,hs+1.15,-2.9,xs[n-1]-xs[0]+1.8,.8,1.0,'#59606d');mb.B((xs[0]+xs[n-1])/2,hs+1.95,-2.9,xs[n-1]-xs[0]+2,.12,1.1,'#8d96a6');K.rail(mb,xs[0]-1,-2.2,xs[n-1]+1,-2.2,hs+1.95,.9);
 // Füllstandsanzeigen (animiert) + Leiter
 const lv=new MB();lv.B(0,0,0,.34,1,.1,'#5fd07a',0,true);
 for(let i=0;i<n;i++){const l=lv.mesh();l.position.set(xs[i]+.9,1.5,-2.9+r*.7);c.grp.add(l);c.anim.push({k:'silo',obj:l,i,hs});mb.B(xs[i]+.9,1.4,-2.9+r*.7-.02,.46,hs-3.1,.08,'#2f3542');}
 // Schrägförderer (Galerie) vom Walzensieb zur Silo-Spitze
 K.gallery(mb,-5.5,2.4,.4,-5.5,hs+1.2,-2.9,.95);
 mb.B(-5.5,hs+1.2,-2.9,1.2,.1,.1,'#59606d');
 // Walzensieb-Gehäuse (offen, Rollen sichtbar)
 mb.B(-2.8,0,1.4,3.8,.4,2.8,'#59606d');for(const [px,pz] of [[-4.5,.2],[-1.1,.2],[-4.5,2.6],[-1.1,2.6]])mb.B(px,.4,pz,.2,1.9,.2,'#6c7a8f');
 mb.B(-2.8,2.2,2.75,3.8,.35,.1,'#3d63b8');mb.B(-4.7,2.0,1.4,.12,.9,2.8,'#3d63b8');mb.B(-.9,2.0,1.4,.12,.9,2.8,'#3d63b8');
 mb.Kd(-2.8,.4,1.4,1.5,1.2,'#59606d',4);
 for(let i=0;i<6;i++){const rr=new MB().Ch(0,0,0,.2,2.3,'z','#b9c3d2',9);rr.B(0,-.04,0,.46,.1,.4,'#7e8a9c');part(c,rr,-4.35+i*.58,2.0,1.4,rot('z',-4,{util:true}));}
 K.gallery(mb,.3,.7,2.8,-2.2,1.9,1.9,.9);
 // Aufgabetrichter (Abkippstelle) mit Rost und Mauern
 mb.B(1.5,0,3.7,3.6,.5,2.2,'#a2a7b0');mb.B(.0,.5,3.7,.4,1.3,2.2,'#8d939d');mb.B(3.0,.5,3.7,.4,1.3,2.2,'#8d939d');mb.B(1.5,.5,4.7,3.6,.8,.3,'#8d939d');K.hazard(mb,1.5,1.3,4.7,3.6,.12);
 mb.B(1.5,.5,3.6,2.9,.08,1.6,'#2a2d36');for(let i=0;i<9;i++)mb.B(.2+i*.3,.55,3.6,.05,.1,1.6,'#8d96a6');
 if(t>=1){for(const dx of [-1.7,1.7]){mb.B(1.5+dx,0,2.8,.2,4.6,.2,'#59606d');mb.B(1.5+dx,0,4.7,.2,4.6,.2,'#59606d');}mb.B(1.5,4.6,3.7,4.0,.2,2.6,'#6a7384');mb.B(1.5,4.8,3.7,3.6,.08,2.3,'#7a828d');
  // Annahmehalle: dreiseitig geschlossen (Seitenwände, Sockel, Farbband), Oberlichter, Absaugung mit Gewebefilter auf dem Dach
  for(const dx of [-1.75,1.75]){mb.B(1.5+dx,.5,3.75,.1,4.0,1.9,'#d9dee6');mb.B(1.5+dx,.5,3.75,.12,.9,1.95,'#7d838e');mb.B(1.5+dx,3.2,3.75,.13,.45,1.95,'#3d63b8');}
  for(let i=0;i<3;i++)mb.B(.6+i*.9,4.95,3.7,.7,.22,1.6,'#8fc3e0');
  mb.B(2.6,5.0,3.7,1.5,1.3,1.3,'#b9c2cf');mb.B(2.6,6.3,3.7,1.6,.12,1.4,'#7d838e');for(let i=0;i<3;i++)mb.Kd(2.2+i*.4,5.0,3.7,.38,.5,'#8896a8',6);
  mb.C(2.6,6.4,3.7,.22,.7,'#aeb7c4',10);K.pipe(mb,1.1,5.5,3.7,2.0,5.5,3.7,.16,ALU);K.pipe(mb,1.1,5.5,3.7,1.1,4.9,3.7,.16,ALU);}
 // Haufen (animiert) + Bedienkabine
 c.piles.push(part(c,(()=>{const p=new MB();chips(p,0,0,2.2,2.4);return p;})(),-3.7,0,3.5,{k:'pile',i:0}));
 K.hall(mb,3.7,0.9,2.3,2.2,2.5,'#e1e5ea',{trim:'#3d63b8',win:[1.0,2.0],winx:[1.0,2.0],ribs:false});
 K.mast(mb,4.4,4.3,8);if(t>=1)K.mast(mb,-4.5,4.4,8);if(t>=3)K.solar(mb,3.7,3.1,.9,2.0,1.8,3);
 c.top=hs+3.5;c.beacon=[1,hs+2.8,-2.9];c.grp.add(mb.mesh());return c;}
/* ======================= 2. Energiezentrale ======================= */
function energie(t){const c=newCtx(),mb=new MB();const hh=9+Math.min(t,4);
 // Kesselhaus (Stahlbau + Verkleidung)
 K.hall(mb,.6,-.8,4.8,4.2,hh,'#8f99a8',{trim:'#454d5c',ribs:true,win:[1.5,3.0],winx:[1.5,3.0]});mb.B(.6,hh-2.0,1.33,4.8,.45,.05,'#e0702a');mb.B(3.03,hh-2.0,-.8,.05,.45,4.2,'#e0702a');mb.B(.6,hh-3.2,1.33,4.8,.12,.05,'#e0702a');
 mb.B(.6,hh+.4,-.8,3.2,1.6,3,'#8a8f9a');mb.Ch(-.6,hh+1.9,-.8,.62,4.2,'x','#9aa3b2',14);for(const x of [-1.9,.6]){mb.B(x,hh+.4,-.8,.2,1.0,1.4,'#59606d');}
 // Rußbläser + Revisionsbühne
 for(let i=0;i<4;i++){mb.P_(3.0,2.2+i*1.6,-1.8+i*.5,4.4,2.2+i*1.6,-1.8+i*.5,.06,'#3a4150',6);mb.B(3.0,2.0+i*1.6,-1.8+i*.5,.4,.4,.4,'#59606d');}
 K.deck(mb,3.8,5.2,-.2,2.0,3.4,YEL);K.stairs(mb,4.9,0,1.4,0,-1,5.2,.9);
 // Gewebefilter mit Trichtern
 mb.B(-3.0,2.0,-1.3,2.5,3.2,2.5,'#7f8ea3');mb.B(-3.0,5.2,-1.3,2.7,.25,2.7,'#59606d');for(let i=0;i<4;i++){mb.Kd(-3.8+i*.52,0,-1.3,.5,2.0,'#6a7890',6);}for(const x of [-3.9,-2.1])for(const z of [-2.4,-.2])mb.B(x,0,z,.2,2.0,.2,'#59606d');
 for(let i=0;i<4;i++)mb.C(-3.8+i*.52,5.45,-1.3,.2,.5,'#d9dde4',8);
 // Saugzug (Lüfter) + Kanäle + Schornstein
 const chh=18+t*3;mb.C(2.9,0,-3.5,.8,chh,'#d3d6dc',16,.66);for(let k=0;k<3;k++)mb.C(2.9,chh-1.4-k*2.4,-3.5,.72,1.1,'#d83a2a',16,.66);mb.C(2.9,chh,-3.5,.58,.3,'#59606d',12);K.ladder(mb,3.6,0,chh,-3.5,'z');
 mb.Ch(.2,.9,-3.6,1.0,1.6,'z','#6e7a90',16);mb.B(.2,.2,-3.6,1.7,1.7,1.0,'#3d63b8');mb.B(-1.9,2.0,-3.6,2.2,1.2,1.2,'#9aa3b2');mb.B(1.6,2.8,-3.5,2.6,1.2,1.2,'#9aa3b2');
 // Beschickungsschurre an der Ostseite (Brennstoff vom Förderband)
 K.gallery(mb,5.2,.9,.6,3.2,4.6,.6,.9);mb.B(3.5,3.9,.6,1.2,1.2,1.2,'#8a8f9a');mb.Kd(3.2,3.2,.6,.8,.8,'#6a6f7a',4);
 // Aschesilo + Verladerüssel, Harnstofftank, Rohre
 K.silo(mb,3.6,.9,.62,5.0,'#9aa0aa');mb.C(3.6,0,.9,.3,1.8,'#59606d',8);K.tank(mb,3.0,3.2,.8,2.8,'#eef2f6',{cone:.35,gauge:true});
 K.pipe(mb,.6,hh+1.9,-.8,.6,hh+4,-.8,.2,ALU);K.pipe(mb,.6,hh+4,-.8,.6,hh+4,-4.2,.2,ALU);K.valve(mb,.6,hh+4.2,-2.2,'#d83a2a');K.pipe(mb,1.6,.8,-4.4,1.6,.8,-5,.25,'#c9ced8');
 if(t>=1)K.mast(mb,4.4,4.0,8);if(t>=2){K.solar(mb,.6,hh+.4,-.8,3.0,2.6,4);K.tank(mb,-4.6,.3,.55,3.4,'#eef2f6',{cone:.3});}
 if(t>=3){mb.B(.6,hh+.1,-.8,5.2,.1,4.6,'#ffcf33');K.hazard(mb,.6,2.0,1.33,4.2,.1);}
 // Ausbaustufen: Economiser, Schaltanlage, Elektrofilter, Rückkühler (innerhalb des Hüllraums)
 if(t>=1){mb.B(-4.9,0,-1.0,1.5,3.2,2.4,'#7d8798');for(let i=0;i<4;i++)mb.B(-4.9,.4+i*.7,.2,1.4,.12,.08,'#59606d');mb.Ch(-4.0,2.4,-1.0,.14,2.2,'x','#aeb7c4',8);}
 if(t>=3)W3.kit.cabin(mb,4.6,2.6,2.0,2.8,3.4,{col:'#e7eaee',trim:'#2f6fb5',roof:'flat',door:{face:'z+',at:0},win:[{face:'x+',at:0}],ac:true,acFace:'x+'});
 if(t>=4){mb.B(.6,0,-4.7,5.0,3.6,1.8,'#8a93a3');for(let i=0;i<5;i++)mb.K(-1.4+i*1.0,-.6,-4.7,.45,1.0,'#59606d',6);mb.B(.6,3.6,-4.7,5.2,.2,2.0,'#3a4150');}
 if(t>=5){mb.C(-2.6,0,-4.7,.45,11.5,'#9aa3af',10);mb.B(-2.6,10.9,-4.7,.9,.5,.9,'#d83a2a');}
 const gl=new MB();gl.B(0,0,0,1.8,1.0,.05,'#ff7a1a',0,true);part(c,gl,-.9,1.6,1.32,{k:'flicker'});
 c.emit.push({x:2.9,y:chh+.3,z:-3.5,kind:'smoke',rate:2.6});c.emit.push({x:-1.0,y:hh+2.6,z:-.8,kind:'steam',rate:.8});
 c.top=chh+2;c.beacon=[.6,hh+2.5,-.8];c.grp.add(mb.mesh());return c;}
/* ======================= 3. Druckzerfaserung ======================= */
function refiner(t){const c=newCtx(),mb=new MB();const kh=11+t;
 // Stahlgerüst aus Profilen
 for(const [x,z] of [[-2.8,-2.8],[2.8,-2.8],[-2.8,2.0],[2.8,2.0]]){mb.B(x,0,z,.3,kh-.6,.3,'#6e7b8f');mb.B(x,0,z,.12,kh-.6,.42,'#5a6679');}
 for(const y of [4.4,8.6,kh-.6]){mb.B(0,y,-.4,5.9,.22,5.0,'#5a6679');}
 for(const y of [0,3,6,9]){if(y+3<=kh){mb.Beam(2.8,y,2.0,-2.8,y+3,2.0,.11,'#8896a8');mb.Beam(-2.8,y,2.0,2.8,y+3,2.0,.11,'#8896a8');mb.Beam(2.8,y,2.0,2.8,y+3,-2.8,.11,'#8896a8');}}
 K.deck(mb,0,4.5,-.4,5.9,5.0,YEL);K.deck(mb,0,8.7,-.4,5.9,5.0,YEL);K.stairs(mb,3.3,0,2.7,0,-1,4.5,1.0);K.stairs(mb,3.3,4.5,-2.9,0,1,4.2,1.0);
 // Vordämpfbehälter (oben), vertikaler Kocher
 mb.C(0,kh-.6,-.6,1.95,3.0,ALU,18);mb.C(0,kh+1.2,-.6,2.0,.2,ALUD,18);mb.K(0,kh+2.4,-.6,1.95,1.5,ALUD,18);mb.C(0,kh+3.7,-.6,.35,.5,'#59606d',8);
 mb.C(0,.5,-.6,1.3,kh-.4,ALU,18);for(const y of [2.8,5.6,8.4])mb.C(0,y,-.6,1.38,.2,ALUD,18);
 mb.B(0,5.8,.75,.9,1.3,.12,'#59606d');mb.B(0,5.9,.82,.7,1.1,.05,'#2f3542');   // Mannloch
 mb.B(1.35,kh-1.4,-.6,.14,2.0,.18,'#2f3542');mb.B(1.42,kh-1.4,-.6,.08,1.8,.1,'#5fd07a',0,true); // Füllstandsmessung
 mb.C(0,0,-.6,1.55,.7,'#7d8aa0',16);
 // Stopfschnecke (schräg) mit Antrieb
 mb.P_(-4.6,7.2,1.6,-1.0,kh-.2,-.4,.62,'#52627a',12);mb.P_(-4.6,7.2,1.6,-3.2,8.4,.9,.82,'#3d63b8',12);mb.B(-5.2,6.2,1.9,1.6,1.4,1.6,BLU);mb.C(-5.9,6.3,2.4,.45,1.5,'#2f5fb0',10);
 const sc=new MB();sc.C(0,0,0,.34,1.2,'#e8edf3',10);sc.B(0,.2,0,1.0,.1,.1,'#5a6372');part(c,sc,-5.9,7.9,2.4,rot('y',5,{util:true}));
 // Austragsschnecke / C-Feeder / Einspeiseschnecke
 mb.Ch(1.1,.95,-.6,.5,2.4,'x','#5a6879',10);mb.B(2.2,.35,-.6,.9,1.3,1.0,'#5a6879');
 // Einscheibenrefiner (Gehäuse), Kupplungsschutz, Hauptmotor auf Fundament
 mb.B(3.5,0,1.2,3.0,.35,2.8,'#8d939d');mb.Ch(2.4,1.8,1.2,1.35,1.7,'x','#7d8aa0',18);mb.B(2.4,.5,1.2,1.6,.9,2.2,'#52627a');for(let i=0;i<8;i++){const a=i/8*6.283;mb.B(2.4+.8*0,1.8+Math.sin(a)*1.38,1.2+Math.cos(a)*1.38,1.5,.14,.14,'#52627a');}
 mb.B(4.0,.35,1.2,1.0,1.4,1.8,YEL);mb.Ch(4.6,1.45,1.2,1.15,2.6,'x',BLU,18);for(let i=0;i<5;i++)mb.Ch(4.6,1.45,1.2,1.2,.12,'x','#1f4684',18);mb.B(4.6,.35,1.2,2.4,.25,2.4,'#59606d');
 mb.B(4.8,.4,1.2,2.5,2.6,2.5,'#c3cad6');mb.B(4.8,3.0,1.2,2.6,.14,2.6,'#8d96a6');mb.B(4.8,1.2,2.47,2.0,1.3,.05,'#2b3f5c');for(let i=0;i<5;i++)mb.B(4.8,.7+i*.13,2.48,1.9,.05,.04,'#7d8aa0');mb.B(4.8,2.6,2.47,2.5,.2,.05,'#e0702a');   // Schalldämmhaube mit Sichtfenster
 const fw=new MB();fw.Ch(0,0,0,.95,.25,'x','#d0d5de',16);fw.B(0,-.8,0,.12,1.6,.12,'#4a5566');fw.B(0,-.06,-.8,.12,.12,1.6,'#4a5566');part(c,fw,1.5,1.7,1.2,rot('x',6,{util:true}));
 // Blasleitung → Startzyklon
 K.pipe(mb,1.2,1.6,2.8,-3.6,1.6,2.8,.36,'#c9d0da');K.pipe(mb,-3.6,1.6,2.8,-3.6,6.0,2.8,.36,'#c9d0da');K.cyclone(mb,-3.6,6.2,2.8,.95,2.5);K.pipe(mb,-3.6,8.9,2.8,-3.6,10.4,2.8,.26,'#c9d0da');
 // Dampfleitungen (isoliert) + Ventile
 K.pipe(mb,0,kh-1.5,-.6,3.9,kh-1.5,-.6,.22,ALU);K.pipe(mb,3.9,kh-1.5,-.6,3.9,2.4,.4,.22,ALU);K.valve(mb,3.9,kh-1.2,-.6,'#d83a2a');K.valve(mb,3.9,6.0,.1,'#d83a2a');
 mb.B(-1.9,4.5,.9,1.6,1.5,.9,'#e8edf3');mb.B(-1.9,5.3,1.36,1.2,.5,.05,'#7fd0ff',0,true);   // Schaltkasten Schmierung
 // Filter F1–F4 und Doppelzyklon
 for(let i=0;i<4;i++){const x=-2.4+i*1.6;mb.B(x,1.1,4.5,1.2,1.5,1.5,'#7f8ea3');mb.Kd(x,0,4.5,.55,1.1,'#5a6879',6);mb.B(x,2.6,4.5,1.0,.25,1.3,'#b9c3d2');mb.B(x,1.6,5.27,.6,.4,.05,'#5fd07a',0,true);mb.B(x-.5,0,3.8,.12,1.1,.12,'#59606d');mb.B(x+.5,0,5.2,.12,1.1,.12,'#59606d');}
 K.pipe(mb,-2.4,3.1,4.5,3.2,3.1,4.5,.3,'#c9d0da');if(t>=1){for(const x of [1.4,3.0])K.cyclone(mb,x,3.6,4.5,.6,1.8);}
 if(t>=1)K.mast(mb,5.2,3.6,8);if(t>=2)K.ladder(mb,-3.3,0,8.6,2.1,'z');
 c.emit.push({x:0,y:kh+4.3,z:-.6,kind:'steam',rate:1.6});c.emit.push({x:-3.6,y:10.6,z:2.8,kind:'steam',rate:1.2});c.emit.push({x:2.4,y:3.6,z:1.2,kind:'steam',rate:.7});
 c.top=kh+6;c.beacon=[0,kh+5,-.6];c.grp.add(mb.mesh());return c;}
/* ======================= 4. Trockner / Leimung ======================= */
function trockner(t){const c=newCtx(),mb=new MB();const hh=9;
 // Heißgaserzeuger
 mb.B(-3.6,0,2.8,2.6,2.6,2.4,'#a86a45');mb.B(-3.6,2.6,2.8,2.7,.25,2.5,'#6a4a35');mb.Ch(-1.9,1.1,2.8,.55,1.6,'x','#c9ced8',12);mb.C(-4.4,2.6,2.8,.4,2.8,'#9aa3b2',10);for(let i=0;i<3;i++)mb.B(-3.6,.4+i*.7,4.03,1.6,.35,.05,'#3a2a20');
 // Rohrstromtrockner: isolierte Rohre (Aluverkleidung)
 mb.C(-3.2,0,-1.2,.82,hh,ALU,16);for(const y of [2.2,4.5,6.8])mb.C(-3.2,y,-1.2,.9,.14,ALUD,16);
 mb.Ch(0,hh+.3,-1.2,.82,6.8,'x',ALU,16);mb.C(3.2,3.7,-1.2,.82,hh-3.4,ALU,16);mb.B(-3.2,hh,-1.2,1.75,.9,1.75,ALU);mb.B(3.2,hh,-1.2,1.75,.9,1.75,ALU);
 for(const x of [-3.2,3.2])mb.C(x,hh+.9,-1.2,.82,.12,ALUD,16);
 for(const x of [-1.4,.8,2.4]){mb.B(x,hh-1.2,-1.2,.22,1.2,.22,'#59606d');}
 K.deck(mb,-3.2,4.5,-.1,2.4,2.0,YEL);K.stairs(mb,-4.6,0,.8,0,-1,4.5,.9);
 // Großzyklon + Zellenradschleuse
 K.cyclone(mb,3.2,0.8,-1.2,1.5,3.4);K.pipe(mb,3.2,4.2,-1.2,3.2,5.2,-1.2,.3,ALU);
 const rv=new MB();rv.Ch(0,0,0,.36,.6,'x','#aeb7c4',10);for(let i=0;i<6;i++){rv.B(0,0,0,.5,.12,.12,'#3a4150');}part(c,rv,3.2,.35,-1.2,rot('x',3,{util:true}));
 // Saugzuggebläse (Rotor sichtbar)
 mb.B(1.0,0,2.9,2.2,2.2,1.5,'#52627a');mb.Ch(1.0,1.1,2.1,1.0,.6,'z','#6e7a90',20);const fan=new MB();for(let i=0;i<6;i++){const a=i/6*6.283;fan.B(Math.cos(a)*.5,Math.sin(a)*.5,0,.55,.14,.06,'#d9dde4',a);}fan.Ch(0,0,0,.14,.2,'z','#3a4150',8);part(c,fan,1.0,1.1,2.45,rot('z',9,{util:true}));
 mb.B(1.0,0,4.1,1.4,1.6,.7,'#3d63b8');
 // Blowline-Abgang zum Beleimungsaggregat (Westseite) + Zyklon-Ablauf
 K.pipe(mb,-4.7,2.2,-1.2,-4.7,7.8,-1.2,.5,ALU);K.valve(mb,-4.7,4.0,-.5,'#d83a2a');
 mb.C(1.1,0,-3.6,.4,hh-1,'#9aa3b2',8);
 if(t>=1)K.mast(mb,4.6,4.4,8);if(t>=2){K.solar(mb,-3.6,2.9,2.8,2.4,2.2,3);K.deck(mb,3.2,6.0,-1.2,2.4,2.2,YEL);}
 if(t>=3){K.pipe(mb,-3.2,hh+1.3,-1.2,3.2,hh+1.3,-1.2,.14,'#e8872f');}
 c.emit.push({x:1.1,y:hh-.8,z:-3.6,kind:'steam',rate:1.7});c.emit.push({x:3.2,y:5.4,z:-1.2,kind:'steam',rate:.9});c.emit.push({x:-4.4,y:5.5,z:2.8,kind:'smoke',rate:.6});
 c.top=11;c.beacon=[0,hh+2.2,-1.2];c.grp.add(mb.mesh());return c;}
/* ======================= 5. Formstation + Vorpresse ======================= */
function form(t){const c=newCtx(),mb=new MB();
 // Maschinenhalle (Rückseite), Faserbunker der Vorpresse (Ost)
 K.hall(mb,-1.2,-3.0,7.2,2.6,4.4,'#7fa889',{trim:'#4d7a5a',ribs:true,sky:4,win:[1.6,3.2]});
 mb.B(3.4,2.0,-.6,3.0,3.4,3.4,'#aeb9c8');mb.B(3.4,5.4,-.6,3.1,.25,3.5,'#59606d');mb.Kd(3.4,.3,-.6,1.4,1.7,'#8794a8',4);mb.B(3.4,0,-.6,.3,.5,.3,'#6c7a8f');
 for(const [x,z] of [[2.0,-2.2],[4.8,-2.2],[2.0,1.0],[4.8,1.0]])mb.B(x,0,z,.22,2.2,.22,'#6c7a8f');
 mb.B(3.4,4.4,1.14,.5,2.6,.06,'#5fd07a',0,true);mb.B(3.4,4.4,1.1,.64,2.6,.04,'#2f3542');K.pipe(mb,3.4,5.6,-.6,5.0,7.0,-.6,.32,'#c9d0da');K.pipe(mb,5.0,7.0,-.6,5.0,9.2,-.6,.32,'#c9d0da');K.cyclone(mb,3.4,5.8,-.6,.9,2.2);
 // Formband (Fluss nach Westen) mit Streuköpfen und Portal
 mb.B(-1.2,.9,.9,7.4,.3,2.0,'#2f3542');mb.B(-1.2,.6,.9,7.4,.3,2.2,'#59606d');for(let i=0;i<8;i++)mb.B(-4.6+i*1.0,0,.9,.22,.6,1.8,'#59606d');
 for(const x of [1.7,-3.6])for(const z of [-.2,2.0]){mb.B(x,0,z,.26,4.8,.26,'#6e7b8f');}mb.B(.2,4.7,-.2,6,.26,.3,'#5a6679');mb.B(.2,4.7,2.0,6,.26,.3,'#5a6679');
 for(let i=0;i<(t>=2?3:2);i++){const x=1.0-i*1.7;mb.B(x,2.8,.9,1.6,1.6,1.8,'#a9b5c4');mb.Kd(x,1.7,.9,1.0,1.1,'#8794a8',4);mb.B(x,1.7,.9,1.2,.1,1.4,'#2f3542');mb.B(x,4.4,.9,1.4,.25,1.5,'#5a6679');mb.B(x,3.2,1.82,.7,.5,.05,'#5fd07a',0,true);}
 const mat=new MB();mat.B(0,0,0,.9,.26,1.7,'#e8d6a4');mat.B(.1,.1,0,.6,.18,1.5,'#f1e3b8');
 const mm=new THREE.Group();for(let i=0;i<9;i++){const g=mat.mesh();g.position.set(-4.8+i*1.0,1.3,.9);mm.add(g);}c.grp.add(mm);c.anim.push({k:'slideX',obj:mm,len:-1.0,spd:1.0,util:true,base:mm.position.clone()});
 // Sensorik: Flächengewicht (Radiometrie) und Fremdkörper/Metall
 K.sensor(mb,-1.4,1.4,.9,2.3,2.6,'z');const s1=new MB();s1.B(0,0,0,.06,.06,1.7,'#ff2a2a',0,true);part(c,s1,-1.4,2.7,.9,{k:'scan',amp:1.2,util:true});
 K.sensor(mb,-3.0,1.4,.9,2.3,2.6,'z');
 // Vorpresse (West)
 for(const z of [-.2,2.0])for(const x of [-4.9,-6.2]){mb.B(x,0,z,.3,4.0,.3,'#4a5566');}
 mb.B(-5.5,4.0,.9,1.8,.34,3.0,'#5f6978');for(const z of [.3,1.5]){mb.C(-5.5,4.3,z,.24,.9,'#cfd5e0',8);}
 mb.B(-5.5,1.0,.9,1.5,.25,2.6,'#59606d');mb.B(-5.5,.9,.9,1.5,.12,2.7,YEL);const vp=new MB();vp.B(0,0,0,1.3,.3,2.4,'#c4cad6');vp.B(0,.3,0,1.1,.08,2.2,'#e6a23a');part(c,vp,-5.5,2.5,.9,{k:'press',base0:2.5,amp:.9,util:true});mb.B(-5.5,1.25,.9,1.6,.15,2.8,'#d9c28a');
 mb.B(1.0,0,3.4,1.6,2.0,.9,'#e8edf3');mb.B(1.0,1.0,3.86,1.2,.6,.05,'#7fd0ff',0,true);mb.B(1.0,2.0,3.4,1.7,.08,1.0,'#8d96a6');
 if(t>=1)K.mast(mb,5.4,3.4,7);if(t>=2)K.solar(mb,-1.2,5.05,-3.0,7,2.4,6);
 c.emit.push({x:-5.5,y:4.6,z:.9,kind:'steam',rate:.6});
 c.top=9.5;c.beacon=[0,6,.5];c.grp.add(mb.mesh());return c;}
/* ======================= 6. Eindampfanlage (GEA) ======================= */
function wasser(t){const c=newCtx(),mb=new MB();const eh=13+t*1.5;
 // Stahlgerüst + Bühnen für die Verdampfer-Kolonnen
 for(const [x,z] of [[-3.8,-3.0],[-.2,-3.0],[-3.8,.8],[-.2,.8]])mb.B(x,0,z,.24,eh-1,.24,'#6e7b8f');
 for(const y of [4.5,9.0])mb.B(-2.0,y,-1.1,4.0,.2,4.0,'#5a6679');K.deck(mb,-2.0,4.5,-1.1,4.0,4.0,YEL);K.deck(mb,-2.0,9.0,-1.1,4.0,4.0,YEL);K.stairs(mb,.3,0,1.2,0,-1,4.5,.9);
 // Fallstromverdampfer + Abscheider (isoliert)
 mb.C(-2.9,0,-1.9,.88,eh,ALU,16);for(let y=2.6;y<eh;y+=2.6)mb.C(-2.9,y,-1.9,.95,.14,ALUD,16);mb.C(-2.9,eh,-1.9,.88,.5,ALUD,16,.6);
 mb.C(-.9,0,-1.9,1.25,eh*.62,'#cdd5e0',18);mb.C(-.9,eh*.62,-1.9,1.25,.3,ALUD,18,.55);K.pipe(mb,-2.9,eh*.9,-1.9,-.9,eh*.6,-1.9,.3,ALU);K.pipe(mb,-2.9,1.2,-.9,-.9,1.2,-.9,.22,'#4a8dbd');
 // Brüdenverdichter (MVR) mit rotierendem Läufer
 mb.Ch(1.6,1.7,-1.6,1.15,3.0,'x','#3d63b8',18);mb.Ch(3.2,1.7,-1.6,.9,1.0,'x','#2a468a',16);mb.B(2.8,0,-1.6,3.4,.4,2.6,'#59606d');
 const imp=new MB();imp.Ch(0,0,0,.92,.16,'x','#e8edf3',16);for(let i=0;i<4;i++){imp.B(0,0,0,.1,1.8,.2,'#c7d0dc');imp.B(0,0,0,.1,.2,1.8,'#c7d0dc');}part(c,imp,3.3,1.7,-.45,rot('x',9,{util:true}));
 mb.B(3.8,.4,-.45,.5,2.2,.12,'#2a468a');
 // Tanks B01/B07 (Kuppeldach, Leiter, Geländer, Füllstand)
 K.tank(mb,2.8,2.6,1.6,3.8,'#a9c7de',{gauge:true,rail:true});K.tank(mb,-3.0,3.0,1.25,3.2,'#a9c7de',{ladder:true});
 const lvl=new MB();lvl.B(0,0,0,.28,1,.1,'#5fd0ff',0,true);c.piles.push(part(c,lvl,3.9,.5,3.75,{k:'pile',i:2,vertical:true}));
 // Dekanterhaus + RO-Container mit Druckrohren
 K.hall(mb,3.4,-3.4,2.6,2.2,3.0,'#8fb0c4',{trim:'#5a7284',ribs:false,winx:[1.0,2.2],doorsZ:[[0,1.5,2.2]]});
 mb.B(-.4,0,4.0,3.6,2.4,1.5,'#2f6fb5');mb.B(-.4,2.4,4.0,3.7,.15,1.6,'#1f4f88');for(let i=0;i<5;i++){mb.Ch(-1.5+i*.55,1.2,4.78,.16,2.0,'x','#e8edf3',8);mb.B(-1.5+i*.55,0.8,4.78,.1,.9,.1,'#59606d');}mb.B(-.4,.9,4.77,3.4,.06,.04,'#8fc4ff');
 if(t>=1){mb.B(-.4,2.55,4.0,3.6,2.2,1.5,'#2f6fb5');mb.B(-.4,4.75,4.0,3.7,.15,1.6,'#1f4f88');}
 // IBC-Behälter, Pumpen, Rohrleitungen
 for(const [x,z,cc] of [[4.0,4.2,'#d9534f'],[3.0,4.3,'#e8edf3']]){mb.B(x,0,z,.9,1.1,.9,cc);mb.B(x,0,z,1.0,.1,1.0,'#8d6a3a');}
 K.pipe(mb,2.8,3.6,2.6,.9,eh*.45,-1.9,.18,'#4a8dbd');K.pipe(mb,-3.0,.9,3.0,-3.0,.9,1.2,.16,'#4a8dbd');K.valve(mb,-3.0,1.1,2.0,'#2f6fb5');K.pipe(mb,3.4,2.2,-3.4,3.4,3.4,-3.4,.14,'#4a8dbd');
 if(t>=1)K.mast(mb,4.6,-4.2,7);if(t>=2)K.solar(mb,3.4,3.2,-3.4,2.2,1.8,3);if(t>=3)K.ladder(mb,-4.1,0,eh,-1.9,'z');
 c.emit.push({x:-2.9,y:eh+.6,z:-1.9,kind:'steam',rate:2.0});c.emit.push({x:-.9,y:eh*.62+.5,z:-1.9,kind:'steam',rate:1.2});
 c.top=eh+3;c.beacon=[-2.9,eh+2.4,-1.9];c.grp.add(mb.mesh());return c;}
/* ======================= 7. Dampfpresse ======================= */
function presse(t){const c=newCtx(),mb=new MB();const ph=8+t;
 mb.B(0,0,0,8.0,.9,5.6,'#8d939d');   // Fundament
 // zwei massive Seitenrahmen + Kopfjoch + Fußjoch
 for(const z of [-2.0,2.0]){mb.B(-3.4,.9,z,1.1,ph-.9,1.0,'#b04a3c');mb.B(3.4,.9,z,1.1,ph-.9,1.0,'#b04a3c');}
 mb.B(0,ph,0,8.2,1.5,5.4,'#c25446');mb.B(0,ph+1.5,0,7.4,.35,4.6,'#8d3a30');mb.B(0,.9,0,8.0,.8,5.0,'#9d4337');
 for(const x of [-2.6,-.9,.9,2.6])for(const z of [-1.1,1.1]){mb.C(x,ph+1.85,z,.42,1.3,'#d4dae3',12);mb.C(x,ph+3.15,z,.52,.35,'#4a5566',12);mb.B(x,ph-.2,z,.1,.4,.1,'#aeb7c4');}
 // beweglicher Pressentisch + Heizplatten
 const pl=new MB();pl.B(0,0,0,6.5,.5,4.2,'#c9ced8');pl.B(0,.5,0,6.1,.14,3.8,'#e6a23a');for(const x of [-2.6,-.9,.9,2.6])pl.C(x,.64,0,.3,ph-4,'#cfd5e0',8);
 part(c,pl,0,2.0,0,{k:'press',base0:2.0,amp:1.7,util:true});
 // Einlauf-/Auslaufband, Platten
 mb.B(0,1.4,2.9,7,.28,1.0,'#3a4150');mb.B(0,1.7,2.9,6.6,.14,.8,'#d9c28a');for(let i=0;i<7;i++)mb.B(-3.0+i*1,1.1,2.9,.15,.3,.9,'#59606d');
 // Latex-Sprühstation über dem Auslaufband (je nach Produkt aktiv) + Tank und Pumpe
 for(const x of [-2.4,2.4]){mb.B(x,0,2.2,.2,3.4,.2,'#6c7a8f');mb.B(x,0,3.6,.2,3.4,.2,'#6c7a8f');}mb.B(0,3.4,2.9,5.2,.2,1.6,'#5a6679');for(let i=0;i<9;i++)mb.C(-2.2+i*.55,2.9,2.9,.05,.5,'#d9dde4',5);mb.B(0,3.0,2.9,5.0,.12,.12,'#ff9ac2',0,true);
 K.tank(mb,4.2,4.3,.62,2.2,'#f4f1ee',{ladder:false});mb.B(4.2,1.0,4.93,.9,.4,.05,'#ff9ac2',0,true);K.pipe(mb,4.2,2.2,4.3,2.2,3.3,3.2,.1,'#ff9ac2');
 K.sensor(mb,-3.6,1.7,2.9,1.6,2.8,'z');
 // Hydraulikaggregat + Druckspeicher
 mb.B(4.8,0,.2,1.8,1.5,2.2,'#e8edf3');mb.B(4.8,1.5,.2,1.9,.1,2.3,'#59606d');for(const dz of [-.6,.6])mb.C(4.4,1.6,.2+dz,.3,1.2,'#3d63b8',10);mb.B(4.8,.8,1.33,1.2,.5,.05,'#7fd0ff',0,true);
 // Dampfverteiler + isolierte Leitungen + Sicherheitsventile
 mb.Ch(-3.0,ph-.6,3.4,.34,6.8,'x',ALU,12);for(const x of [-5.4,-.6,3.6])mb.B(x,ph-1.4,3.4,.2,.8,.2,'#6c7a8f');
 K.pipe(mb,-3.0,ph-.6,3.4,-3.0,ph-.6,2.2,.22,ALU);K.pipe(mb,2.0,ph-.6,3.4,2.0,ph-.6,2.2,.22,ALU);K.pipe(mb,-5.0,ph-.6,3.4,-5.0,.5,3.4,.28,ALU);K.valve(mb,-5.0,2.0,3.4,'#d83a2a');for(const x of [-1.5,1.0])mb.C(x,ph-.2,3.4,.14,.8,'#d83a2a',6);
 K.deck(mb,-5.0,ph*.55,0,1.8,5.0,YEL);K.stairs(mb,-5.4,0,-2.6,0,1,ph*.55,.9);
 if(t>=1)K.mast(mb,5.3,3.7,7);if(t>=2){K.rail(mb,-3.2,-2.9,3.2,-2.9,ph+1.85,.9);K.solar(mb,0,ph+1.9,-1.8,6.6,1.0,5);}
 if(t>=3){K.hazard(mb,0,ph+1.85,2.4,7.4,.1);}
 c.emit.push({x:-4.8,y:ph*.5,z:3.4,kind:'steam',rate:2.0});c.emit.push({x:4.2,y:4,z:3.4,kind:'steam',rate:1.5});c.emit.push({x:0,y:ph-1,z:3.4,kind:'steam',rate:1.1});
 c.top=ph+4;c.beacon=[0,ph+3.4,0];c.grp.add(mb.mesh());return c;}
/* ======================= 8. Diagonalsäge / Profilieren / Verpackung ======================= */

/* Betriebsdetails (Signalsäule, Schaltschrank mit Display, Kabeltrasse, Feuerlöscher, Warnmarkierung) – für die schlichteren Anlagen */
function plantDetails(mb,o){o=o||{};const cx=o.cx??4.2,cz=o.cz??-4.0,rot=o.ry||0;
 mb.B(cx,0,cz,1.3,2.2,.7,'#e8edf3',rot);mb.B(cx,0,cz,1.34,.18,.74,'#59606d',rot);mb.B(cx,2.2,cz,1.4,.1,.8,'#aeb7c4',rot);
 mb.B(cx-.3,1.35,cz+.37,.5,.32,.04,'#7fd0ff',rot,true);for(let i=0;i<4;i++)mb.B(cx+.22,1.5-i*.18,cz+.37,.16,.1,.04,['#5fd07a','#f2c12a','#d83a2a','#5fd07a'][i],rot,true);
 const sx=o.sx??-4.4,sz=o.sz??-4.2;mb.C(sx,0,sz,.07,2.6,'#59606d',8);mb.C(sx,2.6,sz,.16,.28,'#d83a2a',10);mb.C(sx,2.88,sz,.16,.28,'#f2c12a',10);mb.C(sx,3.16,sz,.16,.28,'#5fd07a',10);
 mb.B(sx,.1,sz,.5,.1,.5,'#2a2d36');
 if(o.tray)mb.B(o.tray[0],o.tray[1],o.tray[2],o.tray[3],.12,.4,'#8d939d');
 mb.B(sx+.9,0,sz+.1,.4,.9,.3,'#c93a30');mb.B(sx+.9,.5,sz+.26,.2,.2,.04,'#ffffff');
 if(o.hz)K.hazard(mb,o.hz[0],.06,o.hz[1],o.hz[2],o.hz[3]);}
function saege(t){const c=newCtx(),mb=new MB();
 // Hallenrahmen mit Dach (rückseitig), Rollenbahn vorne
 for(const [x,z] of [[-4.2,-3.2],[4.2,-3.2],[-4.2,1.2],[4.2,1.2]])mb.B(x,0,z,.28,5.8,.28,'#7b6a5c');
 mb.B(0,5.8,-1.0,9.0,.3,5.0,'#d48a58');for(let i=0;i<5;i++)mb.B(-3.4+i*1.7,5.8,-1.0,1.0,.1,4.6,'#a6d7c8',0,true);mb.B(0,6.1,-1.0,9.1,.12,5.1,'#9b6845');
 mb.B(0,.9,-.3,8.6,.34,1.9,'#2f3542');for(let i=0;i<14;i++)mb.Ch(-4.0+i*.62,1.3,-.3,.12,1.9,'z','#aeb7c4',6);for(let i=0;i<9;i++)mb.B(-4.0+i*.98,0,-.3,.2,.9,1.7,'#59606d');
 for(let i=0;i<3;i++)mb.B(-3.2+i*1.3,1.4,-.3,1.0,.3,1.6,'#e1cf9c');
 // Diagonalsäge: Portal auf Schienen, Sägeblatt
 mb.B(-.8,0,-2.1,.3,4.8,.3,'#4a5566');mb.B(.8,0,1.6,.3,.9,.3,'#4a5566');mb.Beam(-.8,4.6,-2.1,.8,1.3,1.6,.34,YEL);mb.Beam(-.8,4.1,-2.1,.8,1.0,1.6,.22,'#59606d');
 mb.B(0,.3,-.3,.2,.12,4.6,'#8d96a6');
 const saw=new MB();saw.Ch(0,0,0,1.0,.1,'z','#eef0f3',24);for(let i=0;i<14;i++){const a=i/14*6.283;saw.B(Math.cos(a)*1.02,Math.sin(a)*1.02,0,.14,.14,.12,'#8d96a6',a);}saw.Ch(0,0,0,.3,.2,'z','#3a4150',10);
 part(c,saw,0,2.6,-.3,{k:'sawrail',util:true});
 mb.B(1.0,3.3,-.3,1.6,1.3,1.0,'#e8edf3');
 // Lasersensor (Längenkontrolle) über der Rollenbahn
 K.sensor(mb,-2.6,0,-.3,2.4,3.2,'z');const sc=new MB();sc.B(0,0,0,.06,.06,1.9,'#ff2a2a',0,true);part(c,sc,-2.6,3.0,-.3,{k:'scan',amp:1.4,util:true});
 K.sensor(mb,3.0,0,-.3,2.4,3.2,'z');
 // Absaugung: Rohre, Zyklon, Späne-Container
 K.pipe(mb,2.7,3.2,-2.4,-3.3,3.2,-2.4,.4,ALU);K.pipe(mb,-3.3,3.2,-2.4,-3.3,6.8,-2.4,.4,ALU);K.cyclone(mb,-3.3,3.6,-3.5,.85,2.6);mb.B(-3.3,0,-3.5,1.6,1.4,1.7,'#d9a85c');mb.B(-3.3,1.4,-3.5,1.7,.1,1.8,'#a97e3d');
 if(t>=1)K.mast(mb,4.6,4.5,7);if(t>=2)K.solar(mb,0,6.2,-1.0,8,4.4,6);
 c.emit.push({x:-3.3,y:6.6,z:-3.5,kind:'steam',rate:.5});
 plantDetails(mb,{cx:4.0,cz:-3.9,sx:-4.6,sz:1.9,tray:[0,5.5,-3.9,8.2],hz:[0,2.6,9.0,.5]});
 c.top=8;c.beacon=[0,7.4,-1];c.grp.add(mb.mesh());return c;}
/* ======================= 9. Fertigwarenlager mit Verladung ======================= */
function lager(t){const c=newCtx(),mb=new MB();const hh=6.8+t*.6;
 const nd=4+Math.min(2,t);const doors=[];for(let i=0;i<nd;i++)doors.push([-3.4+i*(6.8/(nd-1)),1.7,2.9]);
 K.hall(mb,0,-1.0,9.0,6.0,hh,'#dfe3ea',{trim:'#2f6fb5',ribs:true,sky:4,doorsZ:doors,hvac:[[-3,-1],[2,0]],vents:[[-1,1],[3,-1.5],[-3.4,1.5]]});
 mb.B(0,hh-.9,2.04,9.0,.9,.1,'#2f6fb5');mb.B(0,hh-.75,2.12,5.0,.5,.05,'#ffffff');
 // Verladerampe, Torabdichtungen, Vordach
 mb.B(0,0,2.9,9.0,1.1,1.5,'#a2a7b0');for(let i=0;i<nd;i++){const x=-3.4+i*(6.8/(nd-1));mb.B(x-1.1,1.1,2.35,.18,2.5,.5,'#2a2d36');mb.B(x+1.1,1.1,2.35,.18,2.5,.5,'#2a2d36');mb.B(x,1.1,2.35,2.6,.28,.4,'#2a2d36');mb.B(x-.8,.4,3.65,.35,.5,.15,'#2a2d36');mb.B(x+.8,.4,3.65,.35,.5,.15,'#2a2d36');mb.B(x,3.2,2.0,.06,.3,.06,'#2f6fb5');}
 mb.B(0,3.9,3.2,9.4,.2,2.6,'#6f7bd6');for(const x of [-4.6,4.6])mb.B(x,0,4.4,.2,3.9,.2,'#59606d');
 // Logo
 const lb=document.createElement('canvas');lb.width=256;lb.height=64;const g=lb.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,256,64);g.fillStyle='#2a8a42';g.fillRect(0,50,256,14);g.fillStyle='#26304a';g.font='900 34px system-ui';g.textAlign='center';g.fillText('LIGNATHERM',128,42);
 const sgn=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.15),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(lb)}));sgn.position.set(0,hh-.72,2.11);c.grp.add(sgn);
 c.palletSpots=[];for(let r=0;r<3;r++)for(let k=0;k<8;k++)c.palletSpots.push([-3.5+k*1.0,3.9+r*1.4-1.0]);
 if(t>=1)K.mast(mb,-4.6,4.6,8);if(t>=2)K.solar(mb,0,hh+.4,-1.0,8.0,4.8,6);if(t>=3){mb.B(0,hh+.36,-1.0,9.2,.1,6.2,'#ffcf33');}
 c.top=hh+3;c.beacon=[0,hh+2.2,-1.0];c.grp.add(mb.mesh());return c;}
/* ======================= Brennstoff-Annahme (B51) ======================= */
function brennstoff(t){const c=newCtx(),mb=new MB();
 // Schubboden-Bunker (Halle), Abkippgrube mit Rost (Ost), Zerkleinerer, Magnetabscheider, Bandabgang West
 K.hall(mb,-1.4,-.4,6.2,6.0,3.8,'#8c6c4c',{trim:'#5a4636',ribs:true,vents:[[1,1],[-2,-1]],win:[1.8,3.0],doorsZ:[[-1.4,2.6,2.9]]});
 mb.B(3.4,0,-.4,3.0,.9,4.8,'#a2a7b0');mb.B(3.4,.9,-2.5,3.0,.9,.3,'#8d939d');mb.B(3.4,.9,1.7,3.0,.9,.3,'#8d939d');mb.B(4.8,.9,-.4,.3,.9,4.8,'#8d939d');mb.B(3.2,.88,-.4,2.6,.06,4.0,'#2a2d36');for(let i=0;i<9;i++)mb.B(2.2+i*.25,.94,-.4,.05,.1,4.0,'#8d96a6');
 for(let i=0;i<6;i++)mb.B(4.9,.9,-2.4+i*.9,.06,.2,.5,i%2?'#f2c12a':'#2a2d36');
 // Zerkleinerer (Altholz) mit Trichter
 mb.B(.6,0,2.4,2.2,1.8,1.8,'#d9533f');mb.B(.6,1.8,2.4,2.4,.25,2.0,'#7a2f25');mb.Kd(.6,1.8,2.4,1.1,.9,'#59606d',4);mb.B(.6,.9,3.34,1.4,.6,.05,'#7fd0ff',0,true);
 const sh1=new MB();sh1.Ch(0,0,0,.28,1.4,'z','#c6ccd6',8);part(c,sh1,.6,2.9,2.4,rot('z',3,{util:true}));
 // Gurtförderer + Magnetabscheider + Austrag zur Energieanlage
 mb.B(-3.8,.9,-.4,2.0,.3,.9,'#2f3542');mb.B(-1.6,.9,-.4,.4,.3,.9,'#59606d');mb.B(-2.8,1.6,-.4,1.4,.5,.9,'#f2a21a');mb.B(-2.8,1.5,-.4,1.2,.1,.8,'#59606d');
 // Niveau-Anzeige (Füllstand Brennstoff-Silo)
 mb.B(-4.9,1.4,1.2,.5,3.2,.12,'#2f3542');const lvF=new MB();lvF.B(0,0,0,.34,1,.1,'#5fd07a',0,true);part(c,lvF,-4.9,1.55,1.28,{k:'silofuel',hmax:2.9});
 // Altholz/Rinde-Halden (animiert) und Holzstapel
 c.piles.push(part(c,(()=>{const p=new MB();p.K(0,0,0,1.9,1.9,'#7a6246',9);p.K(.7,0,.5,1.2,1.2,'#5c4630',8);p.K(-.7,0,.3,1.0,1.0,'#9a8660',7);return p;})(),-3.4,0,3.5,{k:'pile',i:1}));
 for(let i=0;i<3;i++)for(let k=0;k<4-i;k++)mb.B(-.5+k*.7+i*.35,0+i*.28,4.2,.6,.26,1.3,['#b89868','#a98a58','#c9a878'][(i+k)%3]);
 K.mast(mb,4.6,4.4,7);if(t>=1)K.mast(mb,-4.6,4.4,7);if(t>=2)K.solar(mb,-1.4,3.9,-.4,5.6,5.4,6);
 if(t>=3){mb.B(-1.4,3.5,-.4,6.4,.1,.1,'#ffcf33');}
 c.top=7;c.beacon=[-1,5.6,-.4];c.grp.add(mb.mesh());return c;}
/* ======================= Beleimungsaggregat: Faserbunker + Beleimung ======================= */
function evojet(t){const c=newCtx(),mb=new MB();
 // Faserbunker (Ost) mit Zyklon auf der Blowline vom Trockner
 mb.B(3.0,2.4,-1.4,3.2,3.6,3.0,'#c3ccd8');mb.Kd(3.0,.3,-1.4,1.5,2.1,'#a2adbd',4);for(const [x,z] of [[1.6,-2.7],[4.4,-2.7],[1.6,-.1],[4.4,-.1]])mb.B(x,0,z,.24,2.4,.24,'#6c7a8f');mb.B(3.0,6.0,-1.4,3.3,.2,3.2,'#59606d');K.cyclone(mb,3.0,6.3,-1.4,.95,2.3);K.pipe(mb,4.7,5.2,-1.4,4.7,8.2,-1.4,.36,'#c9d0da');K.pipe(mb,4.7,8.2,-1.4,5.6,8.2,-1.4,.36,'#c9d0da');
 mb.B(3.0,3.6,.14,.5,2.4,.06,'#5fd07a',0,true);K.ladder(mb,1.5,0,6.0,.2,'z');
 // Beleimungsaggregat: Beleimkammer (liegend) mit Düsenring, Sichtfenster, Schutzluft
 mb.Ch(-1.0,3.0,-1.2,1.15,5.0,'x','#e3e8ee',18);for(let i=0;i<6;i++)mb.Ch(-3.0+i*.9,3.0,-1.2,1.2,.12,'x','#8d96a6',18);
 for(let i=0;i<4;i++){mb.C(-2.6+i*1.1,4.1,-1.2,.1,.5,'#59606d',6);mb.B(-2.6+i*1.1,3.0,-.04,.5,.4,.06,'#ffb347',0,true);}
 mb.B(-3.6,0,-1.2,.3,3.0,.5,'#59606d');mb.B(1.6,0,-1.2,.3,3.0,.5,'#59606d');mb.B(-1.0,.9,-1.2,5.0,.35,1.2,'#8d96a6');
 K.pipe(mb,1.6,3.0,-1.2,3.0,3.0,-1.4,.4,'#c9d0da');K.pipe(mb,-3.5,3.0,-1.2,-4.8,3.0,-1.2,.4,'#c9d0da');K.pipe(mb,-4.8,3.0,-1.2,-4.8,.8,-1.2,.4,'#c9d0da');
 // Harz- und Härtertank, Dosierpumpen, Schutzluft-Gebläse (dreht)
 K.tank(mb,-1.4,2.6,.85,3.2,'#f3f4f6',{cone:.4,gauge:true});K.tank(mb,.6,3.4,.55,2.3,'#fff3c4',{ladder:false});K.pipe(mb,-1.4,3.0,2.6,-1.4,3.0,-.2,.12,'#f2c230');K.pipe(mb,.6,2.0,3.4,.6,3.0,-.2,.1,'#f2c230');
 mb.B(1.8,0,2.5,1.6,1.1,1.0,'#3d63b8');mb.B(1.8,1.1,2.5,1.4,.3,.9,'#2a468a');K.valve(mb,1.0,1.2,3.2);
 mb.B(3.2,0,2.4,1.6,1.8,1.2,'#5a6879');mb.Ch(3.2,1.0,3.05,.7,.5,'z','#6e7a90',16);const fan=new MB();for(let i=0;i<6;i++){const a=i/6*6.283;fan.B(Math.cos(a)*.4,Math.sin(a)*.4,0,.45,.12,.05,'#d9dde4',a);}part(c,fan,3.2,1.0,3.35,rot('z',9,{util:true}));
 mb.B(-3.0,0,3.2,1.7,2.0,.9,'#e8edf3');mb.B(-3.0,1.0,3.66,1.3,.6,.05,'#7fd0ff',0,true);
 K.deck(mb,-1.0,4.6,-1.2,6.0,2.6,YEL);K.stairs(mb,-4.6,0,.2,0,-1,4.6,.9);
 if(t>=1)K.mast(mb,5.0,4.2,8);if(t>=2){K.solar(mb,-1.0,5.9,-1.2,5.6,2.2,5);}
 c.emit.push({x:3.0,y:8.9,z:-1.4,kind:'steam',rate:.9});
 c.top=10;c.beacon=[0,8,-1.2];c.grp.add(mb.mesh());return c;}
/* ======================= Profilierung ======================= */
function profil(t){const c=newCtx(),mb=new MB();
 // Profilierlinie (gekapselt): Einlaufbahn, Fräsaggregat, Auslaufbahn; Kamera-Portal; Absaugung
 mb.B(0,.9,1.2,9.0,.3,1.8,'#2f3542');for(let i=0;i<13;i++)mb.Ch(-4.2+i*.7,1.3,1.2,.12,1.8,'z','#aeb7c4',6);for(let i=0;i<10;i++)mb.B(-4.2+i*.95,0,1.2,.2,.9,1.6,'#59606d');
 for(let i=0;i<3;i++)mb.B(-3.4+i*1.2,1.4,1.2,1.0,.26,1.5,'#e0cd9a');
 mb.B(0,0,-1.8,5.6,3.2,2.6,'#eef0f3');mb.B(0,3.2,-1.8,5.8,.3,2.8,'#2f6fb5');mb.B(0,.9,-.48,4.4,1.5,.06,'#4a86a8');mb.B(-2.9,0,-.5,.2,3.0,.2,'#59606d');mb.B(2.9,0,-.5,.2,3.0,.2,'#59606d');
 for(let i=0;i<3;i++){const cu=new MB().Ch(0,0,0,.34,1.4,'z','#c6ccd6',10);cu.Ch(0,0,0,.4,.2,'z','#d83a2a',10);for(let k=0;k<6;k++){const a=k/6*6.283;cu.B(Math.cos(a)*.42,Math.sin(a)*.42,0,.12,.12,.3,'#8d96a6',a);}part(c,cu,-1.6+i*1.6,1.7,-.52,rot('z',9,{util:true}));}
 K.sensor(mb,3.4,0,1.2,2.4,3.0,'z');const sc=new MB();sc.B(0,0,0,.06,.06,1.7,'#2aff6a',0,true);part(c,sc,3.4,2.8,1.2,{k:'scan',amp:1.2,util:true});mb.B(3.4,3.1,1.7,.5,.4,.3,'#3a4150');
 K.pipe(mb,0,3.8,-1.8,-3.6,3.8,-1.8,.4,ALU);K.pipe(mb,-3.6,3.8,-1.8,-3.6,7.0,-1.8,.4,ALU);K.cyclone(mb,-3.6,3.8,-3.6,.9,2.6);mb.B(-3.6,0,-3.6,1.6,1.3,1.7,'#d9a85c');
 mb.B(4.2,0,-1.6,1.4,2.0,.9,'#e8edf3');mb.B(4.2,1.0,-1.14,1.0,.5,.05,'#7fd0ff',0,true);
 if(t>=1)K.mast(mb,4.8,4.3,7);if(t>=2)K.solar(mb,0,3.55,-1.8,5.4,2.4,5);
 c.emit.push({x:-3.6,y:7.1,z:-1.8,kind:'steam',rate:.5});
 plantDetails(mb,{cx:4.2,cz:-4.0,sx:-4.6,sz:3.2,hz:[0,3.0,9.0,.5]});
 c.top=8;c.beacon=[0,6,-1.8];c.grp.add(mb.mesh());return c;}
/* ======================= Verpackung & Palettierung ======================= */
function verpack(t){const c=newCtx(),mb=new MB();
 // Zuführband, Palettierroboter in Schutzzaun, Palettenmagazin, Kantenschutz, Umreifung, Palettenfolierer
 mb.B(-3.4,.9,2.2,3.0,.3,1.6,'#2f3542');for(let i=0;i<4;i++)mb.B(-4.6+i*.9,0,2.2,.2,.9,1.5,'#59606d');for(let i=0;i<3;i++)mb.B(-4.2+i*.9,1.2,2.2,.7,.3,1.3,'#e0cd9a');
 // Roboter
 mb.C(-.6,0,-.3,.7,.9,'#59606d',12);mb.B(-.6,.9,-.3,1.4,.15,1.4,'#8d96a6');
 const base=new THREE.Group();const rb=new MB();rb.C(0,0,0,.45,1.6,'#e8641a',12);rb.B(0,1.6,0,.7,.5,.7,'#e8641a');
 const arm1=new MB();arm1.B(0,0,0,.36,2.2,.36,'#f07a2a');arm1.B(0,2.1,0,.5,.5,.5,'#c9ced8');
 const arm2=new MB();arm2.B(0,0,0,.28,.28,2.4,'#f07a2a');arm2.B(0,-.5,2.3,1.4,.12,1.0,'#59606d');for(const dx of [-.5,.5])for(const dz of [-.3,.3])arm2.B(dx,-.6,2.3+dz,.14,.3,.14,'#2a2d36');arm2.B(0,-.8,2.3,1.2,.28,.9,'#e0cd9a');
 const m1=rb.mesh();base.add(m1);const a1=arm1.mesh();a1.position.set(0,2.0,0);base.add(a1);const a2=arm2.mesh();a2.position.set(0,2.5,0);a2.rotation.x=.2;base.add(a2);
 base.position.set(-.6,.9+.15,-.3);c.grp.add(base);c.anim.push({k:'robarm',obj:base,a2,base:base.position.clone(),util:true});
 // Schutzzaun (gelb) mit Lichtschranke
 K.rail(mb,-3.2,-2.4,2.2,-2.4,0,2.0,'#f2c12a');K.rail(mb,2.2,-2.4,2.2,1.2,0,2.0,'#f2c12a');for(const z of [-2.4,1.2])mb.B(2.2,0,z,.14,2.4,.14,'#d83a2a');mb.B(2.2,2.4,-.6,.3,.3,.3,'#2aff6a',0,true);
 // Paletten (Magazin) + palettierte Ware
 for(let k=0;k<6;k++)mb.B(1.3,.14*k,-1.2,1.1,.12,1.1,'#a98a56');for(let k=0;k<3;k++)mb.B(1.3,.1+k*.35,.3,1.05,.33,1.05,'#eadfc0');
 // Kantenschutz + Umreifung (Bogen mit Bandrolle)
 mb.B(3.6,0,1.0,.22,3.0,.22,'#6c7a8f');mb.B(3.6,3.0,1.0,.22,.22,.22,'#6c7a8f');mb.B(2.6,2.9,1.0,2.2,.3,.3,'#3d63b8');mb.C(3.6,3.0,2.0,.4,.2,'#d83a2a',10);mb.B(3.4,1.7,1.7,.5,.5,.5,'#e8edf3');
 // Palettenfolierer (Drehteller + Folienmast)
 mb.C(1.2,0,3.4,1.0,.18,'#59606d',20);const tt=new MB();tt.C(0,0,0,.95,.12,'#e8edf3',20);for(let k=0;k<3;k++)tt.B(0,.12,0,2,.04,.1,'#8d96a6',k*1.05);for(let k=0;k<4;k++)tt.B(0,.12+k*.4,0,.9,.38,.9,'#eadfc0');part(c,tt,1.2,.18,3.4,rot('y',1.2,{util:true}));
 mb.B(3.0,0,3.4,.3,3.4,.3,'#6c7a8f');const car=new MB();car.B(0,0,0,.45,.6,.4,'#f2f5f9');car.B(0,.3,-.4,.1,.1,.8,'#c9d8e8');part(c,car,2.7,.8,3.4,{k:'lift',amp:1.8,util:true});
 mb.B(-1.4,0,3.4,1.4,.28,1.0,'#59606d');mb.B(-3.0,.9,3.4,.2,.2,.2,'#59606d');
 if(t>=1)K.mast(mb,4.8,4.3,7);if(t>=2)K.solar(mb,-1.0,3.2,-.6,6.0,3.4,5);
 c.top=7;c.beacon=[0,5.0,0];plantDetails(mb,{cx:4.2,cz:-4.0,sx:-4.6,sz:-3.6,hz:[0,3.4,9.0,.5]});
 c.grp.add(mb.mesh());return c;}
/* ======================= Bauplatz ======================= */
function plot(next){const c=newCtx(),mb=new MB();
 mb.B(0,0,0,9.0,.1,9.0,next?'#cfc9a0':'#aab0a2');
 // Bauzaun mit Warnstreifen
 const fz=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/1.2);for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;mb.B(x,.1,z,.1,1.8,.1,'#59606d');}mb.Beam(x0,1.7,z0,x1,1.7,z1,.06,'#8d96a6');mb.Beam(x0,.7,z0,x1,.7,z1,.06,'#8d96a6');
  for(let i=0;i<n;i+=2){const x=x0+(x1-x0)*(i+.5)/n,z=z0+(z1-z0)*(i+.5)/n;mb.B(x,.5,z,Math.abs(x1-x0)>1?1.0:.06,.9,Math.abs(x1-x0)>1?.06:1.0,i%4?'#f2c12a':'#e8e8e8');}};
 fz(-4.3,4.3,4.3,4.3);fz(4.3,4.3,4.3,-4.3);
 // Baumaterial, Container, Bagger, Kran
 W3.kit.cabin(mb,-2.6,-2.6,2.7,2.4,2.6,{col:next?'#3d6fc4':'#7a8696',trim:'#2a3140',roof:'flat',door:{face:'z+',at:-.6},win:[{face:'z+',at:.55,w:.9,h:.8},{face:'x+',at:0,w:.9,h:.8}]});
 for(let i=0;i<4;i++)mb.Ch(2.4,.4+(i%2)*.6,-2.9+i*.34,.3,3.2,'x','#9aa7b8',8);
 for(let i=0;i<3;i++)for(let k=0;k<3;k++)mb.B(1.6+k*.8,.1+i*.3,2.2,.75,.28,.75,'#c9a46a');
 mb.B(-1.0,.1,2.4,1.9,.55,1.0,'#f2c12a');mb.B(-1.0,.65,2.3,.8,.5,.7,'#f2c12a');mb.Beam(-1.5,.9,2.3,-2.4,2.0,2.5,.14,'#e0a800');
 if(next){mb.B(-3.4,.1,2.9,.55,9,.55,'#f2c12a');for(let y=1;y<9;y+=1.2){mb.Beam(-3.4,y,2.9,-3.7,y+1.2,2.9,.09,'#d89c00');mb.Beam(-3.4,y,2.9,-3.1,y+1.2,2.9,.09,'#d89c00');}
  const jib=new MB();jib.B(3.2,0,0,7.4,.4,.4,'#f2c12a');jib.B(-1.8,0,0,2.4,.9,.9,'#59606d');jib.P_(5.2,0,0,5.2,-2.6,0,.04,'#222',4);jib.B(5.2,-3.2,0,.5,.6,.5,'#e24b4b');part(c,jib,-3.4,9.3,2.9,rot('y',.35,{always:true}));}
 c.top=next?10:3;c.beacon=[0,4,0];c.grp.add(mb.mesh());return c;}
/* Zusatzausbau je Ausbaustufe (t = 0…6): sichtbare Ergänzungen an jeder Anlage */
function grow(c,t,w){if(t<3)return c;const mb=new MB(),K=W3.kit;
 // Warnstreifen-Sockel, ab t>=4 Zaunpfosten-Kante, t>=5 Kabelbrücke, t>=6 Beleuchtungsmast-Paar
 if(t>=3)K.hazard(mb,0,.05,4.7,9.2,.1);
 if(t>=4){K.mast(mb,-4.6,-4.6,8);K.mast(mb,4.6,-4.6,8);}
 if(t>=5){mb.B(0,6.2,-4.7,9.2,.12,.5,'#6c7a8f');for(let i=0;i<9;i++)mb.B(-4.1+i*1.0,6.0,-4.7,.1,.2,.3,'#ffcf33',0,true);}
 if(t>=6){mb.B(-4.9,0,0,.3,.3,9.6,'#ffcf33');mb.B(4.9,0,0,.3,.3,9.6,'#ffcf33');}
 c.grp.add(mb.mesh());return c;}
const ANX={refiner:'#c8553d',trockner:'#d9a02a',evojet:'#2f6fb5',form:'#3a8aa0',presse:'#8a5fb0',wasser:'#3fa0a8',saege:'#d96a2a',filter:'#4a7d5a',profil:'#5a7d4a',verpack:'#2f6fb5',lager:'#8d939d',brennstoff:'#7a6a4a'};
/* Ausbaustufen-Anbauten: liegen INNERHALB der Hüllraum-Grenze (±5,2 m), werden nicht skaliert und nie ueber den Bauplatz hinaus gebaut */
function annex(c,t,k){if(t<1||!ANX[k])return;const mb=new MB(),ac=ANX[k],KK=W3.kit;
 if(t>=1){for(let z=-4.4;z<=4.4;z+=2.2)mb.B(-5.0,0,z,.16,2.4,.16,'#59606d');mb.Beam(-5.0,2.3,-4.4,-5.0,2.3,4.4,.12,'#8d939d');mb.Beam(-5.0,1.7,-4.4,-5.0,1.7,4.4,.16,ac);mb.Beam(-5.0,1.2,-4.4,-5.0,1.2,4.4,.12,'#c9ced8');}
 if(t>=2)KK.cabin(mb,4.0,-4.0,2.6,2.2,2.6,{col:'#dfe3e8',trim:ac,roof:'flat',door:{face:'z+',at:.4},win:[{face:'x+',at:0}],ac:true});
 if(t>=3){mb.C(-4.2,0,4.3,.95,3.4,'#eef1f5',14);mb.K(-4.2,3.4,4.3,1.0,.5,'#aeb7c4',14);mb.B(-3.2,0,4.3,.1,3.3,.35,'#59606d');mb.B(-4.2,1.0,4.3,1.9,.1,.1,ac);}
 if(t>=4){mb.C(4.6,0,4.5,.36,7.5,'#d9dde3',10);for(const y of [3.2,5.4])mb.C(4.6,y,4.5,.37,.7,'#d83a2a',10);mb.B(4.6,7.5,4.5,.8,.14,.8,'#59606d');}
 if(t>=5){KK.cabin(mb,.4,-4.4,2.4,1.8,2.4,{col:'#e7eaee',trim:'#2f6fb5',roof:'gable',door:{face:'z+',at:-.4},win:[{face:'x+',at:0}]});}
 c.grp.add(mb.mesh());}
const wrap=(f,k)=>(t,L)=>{const c=f(t,L);const base=new THREE.Group();while(c.grp.children.length)base.add(c.grp.children[0]);c.grp.add(base);c.base=base;annex(c,t,k);return grow(c,t);};
function filter(t){const c=newCtx(),mb=new MB(),K=W3.kit,AL='#aeb7c4';
 // drei Gewebefilter-Kammern mit Staubtrichtern, Schneckenförderer, Reststoff-Silo, Saugzug-Ventilator, Schornstein
 for(let i=0;i<3;i++){const x=-3.4+i*3.4;mb.B(x,2.6,-1.2,2.8,3.6,3.4,'#cfd5de');mb.B(x,6.2,-1.2,2.9,.22,3.5,'#8d96a6');for(let k=0;k<4;k++)mb.B(x-1.0+k*.67,2.6,.52,.5,3.2,.06,'#aab3c0');
  mb.B(x,1.6,-1.2,2.6,1.0,3.2,'#b9c1cd');mb.B(x,.9,-1.2,1.5,.7,1.9,'#a0a9b6');mb.B(x,.3,-1.2,.7,.6,.8,'#8a93a3');mb.B(x,6.42,-1.2,1.6,.4,1.6,'#d8dde5');}
 mb.B(0,.1,-1.2,10.4,.12,.5,'#59606d');mb.B(0,.2,-1.2,10.2,.28,.4,'#e1b94a');                        // Austragsschnecke
 K.pipe(mb,-5.4,6.7,2.2,5.4,6.7,2.2,.5,AL);for(let i=0;i<3;i++)K.pipe(mb,-3.4+i*3.4,6.7,2.2,-3.4+i*3.4,6.4,.5,.35,AL);       // Rohgassammler
 K.pipe(mb,5.4,6.7,2.2,5.4,3.2,2.2,.5,AL);mb.C(5.4,.2,2.2,1.0,3.0,'#7d8794',14);mb.B(5.4,3.3,2.2,2.3,1.9,2.3,'#2f3542');   // Ventilator (Gehäuse)
 const fan=new MB();for(let i=0;i<6;i++){const a=i/6*6.283;fan.B(Math.cos(a)*.7,Math.sin(a)*.7,0,1.3,.18,.1,'#c9ced8',a);}fan.Ch(0,0,0,.25,.4,'z','#59606d',10);part(c,fan,5.4,1.3,3.4,rot('z',3.2,{util:true}));
 mb.C(5.4,0,-3.0,.55,9.0,'#d9dde3',12);for(const y of[2.4,4.8,7.2])mb.C(5.4,y,-3.0,.57,.6,'#d83a2a',12);K.pipe(mb,5.4,3.0,2.2,5.4,3.0,-3.0,.5,AL);
 K.silo(mb,-5.6,-3.4,1.3,5.0,'#e3e7ec');K.pipe(mb,-3.4,.4,-1.2,-5.6,.4,-3.4,.28,AL);mb.B(-3.1,0,-3.6,2.2,1.2,2.2,'#d9a85c');
 K.deck(mb,0,6.5,.9,10.0,1.6,'#6c7a8f',true);K.mast(mb,6.0,5.0,7);
 K.cabin(mb,-4.4,2.6,2.6,2.2,2.6,{col:'#dfe3e8',trim:'#4a7d5a',roof:'flat',door:{face:'z+',at:.4},win:[{face:'x+',at:0}],ac:true});
 c.emit.push({x:5.4,y:9.1,z:-3.0,kind:'steam',rate:.25});c.top=9.2;c.beacon=[5.4,9.4,-3.0];c.grp.add(mb.mesh());return c;}
const MD={annahme,brennstoff,energie,refiner,trockner,evojet,form,presse,wasser,saege,profil,verpack,lager,filter};W3.MODELS={plot};for(const k in MD)W3.MODELS[k]=wrap(MD[k],k);
})();
