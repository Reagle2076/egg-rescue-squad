import {T} from './kit.js';

// WebGL 关闭或上下文丢失时，仍绘制同一副骨架和纸片网格。
// 正交投影矩阵固定，深度缓冲区和顶点临时区在各帧之间复用。
export function software(root){
 const N=512,K=N/500,Q=Math.sqrt(.75);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=N;
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(N,N),data=im.data;
 const depth=new Float32Array(N*N);
 const parts=[],contacts=[];
 const stamp=document.createElement('canvas');stamp.width=stamp.height=96;
 const shadow=stamp.getContext('2d'),g=shadow.createRadialGradient(48,48,1,48,48,48);
 g.addColorStop(0,'#1b0d13');g.addColorStop(.58,'#160d1090');g.addColorStop(1,'#180b1200');
 shadow.fillStyle=g;shadow.fillRect(0,0,96,96);
 const color=new T.Color(),normal=new T.Matrix3();
 root.traverse(o=>{
   if(!o.isMesh)return;
   if(!o.geometry.attributes.color){contacts.push(o);return}
   const geo=o.geometry,a=geo.attributes,idx=geo.index.array;
   const rgb=new Float32Array(a.color.count*3);
   for(let i=0;i<rgb.length;i+=3){
     color.fromBufferAttribute(a.color,i/3).convertLinearToSRGB();
     rgb[i]=color.r*255;rgb[i+1]=color.g*255;rgb[i+2]=color.b*255
   }
   parts.push({o,idx,xyz:a.position.array,norm:a.normal.array,rgb,
     v:new Float32Array(a.position.count*4)})
 });
 const noise=new Float32Array(N*N);
 for(let i=0,h=167;i<noise.length;i++){
   h=Math.imul(1664525,h)+1013904223|0;noise[i]=(h>>>24)*.00099-.126
 }
 function drawPart(p){
   const {idx,xyz,norm,rgb,v,o}=p;
   if(!o.parent.visible)return;
   const m=o.matrixWorld.elements,n=normal.getNormalMatrix(o.matrixWorld).elements;
   
   for(let i=0,l=0;i<xyz.length;i+=3,l+=4){
     const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
     const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],Z=m[2]*x+m[6]*y+m[10]*z+m[14];
     v[l]=N*.5+X*(N/10);v[l+1]=N*.5+(Q*Z-Y*.5)*(N/10);
     v[l+2]=Q*Y+.5*Z;
     const a=norm[i],b=norm[i+1],c=norm[i+2];
     const u=n[0]*a+n[3]*b+n[6]*c,w=n[1]*a+n[4]*b+n[7]*c,d=n[2]*a+n[5]*b+n[8]*c;
     const mag=1/Math.sqrt(.00001+u*u+w*w+d*d);
     const lambert=Math.max(0,(-.57*u+.77*w-.28*d)*mag);
     v[l+3]=(.61+.62*lambert+.11*Math.max(0,(.72*w+.64*d)*mag))*(.77+.23*Math.min(1,Y*2.7))
   }
   for(let i=0;i<idx.length;i+=3){
     const a=idx[i]*4,b=idx[i+1]*4,c=idx[i+2]*4;
     const x=v[a],y=v[a+1],x1=v[b],y1=v[b+1],x2=v[c],y2=v[c+1];
     const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y,area=dx*ey-dy*ex;
     if(Math.abs(area)<.001)continue;
     const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(N-1,Math.floor(Math.max(x,x1,x2)));
     const top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bottom=Math.min(N-1,Math.floor(Math.max(y,y1,y2)));
     if(left>right||top>bottom)continue;
     const du=ey/area,dv=-dy/area,s=a*.75;
     for(let j=top;j<=bottom;j++){
       let u=((left-x)*ey-(j-y)*ex)/area,w=((j-y)*dx-(left-x)*dy)/area;
       for(let k=left;k<=right;k++,u+=du,w+=dv){
         if(u<0||w<0||u+w>1)continue;
         const z=(1-u-w)*v[a+2]+u*v[b+2]+w*v[c+2],h=j*N+k;
         if(depth[h]>=z)continue;
         depth[h]=z;
         const light=(1-u-w)*v[a+3]+u*v[b+3]+w*v[c+3]+noise[h];
         const offset=h*4;
         data[offset]=rgb[s]*light*1.07+7;data[offset+1]=rgb[s+1]*light+4;data[offset+2]=rgb[s+2]*light*.95+5;data[offset+3]=255
       }
     }
   }
 }
 return function render(){
   root.updateWorldMatrix(true,true);
   data.fill(0);depth.fill(-1000);
   for(let i=0;i<parts.length;i++)drawPart(parts[i]);
   ctx.putImageData(im,0,0);
   ctx.globalCompositeOperation='destination-over';
   for(const o of contacts){
     const {x,z}=o.position,w=o.scale.x;
     ctx.globalAlpha=o.material.opacity;
     ctx.save();ctx.translate(N*.5+(x+6)*K,N*.5+(z+6)*K*Q);ctx.scale(K,Q*K);ctx.rotate(-o.rotation.z);
     ctx.drawImage(stamp,-w*1.14,-o.scale.y*1.14,w*2.28,o.scale.y*2.28);
     ctx.restore()
   }
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
   return canvas
 }
}
