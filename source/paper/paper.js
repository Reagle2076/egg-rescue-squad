import {T,V,pi,TAU,seeded} from './kit.js';

// 全组纸件共用同一张可平铺的纸浆纤维图。纹理坐标跟着零件走。
function handmade(){
 const n=512, r=seeded(1721);
 const c=document.createElement('canvas');c.width=c.height=n;
 const ctx=c.getContext('2d'),im=ctx.createImageData(n,n);
 const grains=[8,18,42,99,190].map((s,i)=>{
   const p=Array.from({length:s*s},()=>r()-.5);
   const get=(x,y)=>p[(y%s)*s+x%s];
   return (x,y)=>{
    x=x*s/n;y=y*s/n;
    const a=x|0,b=y|0,f=x-a,g=y-b;
    return ((1-g)*((1-f)*get(a,b)+f*get(a+1,b))+g*((1-f)*get(a,b+1)+f*get(a+1,b+1)))*[21,26,38,53,80][i]
   }
 });
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=(y*n+x)*4,v=129+grains.reduce((v,fn)=>v+fn(x,y),0)+84*(r()-.5);
   im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);
 ctx.lineCap='round';
 for(let i=0;i<14800;i++){
   const x=r()*n,y=r()*n,a=r()*TAU,d=.5+Math.pow(r(),4)*23,u=d*Math.cos(a),v=d*Math.sin(a),s=(r()-.5)*.49;
   ctx.lineWidth=.4+1.6*r();
   ctx.strokeStyle=r()>.45?'#fff':'#000';ctx.globalAlpha=.16+r()*.36;
   for(const ox of x<26?[0,n]:x>n-26?[0,-n]:[0])for(const oy of y<26?[0,n]:y>n-26?[0,-n]:[0]){
     ctx.beginPath();ctx.moveTo(x+ox,y+oy);
     ctx.quadraticCurveTo(x+ox+u*.48+v*s,y+oy+v*.48-u*s,x+ox+u,y+oy+v);ctx.stroke()
   }
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.anisotropy=4;return tex
}
const fibre=handmade(), materials=new Map(),rand=seeded(391);
export function paper(col,amount=1,finish=0){
 const key=col+'|'+amount+'|'+finish;
 if(materials.has(key))return materials.get(key);
 const mat=new T.MeshLambertMaterial({color:col});
 const grain=V(rand(),rand(),rand());
 mat.onBeforeCompile=shader=>{
   const u=shader.uniforms;
   u.stock={value:fibre};u.gsize={value:amount};u.foil={value:finish};u.origin={value:grain};
   shader.vertexShader=`varying vec3 vPaper,vPlace,vN; uniform vec3 origin;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vPaper=origin+position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz))*.425;
     vPlace=(modelMatrix*vec4(position,1.)).xyz;
     vN=normal;
   `);
   shader.fragmentShader=`varying vec3 vPaper,vPlace,vN; uniform sampler2D stock; uniform float gsize,foil;\n`+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 w=pow(abs(vN),vec3(3.0));
     w/=max(.001,w.x+w.y+w.z);
     vec3 fibers=vec3(texture2D(stock,vPaper.zy).r,texture2D(stock,vPaper.xz).r,texture2D(stock,vPaper.xy).r);
     float n=dot(fibers,w)-.504;
     float facing=clamp(normal.z,0.,1.);
     float side=pow(1.-facing,3.);
     vec3 glowDir=normalize(vec3(-.72,.65,.24));
     float glint=max(0.,dot(glowDir,normal));
     float contact=smoothstep(.03,.46,vPlace.y);
     float back=clamp(.65+.58*normal.y-.30*normal.x,.0,1.);
     outgoingLight=mix(outgoingLight*.81+diffuseColor.rgb*vec3(.097,.066,.096),outgoingLight,back);
     float rake=smoothstep(-.73,.63,.94*normal.y-.67*normal.x);
     outgoingLight*=mix(vec3(.63,.595,.63),vec3(1.16,1.08,1.01),rake);
     outgoingLight*=mix(vec3(.63,.55,.52),vec3(1.),contact);
     outgoingLight+=side*vec3(.022,.008,.004)+(.021+.029*foil)*glint*glint*vec3(1.,.51,.18);
     outgoingLight+=foil*vec3(.19,.084,.013)*pow(glint,4.);
     float pulp=gsize*(.62+.25*side);
     outgoingLight*=clamp(1.+n*pulp*1.65,.23,2.1);
     outgoingLight+=pulp*max(.0,n-.092)*vec3(.22,.125,.065);
     // 光从左侧蘑菇斜照到地毯，最右边是龙翼投下的阴影。
     vec2 offset=(vPlace.xz-vec2(-3.76,.18)-vec2(.31,.43)*vPlace.y)*vec2(.49,.39);
     float beam=exp(-dot(offset,offset));
     float edge=smoothstep(.15,4.4,vPlace.x);
     outgoingLight*=vec3(1.,.966,.952)+vec3(.18,.1,.04)*beam-vec3(.14,.11,.08)*edge;
     outgoingLight=outgoingLight*vec3(.94,1.02,1.18)+vec3(.011,.009,.014);
     #include <opaque_fragment>
   `);
 };
 materials.set(key,mat);
 return mat
}
export const gold=paper('#e4aa59',1.14,1),copper=paper('#a66335',1.07,.6),cut=paper('#64321f',1.26),ink=paper('#27191d',.79),ivory=paper('#ffedc8',.72),rim=paper('#ffc977',.88,1);
export function cameraLights(scene,renderer){
 const sun=new T.DirectionalLight('#ffe8d7',2.29);sun.position.set(-7,12,-2.8);sun.target.position.set(0,0,0);
 scene.add(sun,sun.target);sun.castShadow=true;
 const sh=sun.shadow;
 sh.mapSize.set(512,512);sh.camera.left=sh.camera.bottom=-5.44;sh.camera.right=sh.camera.top=5.44;sh.camera.near=.7;sh.camera.far=28;
 sh.bias=-.00043;sh.normalBias=.011;sh.radius=2;sh.blurSamples=9;
 const back=new T.DirectionalLight('#ffdda1',.88);back.position.set(-1,2,-6);scene.add(back);
 const key=new T.DirectionalLight('#fff0e5',1.13);key.position.set(-3.5,4,8);scene.add(key);
 const hemi=new T.HemisphereLight('#fffbf6','#eab5a8',1.48);scene.add(hemi);
 const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.ShadowMaterial({opacity:.452,color:0x200f14,transparent:true,depthWrite:false}));
 floor.receiveShadow=true;floor.rotation.x=-pi/2;floor.position.y=.001;floor.renderOrder=-5;scene.add(floor)
}

