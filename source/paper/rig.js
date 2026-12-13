import {T,V,group,pi,TAU,lerp,clip,ease,contact} from './kit.js';
import {software} from './software.js';
import {cameraLights} from './paper.js';
import {hull,neck,head,wing,paw,segment} from './sculpt.js';
import {advance,resting,rotate,count} from './motion.js';
const {sin,cos,atan2,sqrt}=Math;
const half=250,axis=V(0,1,0),q=sqrt(3)/2;
function bone(o,a,b,len){
 const v=b.clone().sub(a);
 o.position.lerpVectors(a,b,.5);o.scale.y=(v.length()+11)/len;
 o.quaternion.setFromUnitVectors(axis,v.normalize())
}
// The stage is shared. Each dragon keeps its own pose, stride, attack and tail.
// The 2D compositor consumes the surface before the next pose is applied.
let stage;
function createStage(){
 const surface=document.createElement('canvas');
 const context=surface.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 let renderer=null,cpu=null,frame=null;
 if(context)try{
 renderer=new T.WebGLRenderer({canvas:surface,context,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(704,704,false);renderer.setClearColor(0,0);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
 }catch{renderer=null}
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.5,80);
 camera.position.set(0,20*sqrt(3),20);camera.lookAt(0,0,0);cameraLights(scene,renderer);
 const light=new T.PointLight(0xff630e,0,3.8,1.3);scene.add(light);
 const root=group(scene);root.scale.setScalar(.02);
 const chest=group(root),body=hull(chest),snout=head(root);
 const plates=Array.from({length:4},(_,i)=>neck(root,i));
 const panels=[-1,1].map(s=>({s,w:wing(chest,s)}));
 const legs=[1,-1].flatMap(f=>[-1,1].map(s=>paw(root,s,f)));
 const tail=Array.from({length:count},(_,i)=>segment(root,i,count));
 const belly=contact(root,0,.1,0,78,97,.74),chin=contact(root,0,.1,0,52,44,.75);
 for(const l of legs)l.shadow=contact(root,0,.1,0,23,26,.8);
 const tailShadows=Array.from({length:6},(_,i)=>contact(root,0,.1,0,38-i*3.6,39-i*2.7,.54));
 let b,lastTime;
 function pose(){
   const {clock:t,up:u,look,yaw,wake,walk,roll,fire,blast,cast,watch,swipe}=b;
   const load=swipe?swipe.load*swipe.fade:0,press=swipe?swipe.press*swipe.fade:0;
   const side=swipe?.side||0;
   const lunge=swipe?press*ease(58,118,swipe.r):0;
   const beat=b.phase*TAU,breath=sin(b.breathPhase),roar=b.mode==='sleep'?0:b.roar;
   const bounce=walk*(-3.9*cos(beat*2)+1.6);
   // 重心先移向支撑爪，扑下时前倾沉肩。目标越远，躯干送得越远。
   const h=35+u*14+breath*1.32+bounce+roar*10+fire*3+9*load-10*press;
   const [cx,cz]=rotate(yaw,3*sin(beat)*walk+side*(4*press-6*load),-6-4*fire-5*load+3*press+19*lunge);
   chest.position.set(cx,h,cz);
   chest.rotation.set(-roar*.16+.049*walk*sin(beat*2)-.13*load+.14*press,
     yaw,roll+.05*walk*cos(beat)+side*(.18*load-.09*press),'YXZ');
   body.scale.y=1+.022*breath+fire*.06;body.scale.x=1+.018*breath+roar*.045+.117*(1-u);
   belly.rotation.z=yaw;belly.position.set(cx,.15,cz);
   for(const {s,w} of panels){
     const open=b.wing+.32*load+.11*press,tilt=walk*sin(beat*2-.82);
     w.position.set(s*18,23+breath,16);
     w.scale.set(.68+.48*open,.94,1.065);
     w.rotation.set(.018-.16*open,s*(.29-.22*open),s*(.12+open*.29+.062*tilt+.031*breath+roll*s),'YXZ')
   }
   const headUp=ease(.03,.52,wake);
   const turn=clip(atan2(sin(look-yaw),cos(look-yaw)),-1.34,1.34);
   const [sx,sz]=rotate(yaw,42,64);
   const [nx,nz]=rotate(yaw,42*sin(turn)-side*(20*load+23*press),25+37*cos(turn)-roar*8-14*load+9*lunge);
   const y=lerp(26+breath*.8+4*watch,65+bounce*.54+3*walk*sin(beat*2-.5)+2*breath+roar*26+15*load-10*press,headUp);
   const skull=snout.root;
   const pitch=.064+.05*watch-.49*roar+walk*.052*sin(beat*2-.6)-.11*load+.21*press;
   const tilt=.033*breath+roll*.62+.055*sin(beat)*walk;
   const a=b.faceYaw;
   skull.rotation.set(lerp(pitch,.105,cast),a,tilt*(1-cast),'YXZ');
   skull.position.set(lerp(sx,nx,headUp),y,lerp(sz,nz,headUp));
   // 头颅平移量由实际喷火原点反求。地面投影 Y = z*sin60° - y*cos60°。
   const lip=V(0,-17,45).applyQuaternion(skull.quaternion);
   if(cast){
     const height=43+fire*3-blast*3;
     const goal=V(b.mx,height,b.mz+height*.5/q);
     skull.position.lerp(goal.sub(lip),ease(0,1,cast))
   }
   const emit=lip.add(skull.position);
   light.position.copy(emit).multiplyScalar(.02);light.intensity=(1.34*fire+blast*1.4)*(1+.12*sin(43*t));
   b.mouth=[emit.x,q*emit.z-emit.y*.5];
   chin.position.set(skull.position.x,.12,skull.position.z);
   chin.material.opacity=.7-headUp*.39;
   snout.jaw.rotation.x=.018+.035*watch+roar*.67+fire*.31+blast*.19+.032*walk+.26*load+.08*press;
   for(const {iris,lid,socket,brow} of snout.eyes){
     const open=clip(b.eye+(1-b.eye)*.65*watch-.8*ease(.962,1,cos(1.69*t+.6))*u*(1-fire)*(1-roar));
     iris.visible=open>.06;iris.scale.y=Math.max(.02,open);iris.position.z=.83;
     socket.scale.y=.5+.68*open;
     lid.position.set(0,open*6,2-open*3);lid.scale.y=1-open*.79;
     brow.rotation.z=(-.06+.19*open)*Math.sign(iris.parent.position.x);brow.position.y=1.5+open*.8+roar*.8
   }
   for(let i=0;i<plates.length;i++){
     const v=(i+1)/5,[x,z]=rotate(yaw,0,17);
     plates[i].position.set(lerp(x,skull.position.x,v),lerp(h,skull.position.y,v)+sin(v*pi)*5,lerp(z,skull.position.z,v));
     plates[i].rotation.y=yaw+v*turn
   }
   for(let i=0;i<4;i++){
     const {s,f,foot,shin,thigh,shadow}=legs[i],k=b.legs[i];
     const [x,z]=rotate(yaw,s*31,f===1?17:-33);
     const hit=f===1&&s===side;
     const hip=V(cx+x,h-3,cz+z);
     if(hit)hip.y+=5*load-3*press;
     const ankle=hit?V(swipe.x,swipe.h+6,swipe.z):V(k.x-b.x,k.h+6,k.z-b.z);
     const [ox,oz]=rotate(yaw,s*11,-f*11);
     const knee=hip.clone().lerp(ankle,.5).add(V(ox,2+6*walk,oz));
     if(hit){
       // 在肩和腕之间求肘点。手腕收近时向外折肘，避免纸片骨节缩成一团。
       const arm=ankle.clone().sub(hip),halfLength=arm.length()*.5;
       arm.normalize();
       const elbow=V(ox,3,oz);
       elbow.addScaledVector(arm,-elbow.dot(arm)).normalize();
       const bend=sqrt(Math.max(16,33*33-halfLength*halfLength));
       const middle=hip.clone().lerp(ankle,.5).addScaledVector(elbow,bend);
       knee.lerp(middle,swipe.weight*swipe.fade)
     }
     bone(thigh,hip,knee,35);bone(shin,knee,ankle,32);
     foot.position.copy(ankle);foot.position.y-=6;
     foot.rotation.set(hit?swipe.pitch:k.h*.016,hit?swipe.angle:k.yaw+s*.19,hit?s*.21*load:0,'YXZ');
     shadow.position.set(ankle.x,.15,ankle.z);
     const shadeFalloff=hit?lerp(.035,.011,swipe.weight*swipe.fade):.035;
     shadow.material.opacity=Math.max(.08,.76-foot.position.y*shadeFalloff);
     shadow.rotation.z=hit?swipe.angle:k.yaw
   }
   let [x,z]=rotate(yaw,0,-49);
   for(let i=0;i<count;i++){
     const k=i/(count-1),free=ease(.22,.96,wake);
     const len=lerp(11.45,8.35,free),a=b.links[i];
     const dx=len*sin(a),dz=len*cos(a);
     const level=(1-k)*(1-k)*(h-23)+17-11*k+free*(sin(pi*k)*8+6*k*(1+sin(t*3-i*.25)));
     tail[i].position.set(x+dx*.5,level,z+dz*.5);tail[i].rotation.y=a;
     if(i%3===0){const sh=tailShadows[i/3];sh.position.set(x+dx,.11,z+dz);sh.rotation.z=a}
     x+=dx;z+=dz
   }
 }
 surface.addEventListener('webglcontextrestored',()=>{frame=null});
 surface.addEventListener('webglcontextlost',()=>{frame=null});
 return (state,ctx,x,y)=>{
   if(!frame||b!==state||lastTime!==state.clock){
     b=state;lastTime=b.clock;
     pose();
     if(renderer&&!context.isContextLost()){
       renderer.render(scene,camera);frame=surface
     }else{
       cpu??=software(root);frame=cpu()
     }
   }
   if(ctx)ctx.drawImage(frame,x-half,y-half,half*2,half*2);
 };
}
export function create(){
 let b;
 return {
   reset(d,g){b=resting(d);advance(b,d,1/60,g)},
   step(d,dt,g,m){
     if(d.attack?.kind==='fire'){b.mx=m.x-d.x;b.mz=m.y-d.y}
     advance(b,d,dt,g)
   },
   draw(ctx,x,y){stage??=createStage();stage(b,ctx,x,y);return true},
   state:()=>b
 };
}
export function warm(){
 if(stage)return;
 const rig=create();
 rig.reset({mode:'sleep',x:0,y:0,alert:0,scale:.5},{x:0,y:0});
 rig.draw(null,0,0);
}
