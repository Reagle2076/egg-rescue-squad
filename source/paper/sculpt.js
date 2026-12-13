import {T,V,group,ball,tube,mesh,pi,lerp,clip,TAU,seeded} from './kit.js';
import {paper} from './paper.js';

// 纸层共用一张带纤维的纸。相对静止的裁片合批，活动关节保持独立。
const stock=paper('#ffffff',1.25,.04);
stock.vertexColors=true;stock.side=T.DoubleSide;
const {cos,sin,pow,sqrt}=Math;
const cocoa=0x503b38,umber=0x433334,black=0x20161c,edge=0x301f24,scale=0x684d41,
      bronze=0xb27645,amber=0xe6a45e,bone=0xf8d394,rust=0x844635;
const inks=new Map();
function ink(hex){
 if(!inks.has(hex))inks.set(hex,new T.MeshBasicMaterial({color:hex}));
 return inks.get(hex)
}
const oval=(p,c,x,y,z,w,h,d,n=13)=>ball(p,ink(c),x,y,z,w,h,d,n);
const curve=(p,c,pts,r,n=10,k=8)=>tube(p,ink(c),pts,r,n,k);
function batch(p){
 p.updateWorldMatrix(true,true);
 const inv=p.matrixWorld.clone().invert(),xyz=[],nrm=[],rgb=[],idx=[];
 p.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,mat=inv.clone().multiply(o.matrixWorld);
  const a=g.attributes.position,b=g.attributes.normal;
  const start=xyz.length/3,normalMat=new T.Matrix3().getNormalMatrix(mat);
  const v=V(),{r,g:gr,b:bl}=o.material.color;
  for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i).applyMatrix4(mat);xyz.push(v.x,v.y,v.z);
    v.fromBufferAttribute(b,i).applyNormalMatrix(normalMat);nrm.push(v.x,v.y,v.z);
    rgb.push(r,gr,bl)
  }
  for(let i=0;i<(g.index?.count||a.count);i++)idx.push(start+(g.index?g.index.getX(i):i))
 });
 p.clear();const g=new T.BufferGeometry();
 for(const [k,v] of [['position',xyz],['normal',nrm],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(v,3));
 g.setIndex(idx);mesh(p,g,stock);return p
}
// 椭球的上半部铺叠甲片，缩小末端使鳞片顺着背脊收拢。
function shingles(p,x,y,z,w,h,d,rows,cols,span=1.35){
 const rand=seeded(10923);
 const plate=[0x695048,0x503f3c,0x775c51,0x5c4a4b,0x72594d];
 for(let i=0;i<rows;i++){
   const lat=lerp(-1.03,1.04,(i+.5)/rows);
   for(let j=0;j<cols-(i%2);j++){
     const a=((j+.5+i%2*.5)/cols-.5)*2*span;
     const m=cos(lat),o=group(p,x+w*sin(a)*m,y+h*cos(a)*m,z+d*sin(lat));
     o.rotation.order='ZXY';o.rotation.z=-a;o.rotation.x=lat+.19;
     const u=w*m*span/cols*1.22,v=d*1.7/rows;
     oval(o,edge,0,.4,-1,u,1.95,v,10);
     oval(o,plate[Math.floor(rand()*5)],0,1.9,-.35,u*.98,1.6,v,10)
   }
 }
}
export function hull(parent){
 const p=group(parent);
 oval(p,umber,0,-1,-5,44,35,59,24);
 oval(p,cocoa,0,-6,9,38,31,45,20);
 shingles(p,0,0,-5,44,35,59,8,9,1.56);
 // 暖金的背鳍衬着栗色纸片
 for(let i=0;i<7;i++){
   const z=24-12*i,y=34*sqrt(1-((z+5)/60)**2);
   curve(p,i%2?bronze:0xb88653,[[0,y,z],[0,y+7,z-2],[0,y+12-i*.68,z-8]],[6.4,4,.02],6,9)
 }
 return batch(p)
}
export function neck(parent,i){
 const p=group(parent),w=25-i*1.45;
 oval(p,cocoa,0,0,0,w,w*.96,w,16);
 for(const s of [-1,1]){
   const f=oval(p,0x795444,s*w*.62,w*.59,-2,7,5,14);
   f.rotation.z=-s*.78;f.rotation.x=.27
 }
 curve(p,bronze,[[0,w-4,2],[0,w+3,0],[0,w+8,-7]],[6,4,.2],6);
 return batch(p)
}
// 角从粗到细改变曲率，每节纸套筒都压住上一节的边。
function horn(p,s){
 const path=new T.CatmullRomCurve3([[19,14,-10],[25,24,-19],[37,32,-30],[38,37,-43],[33,41,-52],[36,45,-62]].map(([x,y,z])=>V(s*x,y,z)));
 const R=u=>11*pow(1-u,.76)+.18;
 for(let i=0;i<9;i++){
   const a=i/9,b=(i+1)/9,m=(a+b)*.5;
   curve(p,i===0?0x825232:i<4?[0xb37641,0xc3894e][i%2]:i<7?0xd39b5d:0xebbe7e,
    [a,m,b].map(u=>path.getPointAt(u).toArray()),[R(a)+.9,R(m),R(b)],4,14);
   if(i>0)curve(p,0x8e552f,[a-.012,a].map(u=>path.getPointAt(u).toArray()),[R(a)+.12,R(a)+.85],1,14)
 }
}
export function head(parent){
 const root=group(parent),p=group(root),eyes=[];
 oval(p,cocoa,0,0,0,32,25,30,26);
 oval(p,0x684d41,0,2,12,25,20,25,22);
 oval(p,0x5b453d,0,-7,31,22,12,18,24);
 oval(p,black,0,-13,30,21,8,18,18);
 for(const s of [-1,1]){
   horn(p,s);
   // 颊须和外翻的鳞角
   for(let j=0;j<3;j++){
     const y=9-j*8,z=-5+j*7;
     curve(p,j===0?0xc6884a:j===1?0x915638:0x684338,
     [[s*22,y,z],[s*33,y+1,z-1],[s*(45-j*3),y+5,z-12]], [9,5.4,.15],8)
   }
   const eye=group(root,s*15.3,15.2,20.2);eye.rotation.order='YXZ';eye.rotation.y=s*.52;eye.rotation.x=-.69;eye.rotation.z=s*.16;
   const socket=group(eye);
   oval(socket,black,0,0,0,10,4.9,3.3,18);
   const iris=group(eye);
   oval(iris,0xff9637,0,0,1.5,8.3,5.55,3.05,18);
   oval(iris,0xffdf63,-s*.75,-.8,2,5.4,3.8,2.6);
   oval(iris,black,-s*1.2,.1,4.35,1.93,4.5,1.55);
   oval(iris,0xfff8d3,-s*2.7,1.45,6.1,1.51,1.51,.91);
   const lid=group(eye);
   oval(lid,scale,0,1,1,10.4,6.15,3.9,17);
   curve(lid,black,[[-s*9,0,2],[0,-3.1,4],[s*8,-.4,3],[s*11,2,1]],[.16,1.98,1.63,.08],12);
   const brow=group(eye);
   curve(brow,bronze,[[-s*9,4,0],[-s*6,7,1],[s*.5,7,2],[s*13,10,-3],[s*22,16,-14],[s*24,23,-23]],[1.2,5.4,5.3,3.8,2,.12],18,12);
   const spiral=[];
   for(let k=0;k<=20;k++){const a=TAU*1.2*k/20,r=4.5-k*.198;spiral.push([s*(-5+cos(a)*r),6+sin(a)*r,5.2+k*.036])}
   curve(brow,amber,spiral,[1.34,.9,.42],22);
   eyes.push({socket:batch(socket),iris:batch(iris),lid:batch(lid),brow:batch(brow)});
   // 鼻孔和犬牙
   const nostril=group(p,s*9,3,39);nostril.rotation.x=-.66;nostril.rotation.z=-s*.44;
   oval(nostril,0x795342,0,0,0,4.5,6.7,2);oval(nostril,black,0,-.5,1.3,2.6,4.1,1.27);
   for(let j=0;j<3;j++)curve(p,bone,[[s*(17-j*.7),-12,35-j*7],[s*(18-j*.7),-18,35-j*7],[s*(16-j*.4),-25+j*1.8,35-j*7]],[3.5,2.5,0],5);
 }
 for(let i=0;i<4;i++){
   const z=-9+10*i;
   const top=25.2*sqrt(1-(z/32)**2);
   oval(p,i===3?bronze:0x775044,0,top,z,8-i*.8,2.5,9).rotation.x=.23+z*.027
 }
 curve(p,amber,[[0,6,36],[0,11,33],[0,14,28]],[.2,2.9,.25],6);
 batch(p);
 const jaw=group(root,0,-14,5);
 oval(jaw,0x37242a,0,-5,23,20,7,21,20);
 oval(jaw,0x8f2d2b,0,-1,22,17,5,21,18);
 oval(jaw,0xe3754a,0,1,26,12,4,14,18);
 for(let s of [-1,1])curve(jaw,bone,[[s*14,-2,35],[s*15,5,33]],[3,0],4);
 batch(jaw);return {root,eyes,jaw}
}

