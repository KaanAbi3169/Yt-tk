/* ===== Werksgelände-System: Weltmaßstab, Footprints/Hüllraum, Randabstände ===== */
(function(){
/* Weltmaßstab: 1 Einheit = 1 m.  Referenzwerte (siehe docs/MASSSTAB.md) */
W3.SCALE={person:1.8,door:2.1,fenceH:2.4,kerb:.15,lane:3.4,pad:9.6,cell:13,lamp:6,truckW:2.5,truckH:4.0,fenceX:39.5,fenceZ:32.5};
/* Footprint-Daten je Bauplatz-Zelle: technischer Bauplatz (pad), visueller Hüllraum, Abstände */
const FP={padHalf:4.8,fenceClear:1.2,laneClear:.55,roadClear:3.0,workerClear:.5,minScale:.72};
W3.FP=FP;
/* erlaubter Hüllraum (Meter relativ zur Zellmitte), abhängig von Zaunnähe */
function limits(p){const fx=W3.SCALE.fenceX,fz=W3.SCALE.fenceZ;
 const dxMax=fx-p[0],dxMin=fx+p[0],dzMax=fz-p[1],dzMin=fz+p[1];
 return {xmax:Math.min(6.5-FP.laneClear,dxMax-FP.fenceClear),xmin:-Math.min(6.5-FP.laneClear,dxMin-FP.fenceClear),zmax:Math.min(6.5-FP.laneClear,dzMax-FP.fenceClear),zmin:-Math.min(6.5-FP.laneClear,dzMin-FP.fenceClear)};}
W3.limits=limits;
const _v=new THREE.Vector3();
/* Perzentil-Hüllraum der Weltvertices (ignoriert einzelne Ausreißer) */
function vbounds(root,lo,hi){const X=[],Z=[];root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||o.userData.noFit)return;const pa=o.geometry.attributes.position,m=o.matrixWorld;const st=Math.max(1,Math.floor(pa.count/6000));for(let i=0;i<pa.count;i+=st){_v.set(pa.getX(i),pa.getY(i),pa.getZ(i)).applyMatrix4(m);X.push(_v.x);Z.push(_v.z);}});
 if(!X.length)return null;X.sort((a,b)=>a-b);Z.sort((a,b)=>a-b);const n=X.length,a=Math.floor(n*lo),b=Math.min(n-1,Math.ceil(n*hi)-1);return {x0:X[a],x1:X[b],z0:Z[a],z1:Z[b]};}
W3.vbounds=vbounds;
/* Modell in den Hüllraum einpassen: verschieben, nötigenfalls minimal skalieren */
W3.fitUnit=function(ctx,u,i){
 if(!ctx||!ctx.base)return null;const g=ctx.grp,b=ctx.base,p=W3.posOf(i);const th=g.rotation.y;
 const keepPos=g.position.clone();g.position.set(0,0,0);b.position.set(0,0,0);b.scale.set(1,1,1);g.updateMatrixWorld(true);
 const bb=vbounds(b,.004,.996);g.position.copy(keepPos);if(!bb){g.updateMatrixWorld(true);return null;}
 const L=limits(p);const w=bb.x1-bb.x0,d=bb.z1-bb.z0;
 let s=Math.min(1,(L.xmax-L.xmin)/w,(L.zmax-L.zmin)/d);s=Math.max(FP.minScale,s);
 let x0=bb.x0*s,x1=bb.x1*s,z0=bb.z0*s,z1=bb.z1*s;
 const sh=(lo,hi,mn,mx)=>lo<mn&&hi>mx?(mn+mx)/2-(lo+hi)/2:lo<mn?mn-lo:hi>mx?mx-hi:0;
 const dx=sh(x0,x1,L.xmin,L.xmax),dz=sh(z0,z1,L.zmin,L.zmax);
 const c=Math.cos(th),sn=Math.sin(th);const lx=dx*c-dz*sn,lz=dx*sn+dz*c; // Welt -> lokal (R(-th))
 b.scale.set(s,s,s);b.position.set(lx,0,lz);g.updateMatrixWorld(true);
 const fit={s,dx,dz,x0:x0+dx,x1:x1+dx,z0:z0+dz,z1:z1+dz,L,over:(x0+dx<L.xmin-.01||x1+dx>L.xmax+.01||z0+dz<L.zmin-.01||z1+dz>L.zmax+.01)};
 // Emitter/Leuchtfeuer: Modell-lokal -> Welt-Offset (inkl. Drehung, Skalierung, Verschiebung)
 if(!ctx.emit0)ctx.emit0=ctx.emit.map(e=>({x:e.x,y:e.y,z:e.z}));if(!ctx.beacon0)ctx.beacon0=ctx.beacon.slice();
 const tf=(x,z)=>{const X=x*s+lx,Z=z*s+lz;return [X*Math.cos(th)+Z*Math.sin(th),-X*Math.sin(th)+Z*Math.cos(th)];};
 ctx.emit.forEach((e,k)=>{const o=ctx.emit0[k],q=tf(o.x,o.z);e.x=q[0];e.z=q[1];e.y=o.y*s;});
 {const q=tf(ctx.beacon0[0],ctx.beacon0[2]);ctx.beacon=[q[0],ctx.beacon0[1]*s,q[1]];}
 fit.slot=u.slot;ctx.fit=fit;(W3.fits=W3.fits||{})[i]=fit;return fit;};
})();
