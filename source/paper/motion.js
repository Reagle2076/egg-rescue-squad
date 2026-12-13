// 骨架坐标 x 向右，z 沿地图向下。所有角度按最近的圆弧插值。
const pi=Math.PI,{sin,cos,hypot,atan2,exp}=Math;
const clip=(x,l=0,h=1)=>Math.min(Math.max(x,l),h),mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{const u=clip((x-a)/(b-a));return u*u*(3-2*u)};
const delta=(a,b)=>atan2(sin(b-a),cos(b-a));
const toward=(a,b,u)=>a+delta(a,b)*u;
const stepAngle=(a,b,speed,gain,dt)=>a+clip(delta(a,b)*(1-exp(-dt*gain)),-speed*dt,speed*dt);
const home=-1.52;
export const count=18;
export const rotate=(a,x,z)=>[x*cos(a)+z*sin(a),z*cos(a)-x*sin(a)];
export function resting(d){
 return {clock:0,mode:'sleep',age:2,x:d.x,z:d.y,look:-.25,yaw:home,roll:0,thrust:0,
   turn:0,walk:0,phase:0,wake:0,wing:0,watch:0,fire:0,cast:0,blast:0,
   breathPhase:d.cycle?(d.cyc||0):0,breathRate:1.98,
   focus:home,spread:0,legs:[],links:Array.from({length:count},(_,i)=>home+pi-.52-i*.208)}
}
// 拍击从地面红圈取落点。模型骨架放大 2 * scale 才是地图距离。
// 预判一旦锁定，爪和胸口就转向红圈，不会随逃跑的队员继续转。
function prepareSwipe(b,d,dt){
 const a=d.attack?.kind==='swipe'?d.attack:null;
 if(!a){
   // 蛋在中途掉落或送达时，攻击会提前取消。让抬起的脚先落回步态。
   if(b.swipe&&(b.swipe.fade-=dt/.2)<=0)b.swipe=null;
   return
 }
 if(b.swipe?.attack!==a){
   const x=a.x-d.x,z=a.y-d.y,r=hypot(x,z)/(d.scale*2);
   const aim=r>.1?atan2(x,z):b.yaw;
   // 两爪都够得着时，优先使用靠近镜头的那只。
   const offset=sin(aim-b.yaw);
   const side=Math.sign(Math.abs(offset)>.63?offset:-sin(aim))||1;
   b.swipe={attack:a,side,aim,heading:aim-side*.39,r,fade:1}
 }
 const sw=b.swipe,t=a.t;
 sw.recover=ease(.87,1.15,t);
 sw.reach=ease(.52,.795,t);
 sw.press=ease(.60,.80,t)*(1-ease(.84,1.10,t));
 sw.load=ease(.02,.43,t)*(1-ease(.53,.765,t));
 sw.weight=ease(0,.37,t)*(1-sw.recover);
 // 落爪时保留加速度，0.8 秒与命中帧重合，短暂停顿后再抬腕收回。
 sw.lift=1-clip((t-.58)/.22)**2;
}
function placePaw(b){
 const sw=b.swipe,k=b.legs[sw.side>0?1:0];
 const [x,z]=rotate(b.yaw,sw.side*73,36);
 // 趾垫在手腕前方 10 个单位。近身时保留肘部空间，远端由胸口前倾补足。
 const [tx,tz]=rotate(sw.aim,0,clip(sw.r-10,28,109));
 const u=sw.weight*sw.fade;
 sw.x=mix(k.x-b.x,mix(x,tx,sw.reach),u);
 sw.z=mix(k.z-b.z,mix(z,tz,sw.reach),u);
 sw.h=mix(k.h,66*sw.lift,u)+12*sin(pi*sw.recover)*sw.fade;
 sw.angle=toward(k.yaw+sw.side*.19,toward(b.yaw+sw.side*.28,sw.aim,sw.reach),u);
 sw.pitch=mix(k.h*.016,-.40*sw.lift,u)
}
export function advance(b,d,dt,g){
 const asleep=d.mode==='sleep',back=d.mode==='return',a=d.attack?.kind==='fire'?d.attack:null;
 if(d.mode!==b.mode){b.mode=d.mode;b.age=0}
 const dx=d.x-b.x,dz=d.y-b.z,ds=hypot(dx,dz),gain=k=>1-exp(-k*dt);
 b.clock+=dt;b.age+=dt;b.x=d.x;b.z=d.y;
 // 只调整每一拍的速度，深浅睡交替时胸口不会跳到另一个相位。
 const breathRate=asleep&&d.cycle?(d.light?3.4:1.6):1.98;
 b.breathRate=mix(b.breathRate,breathRate,gain(9));
 b.breathPhase+=b.breathRate*dt;
 prepareSwipe(b,d,dt);
 const swipe=b.swipe,slap=swipe?.fade===1?swipe:null;
 b.watch=mix(b.watch,asleep?ease(49,100,d.alert):1,gain(8));
 b.wake=clip(b.wake+(asleep?-dt/1.26:dt));
 const u=b.wake,up=ease(.16,.84,u),roar=d.mode==='awake'?ease(.14,.46,b.age)*(1-ease(.62,.95,b.age)):0;
 b.up=up;b.roar=roar;
 // 抬头先于抬胸，沉肩后再展开两翼。回巢用反向的姿态曲线，不再咆哮。
 b.wing=mix(b.wing,up*(back?.08:.36)+(!asleep?.76*roar:0),gain(10));
 b.eye=ease(.01,.14,u);
 b.cast= a?ease(.04,.575,a.t):Math.max(0,b.cast-dt*3.1);
 b.blast=mix(b.blast,a?.fired?1:0,gain(a?28:12));
 b.fire=mix(b.fire,a?ease(.07,.64,a.t):0,gain(16));
 if(a){b.aim=pi/2-a.ang;b.sign=d.facing}
 const old=b.yaw;
 // 转头看向队员，追逐中按真实位移决定躯干朝向，喷火时保持出焰点的一侧。
 if(asleep)b.focus=home;
 else if(a)b.focus=atan2(69*d.facing,11);
 else if(slap)b.focus=slap.heading;
 else if(back)b.focus=atan2(d.homeX-d.x,d.homeY-d.y);
 else if(d.roarT>0||(!ds&&b.age<1.08))b.focus=atan2(g.x-d.x,g.y-d.y);
 else if(ds>.01)b.focus=atan2(dx,dz);
 else if(hypot(d.lastX-d.x,d.lastY-d.y)>3)b.focus=atan2(d.lastX-d.x,d.lastY-d.y);
 let target=b.focus;
 if(!asleep&&u<.91)target=toward(home,b.focus,ease(.17,.88,u));
 // 吐息后若头已经朝着另一边，沿着视线继续转，避免先把脸拧回去。
 if(!a&&b.locked){
   b.pivot=delta(b.yaw,b.aim)+delta(b.aim,target);
   b.pivotTime=.285
 }
 b.locked=!!a;
 if(b.pivotTime>0&&!asleep&&!a){
   b.pivotTime-=dt;
   const arc=delta(b.yaw,target);
   if(b.pivot*arc<0&&Math.abs(arc)>2.24)b.yaw+=Math.sign(b.pivot)*5.25*dt;
   else{b.yaw=stepAngle(b.yaw,target,5.25,10,dt);b.pivotTime=0}
 }else b.yaw=stepAngle(b.yaw,target,asleep?4.1:5.25,asleep?7:10,dt);
 const turn=(b.yaw-old)/dt;
 b.turn=mix(b.turn,turn,gain(8));
 const wish=a?b.aim:slap?slap.aim:b.focus;
 const arc=delta(b.yaw,wish);
 const neck=b.yaw+(b.pivotTime>0?Math.sign(b.pivot)*1.28:clip(arc,-1.28,1.28));
 const headYaw=toward(b.yaw+1.26,neck,ease(.025,.43,u));
 b.look=stepAngle(b.look,headYaw,8.5,15,dt);
 // 吐息期间跟踪同一圆弧分支，避免收火时目标跨过 ±π 引发整圈反转。
 if(b.cast>0){
   const diff=delta(b.look,b.aim);
   b.arc=b.arc===undefined?diff:b.arc+delta(b.arc,diff)
 }else b.arc=undefined;
 const skull=b.look+(b.arc??0)*b.cast;
 b.faceYaw=b.faceYaw===undefined?skull:b.faceYaw+clip(delta(b.faceYaw,skull),-12*dt,12*dt);
 b.roll=mix(b.roll,clip(-b.turn*.059,-.245,.245),gain(8));
 const travel=ds+Math.abs(turn)*dt*33;
 b.walk=mix(b.walk,clip(travel/dt/95),gain(11));
 b.phase+=Math.min(travel,dt*148)/68;
 b.thrust=mix(b.thrust,clip(ds/dt/116),gain(9));
 // 尾根固定在骨盆，逐节传播转向。约束每节弯曲幅度，避免回摆穿进胸口。
 let prev=b.yaw+pi;
 for(let i=0;i<count;i++){
   const k=i/(count-1),free=ease(.11+.26*k,.84+.15*k,u);
   // Keep the tip in phase with the baked breathing cycle at the live transition.
   const idle=prev-(i?.208:.52)+k*.006*sin(b.breathPhase);
   const sway=.062*sin(b.clock*3.7-i*.41)*b.walk+.043*sin(b.clock*2.15-i*.28);
   const next=prev+clip(delta(prev,b.links[i]),i?-.24:-.67,i?.24:.67);
   b.links[i]=prev=toward(idle,toward(next,prev+sway,gain(23)),free)
 }
 // 成对换脚，支撑脚保留世界坐标。转身时对下一落点做角速度预测。
 for(let i=0;i<4;i++){
   const s=i%2?1:-1,f=i<2?1:-1;
   let leg=b.legs[i];
   const offset=(heading)=>{
     const [x,z]=rotate(heading,s*(36+up*10),f>0?34+up*11:-34-up*11);
     return {x:x+b.x,z:z+b.z}
   };
   const pos=offset(b.yaw);
   if(!leg)leg=b.legs[i]={...pos,h:0,yaw:b.yaw,t:1};
   const dist=hypot(pos.x-leg.x,pos.z-leg.z);
   if(leg.t>=1){
     const phase=(b.phase+(s*f>0?.5:0))%1;
     if(dist>29||(dist>7&&b.walk>.1&&phase<.18)||(dist>4&&b.walk<.1)){
       leg.t=0;leg.startX=leg.x;leg.startZ=leg.z;leg.startYaw=leg.yaw;
       leg.len=mix(.205,.125,clip(Math.abs(turn)/4.5));
       const predict=leg.len+.05,aim=b.yaw+clip((.78*turn+.22*b.turn)*predict,-.8,.8);
       const goal=offset(aim);
       const ex=goal.x+dx/dt*predict-leg.x,ez=goal.z+dz/dt*predict-leg.z;
       const reach=clip(leg.len*556/Math.max(1,hypot(ex,ez)));
       leg.endX=leg.x+ex*reach;leg.endZ=leg.z+ez*reach;
       leg.endYaw=aim;
     }
   }
   if(leg.t<1){
     leg.t=Math.min(1,leg.t+dt/leg.len);
     const v=ease(0,1,leg.t);
     leg.x=mix(leg.startX,leg.endX,v);leg.z=mix(leg.startZ,leg.endZ,v);
     leg.yaw=toward(leg.startYaw,leg.endYaw,v);leg.h=sin(pi*leg.t)*(6+10*b.walk)
   }
 }
 if(swipe)placePaw(b)
}