// 弧形翼指间的纸膜随关节收折。指尖之间留凹口，给轮廓留出明暗分界。
export function wing(parent,s){
 const p=group(parent),w=group(p);
 const tip=[[99,-4,-27],[81,-10,-54],[54,-14,-70],[26,-18,-75],[2,-20,-64],[-6,-15,-40]];
 const wrist=V(27,14,12);
 const web=(j,u,v)=>{
   const a=V(...tip[j]).lerp(V(...tip[j+1]),u);
   const k=sin(u*pi);
   const q=wrist.clone().lerp(a,v*(1-k*.13));
   q.y+=(11-3.8*k)*sin(pi*v);q.x+=sin(v*pi)*(8-2.95*j);
   q.z+=sin(v*pi)*(5-3.7*j);return q
 };
 const pals=[0x89604e,0x795444,0x79584b,0x714c40,0x64473c];
 for(let j=0;j<5;j++){
   const pos=[],idx=[],N=13,M=8;
   for(let i=0;i<=N;i++)for(let k=0;k<=M;k++){
     pos.push(...web(j,k/M,i/N).toArray());
     if(i<N&&k<M){const n=i*(M+1)+k;idx.push(n,n+1,n+M+1,n+M+1,n+1,n+M+2)}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
   mesh(w,g,ink(pals[j]));
   const scallop=Array.from({length:11},(_,i)=>web(j,i/10,1).toArray());
   curve(w,black,scallop,[1.5,1.3,1.5],10,6);
   curve(w,0xb67c53,scallop.map(([x,y,z])=>[x,y+1,z]),[.55,.61,.55],10,6);
   const pts=Array.from({length:8},(_,i)=>web(j,0,i/7).toArray());
   curve(w,edge,pts,[j?4.8:6.4,j?3:4,1],14);
   curve(w,j?0x935e3f:0xb67845,pts.map(([x,y,z],i)=>[x,y+(j?3.5:5)*(1-i*.124),z]),[j?1.67:2.5,j?1.2:1.75,.06],14)
 }
 curve(w,umber,[[0,0,-12],[4,6,-3],[17,14,8],[27,14,12]],[10,10,8,7]);
 curve(w,bone,[[25,12,12],[28,18,18],[25,20,26],[21,18,30]],[6,5,3,.18]);
 batch(w);w.scale.x=s;return p
}
export function paw(parent,s,f){
 const thigh=group(parent),shin=group(parent),foot=group(parent);
 const r=f===1?12:16;
 oval(thigh,cocoa,0,0,0,r,18,r,16);
 shingles(thigh,0,0,0,r,17,r,3,4,1.4);batch(thigh);
 oval(shin,0x432d2b,0,0,0,9,16,10,15);batch(shin);
 oval(foot,umber,0,6,0,13,9,16,16);
 for(let i=-1;i<=1;i++){
   oval(foot,scale,i*7,6,8-i*i*3,5.9,6.1,8.5);
   curve(foot,0xe1b57b,[[i*7,7,12-i*i*2],[i*8,6,17-i*i*2],[i*9,2,23-i*i*3]],[4,3,.12],6);
 }
 batch(foot);
 return {s,f,thigh,shin,foot}
}
export function segment(parent,i,n){
 const p=group(parent),u=i/(n-1),r=22-18*u;
 oval(p,umber,0,0,0,r,r*.9,8+r*.64);
 for(let j=-1;j<=1;j++){
   const angle=j*.88;
   const o=group(p,r*.77*sin(angle),r*.78*cos(angle),1);
   o.rotation.z=-angle;o.rotation.x=-.19;
   oval(o,black,0,0,.7,r*.55,4,9+r*.4,10);
   oval(o,(i+j)%2?0x705349:0x5e443e,0,2.1,0,r*.55,3.8,9+r*.4,10)
 }
 if(i%2===0)curve(p,bronze,[[0,r*.72,0],[0,r+4,2],[0,r+8-u*4,9]],[r*.29,3.5,.1],6);
 if(i===n-1){
   for(let j=-1;j<=1;j++){
     curve(p,j?0xae6d3e:0xe9a556,[[0,0,2],[j*5,0,10],[j*8,3,j?16:23]],[2.5,4,0],7)
   }
 }
 return batch(p)
}
