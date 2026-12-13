import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {T};
export const V=(...a)=>new T.Vector3(...a),pi=Math.PI,TAU=pi*2,lerp=(a,b,t)=>a+(b-a)*t,clip=(x,a=0,b=1)=>Math.min(Math.max(a,x),b),ease=(a,b,x)=>{const t=clip((x-a)/(b-a));return t*t*(3-2*t)};
export function seeded(s){return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}}
export function group(par,x=0,y=0,z=0){const g=new T.Group();par.add(g);g.position.set(x,y,z);return g}
const mats=new Map(),geos=new Map();
export function mat(color,roughness=.56,extra=null){
 if(color?.isMaterial)return color;
 const k=color+'-'+roughness;
 if(!extra&&mats.has(k))return mats.get(k);
 const m=new T.MeshStandardMaterial({color,roughness,metalness:.015,...extra});
 if(!extra)mats.set(k,m);return m
}
function geo(key,f){if(!geos.has(key))geos.set(key,f());return geos.get(key)}
export function mesh(par,geometry,color,x=0,y=0,z=0,cast=true){
 const o=new T.Mesh(geometry,mat(color));o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;par.add(o);return o
}
export function ball(p,col,x,y,z,w,h=w,d=w,n=32){
 const o=mesh(p,geo('b'+n,()=>new T.SphereGeometry(1,n,Math.round(n*.65))),col,x,y,z);
 o.scale.set(w,h,d);return o
}
export function cube(p,col,x,y,z,w,h,d,r,seg=4){
 return mesh(p,geo([w,h,d,r,seg].join('_'),()=>new RoundedBoxGeometry(w,h,d,seg,r)),col,x,y,z)
}
export function disc(p,col,x,y,z,r,h,bev,steps=40){
 const g=geo(['d',r,h,bev,steps].join('/'),()=>{
    const points=[new T.Vector2(0,-h/2)];
    for(let i=0;i<=4;i++){const a=i*pi/8;points.push(new T.Vector2(r-bev+Math.sin(a)*bev,-h/2+bev*(1-Math.cos(a))))}
    for(let i=0;i<=4;i++){const a=i*pi/8;points.push(new T.Vector2(r-bev+Math.cos(a)*bev,h/2-bev*(1-Math.sin(a))))}
    points.push(new T.Vector2(0,h/2));return new T.LatheGeometry(points,steps)
 });
 return mesh(p,g,col,x,y,z)
}
export function ring(p,col,x,y,z,r,t){
 return mesh(p,geo('r'+r+'/'+t,()=>new T.TorusGeometry(r,t,10,64)),col,x,y,z)
}
export function tube(p,col,pts,rs,n=20,nr=10){
 const spline=new T.CatmullRomCurve3(pts.map(q=>V(...q))),frames=spline.computeFrenetFrames(n,false);
 const pos=[],indices=[];
 for(let i=0;i<=n;i++){
  const t=i/n,f=t*(rs.length-1),k=Math.min(rs.length-2,Math.floor(f)),r=lerp(rs[k],rs[k+1],f-k),pt=spline.getPointAt(t);
  for(let j=0;j<nr;j++){
    const a=TAU*j/nr;
    pos.push(...pt.clone().addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r).toArray());
    if(i<n){const m=i*nr+j,u=i*nr+(j+1)%nr;indices.push(m,u,m+nr,m+nr,u,u+nr)}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();
 return mesh(p,g,col)
}
const unitY=V(0,1,0);
export function link(o,a,b){
 const axis=b.clone().sub(a);o.position.lerpVectors(a,b,.5);o.scale.y=axis.length();o.quaternion.setFromUnitVectors(unitY,axis.normalize());
}
export function rod(p,col,r){
 return mesh(p,geo('arm'+r,()=>new T.CylinderGeometry(r,r,1,18)),col)
}
let tex;
export function contact(p,x,y,z,w,d,opacity=.56){
 if(!tex){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');const rad=g.createRadialGradient(64,64,3,64,64,64);rad.addColorStop(0,'#ffffff');rad.addColorStop(.38,'#ffffffbe');rad.addColorStop(.72,'#ffffff38');rad.addColorStop(1,'#ffffff00');
  g.fillStyle=rad;g.fillRect(0,0,128,128);tex=new T.CanvasTexture(c)
 }
 const o=new T.Mesh(geo('ao',()=>new T.PlaneGeometry(2,2)),new T.MeshBasicMaterial({map:tex,color:0x191329,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 o.position.set(x,y,z);o.rotation.x=-pi/2;o.scale.set(w,d,1);p.add(o);return o
}
export function lozenge(p,col,x,y,z,w,h,d,rot=0){
 const o=ball(p,col,x,y,z,w,h,d,20);o.rotation.z=rot;return o
}

