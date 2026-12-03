/* ===== Organischer Mesh-Builder (glatte Normalen): Ellipsoide, Halbkugeln, konische Zylinder, Kapseln, Boxen =====
   Für Figuren und runde Details. Ausgabe wie MB: Positionen/Normalen/Vertexfarben, Y-Verlauf als einfache Verschattung. */
(function(){
const M=new THREE.Matrix4(),N3=new THREE.Matrix3(),V=new THREE.Vector3(),Nn=new THREE.Vector3(),Q=new THREE.Quaternion(),E=new THREE.Euler(),S=new THREE.Vector3(),P=new THREE.Vector3();
const cache={};
function geo(kind,a,b){const k=kind+a+'_'+b;if(cache[k])return cache[k];let g;
 if(kind==='sph')g=new THREE.SphereGeometry(1,a,b);else if(kind==='hemi')g=new THREE.SphereGeometry(1,a,b,0,Math.PI*2,0,Math.PI/2);
 else if(kind==='cyl')g=new THREE.CylinderGeometry(1,1,1,a,1,false);else g=new THREE.BoxGeometry(1,1,1);
 if(kind==='cyl')g.translate(0,.5,0);return cache[k]=g;}
class OB{
 constructor(){this.p=[];this.n=[];this.c=[];this.i=[];}
 _add(g,m,color,shade){const pa=g.attributes.position,na=g.attributes.normal,base=this.p.length/3;N3.getNormalMatrix(m);const col=new THREE.Color(color);
  for(let k=0;k<pa.count;k++){V.fromBufferAttribute(pa,k).applyMatrix4(m);Nn.fromBufferAttribute(na,k).applyMatrix3(N3).normalize();
   const sh=(shade===undefined?1:shade)*(.82+.18*Math.min(1,Math.max(0,V.y/1.8)))*(1+.05*Nn.y);
   this.p.push(V.x,V.y,V.z);this.n.push(Nn.x,Nn.y,Nn.z);this.c.push(col.r*sh,col.g*sh,col.b*sh);}
  const ix=g.index;if(ix)for(let k=0;k<ix.count;k++)this.i.push(base+ix.getX(k));else for(let k=0;k<pa.count;k++)this.i.push(base+k);return this;}
 /* Ellipsoid: Mitte (x,y,z), Halbachsen rx,ry,rz; optional Drehung (rx° um X, rz° um Z) */
 ell(x,y,z,rx,ry,rz,c,o){o=o||{};E.set(o.ax||0,o.ay||0,o.az||0);Q.setFromEuler(E);P.set(x,y,z);S.set(rx,ry,rz);M.compose(P,Q,S);return this._add(geo('sph',o.s||10,o.t||7),M,c,o.shade);}
 /* Halbkugel (obere Hälfte) */
 hemi(x,y,z,rx,ry,rz,c,o){o=o||{};E.set(o.ax||0,o.ay||0,o.az||0);Q.setFromEuler(E);P.set(x,y,z);S.set(rx,ry,rz);M.compose(P,Q,S);return this._add(geo('hemi',o.s||12,o.t||5),M,c,o.shade);}
 /* konischer Zylinder: Boden y, Höhe h, Radius unten r0 / oben r1 (elliptisch über ex,ez) */
 tcyl(x,y,z,r0,r1,h,c,o){o=o||{};const ex=o.ex||1,ez=o.ez||1,seg=o.s||9;const g=new THREE.CylinderGeometry(r1,r0,h,seg,1,false);g.translate(0,h/2,0);
  E.set(o.ax||0,o.ay||0,o.az||0);Q.setFromEuler(E);P.set(x,y,z);S.set(ex,1,ez);M.compose(P,Q,S);this._add(g,M,c,o.shade);g.dispose();return this;}
 box(x,y,z,w,h,d,c,o){o=o||{};E.set(o.ax||0,o.ay||0,o.az||0);Q.setFromEuler(E);P.set(x,y+h/2,z);S.set(w,h,d);M.compose(P,Q,S);return this._add(geo('box',0,0),M,c,o.shade);}
 geometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeBoundingSphere();return g;}
}
W3.OB=OB;
})();
