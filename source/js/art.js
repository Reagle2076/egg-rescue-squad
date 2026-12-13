const Art=(()=>{
const anchors={"contacts":[[0.06900390278405473,0.37861926981959576],[0.24661338312961223,0.28818303043904525]],"bottom":0.37799555542757346,"coral":[0.13220338983050847,0.07505115570186759],"mint":[0.13220338983050847,0.07505115570186759],"yellow":[0.13220338983050847,0.07505115570186759],"blue":[0.13220338983050847,0.07505115570186759],"orange":[0.13220338983050847,0.07505115570186759]};
// 以地面为基准，正交相机俯角 60°。以下所有落点和半径使用关卡原坐标。
const Q=Math.sin(Math.PI/3),TOP=72;let MW,MH;
const Y=y=>TOP+Q*y;
const $=id=>document.getElementById(id);
const field=$('game');let c=field.getContext('2d',{alpha:false});
const c2=(w,h)=>{const a=document.createElement('canvas');a.width=Math.ceil(w);a.height=Math.ceil(h);return a.getContext('2d')};
const grad=(q,x,y,b,d,...cols)=>{const p=q.createLinearGradient(x,y,b,d);cols.forEach((v,i)=>p.addColorStop(i/(cols.length-1),v));return p};
function disk(q,x,y,a,b,col,angle=0){q.fillStyle=col;q.beginPath();q.ellipse(x,y,a,b,angle,0,TAU);q.fill()}
function line(q,arr,col,w){
 q.beginPath();q.moveTo(arr[0],arr[1]);for(let k=2;k<arr.length;k+=2)q.lineTo(arr[k],arr[k+1]);q.lineWidth=w;q.strokeStyle=col;q.stroke()
}
function radial(q,x,y,w,h,...cols){
 q.save();q.translate(x,y);q.scale(w,h);
 const r=q.createRadialGradient(0,0,0,0,0,1);
 cols.forEach((v,i)=>r.addColorStop(i/(cols.length-1),v));q.fillStyle=r;q.fillRect(-1,-1,2,2);q.restore()
}
function shade(q,x,y,w,h,a=.64){
 q.save();q.globalAlpha=a;radial(q,x,y,w,h,'#170c12','#160a10b4','#1f0d1100');q.restore()
}
function grain(q,seed,size){
 const t=c2(size,size),u=t.createImageData(size,size),r=seeded(seed);
 for(let i=0;i<u.data.length;i+=4){
   const b=r()>.48;u.data[i]=b?255:24;u.data[i+1]=b?238:9;u.data[i+2]=b?202:20;
   u.data[i+3]=r()*46;
 }
 t.putImageData(u,0,0);t.lineCap='round';
 for(let i=0;i<3200;i++){
   const x=r()*size,y=r()*size,l=r()*r()*15,a=r()*6.28;
   line(t,[x,y,x+Math.cos(a)*l,y+Math.sin(a)*l],r()<.4?'#24121121':'#facc931d',r()*1.8);
 }
 const pat=q.createPattern(t.canvas,'repeat');pat.setTransform(new DOMMatrix().scale(.62));return pat
}
function rim(q,pts){
 q.beginPath();q.moveTo(...pts[0]);for(const p of pts.slice(1))q.lineTo(...p);q.closePath()
}
function petal(q,x,y,ang,l,w,light,base){
 q.save();q.translate(x,y);q.rotate(ang);q.beginPath();q.moveTo(0,0);
 q.bezierCurveTo(-w*.45,-l*.15,-w,-l*.5,.1*w,-l);q.bezierCurveTo(w,-l*.44,w*.39,-l*.14,0,0);q.fillStyle=grad(q,0,-l,0,0,light,base);q.fill();
 line(q,[0,-l*.04,0,-l*.78],'#30151447',.8);q.restore()
}
function frond(q,x,y,angle,n,s){
 q.save();q.translate(x,y);q.rotate(angle);q.scale(s,s);
 line(q,[0,0,-2,-n*4,1,-n*7],'#755333',1.8);
 for(let i=0;i<n;i++)for(let d of [-1,1]){
  const h=14-i*.96;
  petal(q,-1,-i*6-1+(d<0?1:0),d*(1.12-.07*i),h,5.1-i*.27,d<0?'#ab9a4f':'#9e7d3b','#483524');
 }
 petal(q,0,-n*6,.19,9,4,'#b3a866','#65542b');q.restore()
}
// 木纹和刻字在同一个深度绘制，切换语言只需重画刻字。
function homeLettering(q,nest){
 q.save();q.translate(nest.x,Y(nest.y)-(nest.r+29)*Q);q.rotate(-.048);
 if(LANG==='en'){
   const home=T('world.home');
   q.textAlign='center';q.textBaseline='middle';q.font='bold 14px Georgia, serif';
   q.fillStyle='#ffdc92';q.fillText(home,0,1.2,36);
   q.fillStyle='#4d2819';q.fillText(home,0,.4,36)
 }else{
   q.lineCap=q.lineJoin='round';
   for(const p of [[-1,-9,.6,-7],[-8,-4,-7.3,-7,7.8,-7,7,-4],[-5,-3.9,5.3,-3.9],[0,-3.8,-4,-1.7,-8,-.4],
     [-1,-2,1.4,1.4,2,5.6,1.2,8.4,-1.8,8.1],[.3,.3,-3,2.6,-7.6,4],[1.6,3,-2.8,5.9,-7.8,7.9],[6.4,-2,2,1.2],[2,1.2,4.6,4.7,8.3,7.3]]){
     line(q,p,'#4d2819',1.72)
   }
 }
 q.restore()
}
function makeTerrain(S,MW=S.L.w,MH=Y(S.L.h)){
 const L=S.L,ratio=Math.min(S.photo?3:1.65,Math.sqrt(11980000/(MW*MH))),r=seeded(407+(L.id-1)*73);
 let q=c2(MW*ratio,MH*ratio);
 const tex=grain(q,27,346);
 // Ground shadows stay on the floor. Raised pieces use the same material
 // and seed, but have their own image and a world-space ground contact.
 S.scenery=[];
 function standing(kind,x,foot,width,height,paint){
   if(S.photo){paint();return}
   const base=q,left=x-width/2,top=Y(foot)-height/2;
   q=c2(width*ratio,height*ratio);
   q.scale(ratio,ratio);q.translate(-left,-top);
   q.lineCap=q.lineJoin='round';
   paint();
   S.scenery.push({kind,z:foot,x,top,left,width:q.canvas.width/ratio,height:q.canvas.height/ratio,
     image:q.canvas,r:Math.max(width,height)/2+1});
   q=base;
 }
 q.scale(ratio,ratio);q.lineCap=q.lineJoin='round';
 q.fillStyle='#160f11';q.fillRect(0,0,MW,MH);
 q.drawImage(IMG.floor,0,0,MW,MH);
 if(L.id>1){
   // 较大关卡的底图被拉伸，覆一层原尺寸纸纤维，让地表和其他纸片有相近的纹理密度。
   q.save();q.fillStyle=tex;q.globalAlpha=.46;q.fillRect(0,0,MW,MH);q.restore();
   if(L.cycles)radial(q,MW*.61,MH*.49,MW*.65,MH*.7,'#261e423e','#35203315','#36162500');
 }
 q.fillStyle='rgba(29,14,26,.17)';q.fillRect(0,0,MW,MH);
 // 靠近上缘的额外空间供队员举蛋时使用。
 radial(q,MW*.467,25,MW*.867,106,'#170e13b9','#180e1288','#27111500');
 for(let i=0;i<4;i++){
   const p=[[0,0],[MW,0]],steps=Math.ceil(MW/37.5);
   for(let j=steps;j>=0;j--){
     const x=j*MW/steps,t=.55+.19*Math.sin(x*.019+i*.54)+.13*Math.sin(x*.047+i*.26)+r()*.12;
     p.push([x,(92-i*19)*t+15*Math.sin(x*.0074+2.7)+9])
   }
   q.save();rim(q,p);q.shadowColor='#16080eef';q.shadowBlur=15;q.shadowOffsetY=9;
   q.fillStyle=['#492621','#332023','#302224','#241a20'][i];q.fill();q.shadowColor='transparent';
   q.strokeStyle=['#9d573b','#754439','#503133','#422c30'][i];q.lineWidth=.9;q.stroke();
   q.fillStyle=tex;q.globalAlpha=.54;q.fill();q.restore()
 }
 for(let x of [205,240,475,872,899,927,1237,1267])frond(q,x*MW/1500,35+r()*13,2.4+r()*1.15,5+r()*3|0,.5+r()*.45);
 for(const [x,y,s] of [[84,93,1],[103,91,.71],[MW-75,92,.88],[MW-93,93,.59]]){
    q.save();q.translate(x,y);q.scale(s,s);
    radial(q,2,-7,84,66,'#ffb03796','#ed6c1021','#dc5c1200');
    shade(q,1,1,16,6,.67);line(q,[0,-1,-1,-17],'#8c431b',6);line(q,[-1,-1,-2,-17],'#ffc26b',3);
    q.beginPath();q.moveTo(-14,-14);q.bezierCurveTo(-10,-32,7,-34,11,-14);q.quadraticCurveTo(-2,-8,-14,-14);
    q.fillStyle=grad(q,-11,-24,8,-11,'#cc6520','#ffb43f','#ed7414');q.fill();disk(q,-2,-14,12,2.4,'#ffe695');
    disk(q,-5,-22,2,1.8,'#ffe595');disk(q,3,-19,1.2,1.1,'#ffdc7f');
    q.restore()
 }
 for(let a=0;a<170*MW/1500;a++){
   let x=r()*(MW-10),y=20+r()*(MH-40);
   if(x>65&&x<MW-65&&y>65&&y<MH-48&&r()>.13)continue;
   const size=r()*5;disk(q,x+1,y+2,.85*size,.44*size,'#21101177',.1);
   disk(q,x,y,size,.5*size,r()>.36?'#876248':'#443034',r()-.5)
 }
 function edge(x,y,rad,n,rough){
  const k=r()*6,pts=[];for(let i=0;i<n;i++){let a=TAU*i/n,d=rad*(1+rough*(.23*Math.sin(7*a+k)+.25*Math.sin(5*a)+.52*(r()-.5)));pts.push([x+Math.cos(a)*d,y+Math.sin(a)*d])}return pts
 }
 function slab(p,col,side,linecol,depth=3){
   q.save();q.translate(0,depth);rim(q,p);q.fillStyle=side;q.shadowColor='#1a0b10bf';q.shadowBlur=6;q.shadowOffsetY=5;q.fill();q.restore();
   rim(q,p);q.fillStyle=col;q.fill();q.fillStyle=tex;q.fill();q.lineWidth=.98;q.strokeStyle=linecol;q.stroke();
 }
 function moss(rad){
   const p=edge(0,0,rad,120,.07);
   shade(q,1,6,rad*1.24,rad*1.22,.7);
   slab(p,grad(q,-rad,-rad,rad,rad,'#8e9255','#54603b','#33422d'),'#2d2a20','#8d9056',4);
   q.save();rim(q,p);q.clip();
   for(let j=0;j<260;j++){
    const x=(r()*2-1)*rad,y=(r()*2-1)*rad;
    radial(q,x,y,10+r()*29,7+r()*23,r()>.53?'#bfb2532a':'#17351e28','#1e331200');
   }
   for(let j=0;j<900;j++){
    const x=(r()*2-1)*rad,y=(r()*2-1)*rad;
    line(q,[x,y,x+r()*4-2,y-r()*5],r()>.46?'#e7d88338':'#22422a55',.67+r()*.86)
   }
   q.beginPath();q.arc(0,0,rad-10,0,TAU);q.setLineDash([5,6]);q.strokeStyle='#c9ca80a1';q.lineWidth=1.5;q.stroke();q.restore();
   for(let j=0;j<Math.ceil(rad*2.7);j++){
     const a=r()*TAU,d=rad-5+r()*8,x=Math.cos(a)*d,y=Math.sin(a)*d;
     if(Math.sin(a*8)>.35&&r()>.33)continue;
     petal(q,x,y,a+1.05+r(),3+r()*8,1.8+r()*4,r()>.45?'#b2ad5d':'#899452','#384226')
   }
   for(let j=0;j<12;j++){
    const a=TAU*r(),d=rad*(.37+.4*r());
    for(const dir of [-1,1])petal(q,Math.cos(a)*d,Math.sin(a)*d,dir*.68,5+r()*7,4.2,'#acb369','#5e743c')
   }
 }
 function nest(rad){
   shade(q,5,9,rad*1.44,rad*1.4,.85);
   const p=edge(0,0,rad,100,.07);
   slab(p,grad(q,-80,-88,70,95,'#dc9d54','#96552c','#54291b'),'#43271b','#deac64',6);
   for(let layer=0;layer<3;layer++)for(let i=0;i<53;i++){
     q.save();q.rotate(i*TAU/53+r()*.037);q.translate(0,-rad+8+layer*7+r()*5);q.rotate(.06+r()*.19);
     const w=17+r()*15,h=2+r()*4;
     disk(q,0,3,w,h+1,'#472110');disk(q,0,0,w,h,grad(q,0,-h,0,h,'#f1bc64',r()>.55?'#c78437':'#99512a','#7f401e'));
     line(q,[-w*.7,-1,w*.63,-1],'#ffda9144',1.2);q.restore();
   }
   const z=rad*.775;
   disk(q,0,-1,z,z,'#46211a');disk(q,0,0,z-3,z-3,grad(q,-67,-82,58,77,'#ffe0a2','#e1b378','#b87b4d'));disk(q,0,0,z-3,z-3,tex);
   radial(q,0,0,z,z,'#fee2a84a','#ffc87b17','#76330eab');
   q.save();q.beginPath();q.arc(0,0,z-10,0,TAU);q.setLineDash([6,6]);q.lineWidth=1.9;q.strokeStyle='#894624a8';q.stroke();q.restore();
   for(const a of [-1,1]){
    frond(q,a*77,70,a*1.58,7,.99);
    for(let i=0;i<4;i++)petal(q,a*68,80,a*(.3+i*.42),31-r()*13,12,'#baae60','#67532b')
   }
 }
 function rock(rad){
   frond(q,-.57*rad,.34*rad,-1.16,6,.83);frond(q,.66*rad,-rad*.43,.71,5,.62);
   const cs=[['#957664','#64483e','#3a2a27'],['#957a6c','#76615b','#443338'],['#b1947c','#887168','#554544']];
   for(let j=0;j<3;j++){
    const d=rad*[1,.81,.56][j],x=-3*j+3*r(),y=-j*rad*.28;
    const p=edge(x,y,d,7+(r()*3|0),.24);
    slab(p,grad(q,-d+x,-d+y,d+x,d+y,...cs[j]),'#392523','#c6a08399',6);
    q.save();rim(q,p);q.clip();q.globalAlpha=.85;
    for(let k=0;k<8;k++){const a=p[k%p.length];line(q,[a[0],a[1],a[0]*.91+3,a[1]+4,a[0]*.81,a[1]+4+r()*7],'#edc2903b',.86)}
    q.restore()
   }
   for(let i=0;i<5;i++){
     const a=r()*3,x=Math.cos(a)*(rad+3),y=Math.sin(a)*(rad+2),sz=r()*6+2;
     slab(edge(x,y,sz,6,.28),'#836758','#44312a','#c8a07d77',2)
   }
 }
 function sign(rad){
   q.save();q.translate(0,-rad-29);q.scale(1,1/Q);q.rotate(-.048);
   line(q,[-1,7,-1,26],'#442417',8);line(q,[-2,7,-2,25],'#a76835',4);
   slab([[-28,-13],[-5,-14],[17,-13],[28,-11],[29,7],[25,13],[-25,12],[-30,8]],
     grad(q,0,-13,0,13,'#ffd891','#dfa15f','#ba7138'),'#60351d','#efb369',3.3);
   for(let j of [-1,1]){
     disk(q,22*j,1,1.96,2.1,'#5e341f');disk(q,22*j-.2,.2,1.35,1.45,'#ffcb71');
     line(q,[11*j,-7,15*j,-6,26*j,-7],'#9755297a',.91);
     line(q,[10*j,8,16*j,7,23*j,8],'#80442069',.9);
   }
   q.restore()
 }
 // 脚下的碎金是氧化铜色的折纸薄片。高亮圆形和闪光只留给能拾取的金币。
 function gravel(z){
   const w=z.r?2*z.r:z.w,h=z.r?2*z.r:z.h;
   const x=z.r?-z.r:0,y=z.r?-z.r:0;
   const loose=seeded(z.x*131+z.y);
   const pts=[];
   if(z.r)pts.push(...edge(0,0,z.r,94,.035));
   else for(const [a,b,u,v] of [[0,0,w,0],[w,0,0,h],[w,h,-w,0],[0,h,0,-h]]){
     const n=Math.ceil((w+h)/30);
     for(let i=0;i<n;i++)pts.push([a+u*i/n+loose()*5-2,b+v*i/n+loose()*5-2])
   }
   slab(pts,grad(q,x,y,x+w,y+h,'#956336','#754729','#563021'),'#492515','#bd8249',2);
   q.save();rim(q,pts);q.clip();
   const colors=['#bb793b','#925c34','#ba8646','#d19a52','#a37140','#8a603e'];
   for(let i=0;i<w*h/690;i++){
     const x0=x+loose()*w,y0=y+loose()*h;
     for(let j=0;j<6;j++){
       const s=1.9+loose()*4.6,dy=s*(.25+loose()*.34);
       q.save();q.translate(x0+(loose()-.5)*51,y0+(loose()-.5)*49);q.rotate((loose()-.5)*2.8);
       const flake=[[-s,0],[.12*s,-dy],[s,.17*dy],[-.28*s,dy]];
       q.translate(.55,1.2);rim(q,flake);q.fillStyle='#361c1691';q.fill();
       q.translate(-.55,-1.2);rim(q,flake);q.fillStyle=colors[loose()*colors.length|0];q.fill();
       rim(q,[flake[0],flake[1],flake[2]]);q.fillStyle='#ffde923a';q.fill();
       q.restore()
     }
   }
   q.fillStyle=tex;q.globalAlpha=.55;q.fillRect(x,y,w,h);
   q.restore();
 }
 // 阴影的地表随地面投影，半透明菌盖仍由前景层绘制。
 function shadowPatch(z){
   const p=edge(0,0,z.r,36,.094);
   shade(q,1,5,z.r*1.27,z.r*1.23,.77);
   slab(p,grad(q,-z.r,-z.r,z.r,z.r,'#605673','#363454','#231f37'),'#231521','#9b86ad',4);
   const spores=seeded(z.x*137+z.y);
   q.save();rim(q,p);q.clip();
   radial(q,2,-2,z.r,z.r,'#182342b0','#25375972','#63679921');
   for(let j=0;j<35;j++){
     const a=j*2.399,rr=z.r-1-spores()*17;
     q.save();q.translate(Math.cos(a)*rr,Math.sin(a)*rr);q.rotate(a-1.6);
     for(const side of [-1,1]){
       petal(q,0,0,side*(.14+spores()),5+spores()*12,4+spores()*4,side<0?'#687cb0':'#6aa09e','#302947')
     }
     disk(q,spores()*13,-spores()*24,1.2,.9,'#a4f6e99a');
     q.restore()
   }
   q.restore();
   q.save();q.setLineDash([2,8]);q.lineWidth=1.5;q.strokeStyle='#b8f4ee91';
   q.beginPath();q.arc(0,0,z.r-8,0,TAU);q.stroke();q.restore();
   z.poly=p.map(([x,y])=>({x:x+z.x,y:y+z.y}));
   // One small atlas per grove. The stems, not the whole circle, define depth.
   const cap=c2(96*8,96*Math.ceil(z.shrooms.length/8));
   cap.scale(2,2);
   for(const [i,m] of z.shrooms.entries()){
     const x=m.x-z.x,y=m.y-z.y,s=m.s,hue=m.hue;
     radial(q,x,y-s*.72,s*2.3,s*1.8,hue?'#43d3c288':'#8875ee8a','#482b8100');
     const u=(i%8)*48,v=Math.floor(i/8)*48;
     cap.save();cap.translate(u+24,v+34);
     cap.scale(s,s);cap.rotate((spores()-.5)*.51);
     disk(cap,.06,.02,.37,.14,'#170c2988');
     line(cap,[0,0,-.08,-.7],'#95a2c6',.25);line(cap,[-.06,0,-.12,-.7],'#e8e1de',.12);
     disk(cap,0,-.62,.65,.16,hue?'#b8fdea':'#f0d1ff');
     for(let k=-2;k<=2;k++)line(cap,[0,-.74,.23*k,-.50-.017*k*k],'#57407980',.036);
     cap.beginPath();cap.moveTo(-.65,-.61);
     cap.bezierCurveTo(-.45,-1.41,.4,-1.55,.66,-.61);cap.quadraticCurveTo(0,-.74,-.65,-.61);
     cap.fillStyle=grad(cap,-.24,-1.21,.04,-.59,...(hue?['#c7ffea','#54bfbd','#286681']:['#f1daff','#ad94dc','#64479a']));cap.fill();
     cap.strokeStyle=hue?'#6dc8bd':'#b09bd9';cap.lineWidth=.043;cap.stroke();
     for(const [u,v,h] of [[-.23,-.91,.083],[.07,-1.06,.049],[.24,-.87,.059]])disk(cap,u,v,h,h*.85,'#fffceade');
     cap.restore()
     S.scenery.push({kind:'mushroom',z:m.y,x:m.x,r:36,zone:z,image:cap.canvas,u:u*2,v:v*2});
   }
 }
 function barricade([x,y,w,h]){
   q.save();q.translate(x,Y(y));q.scale(1,Q);
   const length=Math.max(w,h),breadth=Math.min(w,h),n=Math.ceil(length/28);
   slab([[0,0],[w,0],[w,h],[0,h]],'#52413d','#241717','#342421',5);
   for(let i=0;i<n;i++){
     const u=length*(i+.5)/n,v=breadth*(.44+r()*.12),size=breadth*(.53+r()*.13);
     const cx=w>h?u:v,cy=w>h?v:u;
     for(let j=0;j<2;j++){
       const ps=edge(cx-j*2,cy-j*6,size*(1-j*.32),7,.21);
       slab(ps,grad(q,cx-size,cy-size,cx+size,cy+size,j?'#a68774':'#786059',j?'#7d635b':'#67514e','#483438'),'#392326','#c3a48685',4)
     }
   }
   q.restore()
 }
 // 整座桥的板材、绳结只生成一次，承重时沿板缝分片偏移。
 function timber(z){
   const alongX=L.walls.some(([x,y,w,h])=>z.x+z.w/2>x&&z.x+z.w/2<x+w&&z.y-5>y&&z.y-5<y+h);
   const length=alongX?z.w:z.h,breadth=alongX?z.h:z.w;
   const n=Math.round((length+20)/13),step=(length+20)/n;
   const slat=seeded(z.x*211+z.y),board=c2(2*(length+20),2*(breadth+14));
   board.scale(2,2);board.translate(0,7);board.lineJoin=board.lineCap='round';
   q.save();q.translate(z.x,Y(z.y));q.scale(1,Q);
   if(!alongX){q.translate(breadth,0);q.rotate(Math.PI*.5)}
   shade(q,length*.5,breadth*.5+4,length*.86,breadth*.84,.84);
   q.fillStyle='#321916';q.fillRect(-10,1,length+20,breadth-2);
   for(let j=0;j<n;j++){
     const x=j*step,y=-3+slat()*3,v=breadth+slat()*3;
     const pts=[[x+.3,y+1],[x+step*.67,y],[x+step-.85,y+slat()*2],[x+step-.85,v],[x+.6,v+1]];
     board.save();board.translate(0,2.4);rim(board,pts);board.fillStyle='#45281b';board.fill();board.restore();
     rim(board,pts);
     board.fillStyle=grad(board,x,y,x+step,v,'#da9a56',j%3?'#ae7244':'#c8894d','#754129');board.fill();
     board.fillStyle=tex;board.fill();board.lineWidth=.8;board.strokeStyle='#e7ae6a';board.stroke();
     for(let i=0;i<5;i++){
       const u=x+2+slat()*(step-5),t=5+slat()*(breadth-33);
       line(board,[u,t,u-1,t+4,u+.7,t+11,u-.3,t+14+slat()*12],i%3?'#52261872':'#f9c5879c',.68)
     }
     if(j%3===0)disk(board,x+step*.43,v*.4,1.3,3.8,'#5e312080',.14)
   }
   for(const y of [5,breadth-5]){
     line(board,[0,y+1,length+20,y+1],'#492719',5.5);
     line(board,[0,y,length+20,y],'#d69854',3.3);
     for(let i=1;i<length+19;i+=4)line(board,[i-1,y-1.6,i+1,y+1.6],'#ffd187',1.22);
     for(let j=0;j<n;j++){
       const cx=(j+.5)*step;
       disk(board,cx,y,2.35,2.6,'#4e3020');disk(board,cx-.45,y-.58,1.58,1.52,'#bd8b63')
     }
     for(const x of [-7,length+7]){
       const dy=y<10?-4:breadth+4;
       disk(q,x+2,dy+3,7,6,'#341d18');disk(q,x,dy,6,5,'#936239');
       disk(q,x,dy-1,4,3.5,'#efb67e');disk(q,x,dy-1,2.5,2,'#986347');
       line(q,[x-4,dy,x,y,x+4,dy],'#512916',2)
     }
   }
   z.deck={c:board.canvas,n,step,length,breadth,alongX};
   q.restore()
 }
 // 熔岩静态层。把每段河床转到本地的水平轴，所有纸层沿同一条曲线裁切。
 function lava([x,y,w,h]){
   const vertical=h>w,n=vertical?h:w,b=vertical?w:h;
   const rng=seeded(x*577+y*139+63);
   const junction=L.walls.find(([a,c,d,e])=>!vertical&&a+d===x&&y>=c&&y+h<=c+e);
   const occupied=(s,u)=>L.walls.some(([a,c,d,e])=>{
     const X=x+(vertical?u:s),Z=y+(vertical?s:u);
     return X>=a&&Z>=c&&X<a+d&&Z<c+e
   });
   q.save();q.translate(x,Y(y));q.scale(1,Q);
   if(vertical)q.transform(0,1,1,0,0,0);
   q.save();q.shadowBlur=36;q.shadowColor='#ff6c229d';q.fillStyle='#b43813';q.fillRect(0,0,n,b);q.restore();
   q.save();q.beginPath();q.rect(0,0,n,b);q.clip();
   q.fillStyle=grad(q,0,0,0,b,'#501c20','#b2351a','#dc5519','#a73119','#5a1d1a');q.fillRect(0,0,n,b);
   const core=s=>b*.5+b*(.063*Math.sin(s*.022+y)+.036*Math.sin(s*.054+x));
   const layers=['#b43717','#d54b17','#ed661c','#ff922f','#ffbe55'];
   for(let j=0;j<layers.length;j++){
     const pts=[],width=b*[.375,.306,.223,.126,.041][j];
     for(const sign of [-1,1])for(let i=0,m=Math.ceil(n/12);i<=m;i++){
       const s=n*(sign<0?i/m:1-i/m);
       const side=sign*(width*(1+.2*Math.sin(s*.071+j*2)+.32*(rng()-.5)));
       pts.push([s,core(s)+side+Math.sin(j*4+s*.092)*3])
     }
     rim(q,pts);q.fillStyle=layers[j];q.fill();q.fillStyle=tex;q.fill();
     q.lineWidth=1.1;q.strokeStyle=j<2?'#ff8b2754':'#ffe39e69';q.stroke()
   }
   // 浮在岩浆上的短弧和分叉留下不规则的亮暗面，避开可拾取金币的圆形。
   for(let i=0;i<n/4;i++){
     const s=n*rng(),u=core(s)+(rng()-.5)*b*.76,len=4+26*rng(),slope=core(s+len)-core(s);
     const t=(rng()-.5)*8;
     rim(q,[[s,u],[s+len*.48,u+slope*.5+t],[s+len,u+slope],[s+len*.34,u+slope*.35+t+1+rng()*3]]);
     q.fillStyle=rng()>.57?'#ffea887a':'#98271849';q.fill()
   }
   q.restore();
   if(junction){
     // 汇流处保留主河的亮芯，支流逐层收进原有断面。
     for(let j=0;j<layers.length;j++){
       const pts=[],span=b*[.35,.305,.21,.115,.045][j];
       for(const side of [-1,1])for(let i=0;i<14;i++){
         const t=(side===1?13-i:i)/13;
         const s=lerp(-junction[2]*.49,47,t);
         const reach=Math.min(1,Math.sin(t*Math.PI)*2.1);
         pts.push([s,core(s)+side*span*reach*(.86+.25*rng())+Math.sin(7*t+j)*2])
       }
       rim(q,pts);q.fillStyle=layers[j];q.fill();q.fillStyle=tex;q.fill()
     }
   }
   for(const sign of [-1,1]){
     q.save();if(sign>0){q.translate(0,b);q.scale(1,-1)}
     // 悬崖侧壁深入岩浆，靠玩家的一侧贴着原碰撞线，只允许小碎屑溢出。
     const top=sign<0?0:b;
     let prev=0;
     while(prev<n){
       const len=Math.min(n-prev,13+24*rng()),a=prev;
       prev+=len;
       if(occupied(a+.3,top+sign)||occupied(prev-.3,top+sign))continue;
       const depth=(!vertical&&sign<0?14:7)+rng()*8,flaw=2+rng()*3;
       const cliff=[[a,-.7],[a+len,-.7],[a+len,depth*.62],[a+len*.68,depth],[a+len*.24,depth-flaw],[a,depth*.55]];
       rim(q,cliff);q.fillStyle=grad(q,0,0,0,depth,'#28141c','#561f1c','#c64218');q.fill();
       line(q,cliff.slice(2).flat(),'#f37329',1.5);
       for(let j=0;j<4;j++){
         const k=a+len*(.15+.2*j);
         line(q,[k,0,k+1,depth*.25,k-1,depth*(.4+rng()*.33)],j%2?'#30121ba9':'#ff793248',1.4)
       }
       const s=a+len*.45;
       const lip=[[a,-.4],[s,-2-rng()*3],[prev,0],[prev+1,2],[s+len*.1,5+rng()*4],[a-1,4]];
       rim(q,lip);q.fillStyle=grad(q,s,-4,s,9,'#895138','#442b29','#25171e');q.fill();
       q.fillStyle=tex;q.fill();line(q,[a,0,s+len*.1,2,prev,0],'#af70509c',.87);
       if(rng()<.45){
         const u=s+1,t=-4-rng()*5;
         rim(q,[[u-3,t],[u,t-2.5],[u+4,t-1],[u+2,t+3],[u-3,t+2]]);
         q.fillStyle='#452822';q.fill();line(q,[u-3,t,u,t-2.5,u+4,t-1],'#b3764d',1)
       }
     }
     q.restore()
   }
   q.restore()
 }
 for(const z of S.zones){
   q.save();q.translate(z.x,Y(z.y));q.scale(1,Q);
   if(z.t==='moss')moss(z.r);
   if(z.t==='gravel')gravel(z);
   if(z.t==='shadow')shadowPatch(z);
   q.restore()
 }
 for(const wall of L.walls)lava(wall);
 for(const z of S.zones)if(z.t==='bridge')timber(z);
 for(const rect of L.blocks){
   const [x,y,w,h]=rect;
   standing('wall',x+w/2,y+h/2,w+88,h*Q+88,()=>barricade(rect));
 }
 const N=L.nest;
 q.save();q.translate(N.x,Y(N.y));q.scale(1,Q);nest(N.r);
 q.lineWidth=2.6;q.strokeStyle='#c9e5aeaa';q.setLineDash([12,9]);
 q.beginPath();q.arc(0,0,N.r+10,0,TAU);q.stroke();q.restore();
 standing('sign',N.x,N.y-N.r-29+26/Q,100,108,()=>{
   q.save();q.translate(N.x,Y(N.y));q.scale(1,Q);sign(N.r);q.restore()
 });
 for(let [x,y,a] of S.L.rocks){
   q.save();q.translate(x,Y(y));q.scale(1,Q);shade(q,9,11,a*1.57,a*1.32,.81);q.restore();
   standing('rock',x,y,3*a+100,3*a+84,()=>{
     q.save();q.translate(x,Y(y));q.scale(1,Q);rock(a);q.restore()
   });
 }
 // 纸岩床固定于巢址，醒来后仍留在原地。碎金用菱形压片以区别可拾取的圆金币。
 for(const home of S.dragons){
   const k=home.scale/.5;
   q.save();q.translate(home.homeX,Y(home.homeY)+8*k);q.scale(k,k*Q);
   shade(q,1,16,153,124,.88);
   const pad=edge(0,0,95,24,.21).map(([x,y])=>[x*1.13,y*.97]);
   slab(pad,grad(q,-70,-75,66,100,'#907767','#584039','#33252b'),'#301d1c','#ac8871',5);
   for(let i=0;i<34;i++){
     const a=TAU*i/34,x=Math.cos(a)*91,y=Math.sin(a)*78;
     if(x>65&&y>5||y>52&&x>5)continue;
     q.save();q.translate(x,y);q.rotate(a);
     const v=12+r()*16;
     for(let j=0;j<(y<0?2:1);j++){
       const w=v*(1-j*.36);
       slab(edge(2-j*4,-3*j,w,7,.33),grad(q,-w,-w,w,w,j===1?'#ac9281':'#887168',j===1?'#806a5f':'#5f4c46','#493839'),'#33201c','#c2987590',3)
     }
     q.restore()
   }
   for(let i=0;i<48;i++){
     const a=i*2.39,x=(48+40*r())*Math.cos(a),y=(53+31*r())*Math.sin(a);
     if(y<-20&&i%3===0)continue;
     q.save();q.translate(x,y);q.rotate(.14+r()*1.14);
     const w=2+r()*4;
     slab([[0,-w],[w,0],[0,w*1.39],[-w,0]],grad(q,-w,-w,w,w,'#ffe199','#c38a51','#946239'),'#733d1b','#bd754e',1.8);
     q.restore()
   }
   for(const [x,y,a] of [[-96,14,-1.7],[-87,52,-2],[40,-78,.41],[75,-61,.91],[18,82,2.1],[-69,-61,-.58]]){
     frond(q,x,y,a,7,.77);frond(q,x,y,a+.53,6,.55)
   }
   q.restore();

 }
 return q.canvas
}




const varnish={coral:['#ff9664','#b83a30'],mint:['#9ed0a4','#376d58'],yellow:['#ffe987','#bb7121'],blue:['#a6ceff','#395e8c'],orange:['#ffbf6a','#cd5122']};
const tug=(v,k)=>Math.max(0,Math.min(1,v/k));
function text(q,x,y,msg,size=15,col='#fff1c8'){
 q.save();q.lineWidth=3.6;q.strokeStyle='#27151ad9';q.font='700 '+size+'px "Microsoft Yahei",sans-serif';
 q.textBaseline='middle';q.textAlign='center';q.strokeText(msg,x,y);q.fillStyle=col;q.fillText(msg,x,y);q.restore()
}
function pip(x,y,r,col,a){
 c.save();c.translate(x,y);c.rotate(a);c.fillStyle=col;c.beginPath();for(let i=0;i<8;i++){
 const h=r*(i%2?.28:1);c.lineTo(h*Math.cos(i*Math.PI/4),h*Math.sin(i*Math.PI/4))}c.closePath();c.fill();c.restore()
}
function badge(x,y,msg,col='#ffe6aa',size=13){
 c.save();c.font='700 '+size+'px "Microsoft Yahei",sans-serif';const w=c.measureText(msg).width+19;
 c.fillStyle='#2e1717e9';c.strokeStyle='#e3af6188';c.lineWidth=1;c.beginPath();c.roundRect(x-w*.5,y-size*.5-5,w,size+10,9);c.fill();c.stroke();text(c,x,y+.55,msg,size,col);c.restore()
}
const botTint=b=>b.data.id===3?'yellow':b.data.id===4?'blue':b.data.color;
// 在同一套纸面上裁出轮廓，缓存每种外形。红绿搭档保留原始轮廓和比例。
const skins=new Map();
function botSkin(data,tint){
 const shape=data.shape,key=shape+'-'+tint;
 const native=['coral','blue'].includes(tint)?'round':'square';
 if(!shape||shape===native)return IMG[tint];
 if(skins.has(key))return skins.get(key);
 const q=c2(240,240),col=varnish[tint],path=new Path2D();
 if(shape==='round')path.ellipse(120,126,99,104,0,0,TAU);
 else if(shape==='square')path.roundRect(24,27,192,201,40);
 else if(shape==='droplet'){
   path.moveTo(118,9);path.bezierCurveTo(101,10,19,82,19,146);
   path.bezierCurveTo(19,258,221,259,221,146);path.bezierCurveTo(221,82,136,9,118,9)
 }else{
   const pts=[[120,16],[209,67],[212,183],[120,232],[28,183],[31,67]];
   path.moveTo(75,41);pts.forEach(([x,y],i)=>path.arcTo(x,y,...pts[(i+1)%6],20))
 }
 path.closePath();
 for(const a of [-1,1]){
   disk(q,120+98*a,123,17,22,'#54291e');disk(q,120+98*a,121,15,20,grad(q,100,103,103,143,'#ffe598','#ac622a','#6e2d17'));
   disk(q,120+102*a,121,6,9,'#7f421e')
 }
 q.save();q.translate(0,8);q.fillStyle=col[1];q.fill(path);q.strokeStyle='#421d1c';q.lineWidth=4;q.stroke(path);q.restore();
 q.save();q.clip(path);q.fillStyle=col[1];q.fillRect(0,0,240,240);
 q.drawImage(IMG[tint],-49,-58,338,350);
 q.fillStyle=grad(q,0,18,0,235,'#fff5cd38','#ffffff00','#27121345');q.fillRect(0,0,240,240);
 q.lineWidth=9;q.strokeStyle='#ffdfa94a';q.stroke(path);
 q.translate(120,126);q.scale(.905,.91);q.translate(-120,-126);
 q.setLineDash([6,8]);q.lineWidth=2.1;q.strokeStyle='#ffd49299';q.stroke(path);q.restore();
 q.lineWidth=2;q.strokeStyle='#371412b0';q.stroke(path);
 skins.set(key,q.canvas);return q.canvas
}
function botPose(b){
 const down=b.state==='dizzy',walk=hyp(b.vx,b.vy)>15,carry=b.eggRef?.state==='carried';
 const lean=down?-.92:(walk?.071*Math.sin(b.phase):.016*Math.sin(b.phase))+clamp(b.vx*.00045,-.11,.11);
 const pop=b.pop||.01;
 const x=b.x,y=Y(b.y)-(down?10:19)-(down?0:b.hopZ||0);
 const waiting=!walk&&!down&&!carry;
 const eager=waiting&&b.data.personality==='eager';
 const yawn=waiting&&b.data.personality==='sleepy'?tug(Math.sin(b.phase*.43+b.ph)-.84,.16):0;
 const anxious=b.data.personality==='timid'&&!carry&&!down&&G.S?.anyAwake;
 return {x:x+(anxious?.76*Math.sin(G.S.t*34+b.ph):0),y:y+(anxious?2:0),down,walk,carry,pop,lean,b,eager,yawn};
}
function bot({x,y,down,walk,carry,pop,lean,b,eager=false,yawn=0}){
 const tint=botTint(b),col=varnish[tint],step=walk&&!down?Math.sin(b.phase):eager?Math.sin(b.phase*7)*.8:0,skin=botSkin(b.data,tint);
 c.save();c.translate(x,y);c.rotate(lean);c.scale(pop,pop);
 if(b.invuln>0)c.globalAlpha=.78+.21*Math.cos(23*b.invuln);
 for(let d of [-1,1]){
  const h=(skin===IMG[tint]?17:19)-d*step*2.7;
  disk(c,6*d+step*1.6,h,5.25,4.9,'#301819');disk(c,6*d+step*1.6,h-1,4.85,4,col[1])
 }
 const size=carry?37.6:40;
 c.drawImage(skin,-size/2,-size/2,size,size);
 for(let a of [-1,1]){
   c.save();c.translate(a*size*anchors[tint][0],size*anchors[tint][1]-1.37);
   if(b.data.personality==='eager'&&!down){
     line(c,[-3,-7+a*1.25,2.7,-7-a*1.25],'#4a1f18',1.64)
   }else if(b.data.personality==='timid'){
     line(c,[-2.8,-7.4-a*1.1,2.7,-7.4+a*1.1],'#341e21',1.72)
   }
   if(down){line(c,[-2,-2.8,2,2.3],'#371b16',1.8);line(c,[2,-2.8,-2,2.3],'#371b16',1.8)}
   else{
     const sleepy=b.data.personality==='sleepy'&&!carry;
     c.scale(1,(sleepy?.8:1)*(1-.68*yawn)*(1-clamp(Math.sin(b.blink*Math.PI/.14),0,1)*.92));
     disk(c,.14,.53,5.38,6.54,'#2c1216');disk(c,0,0,4.46,5.46,'#fff0c9');
     const u=b.lookX*(b.data.personality==='curious'&&!carry?1.86:1.48),v=b.lookY*1.77-.18;
     disk(c,u,v,2.83,3.33,'#211315');disk(c,u-.8,v-1,.78,.9,'#fff3ca');
   }c.restore()
 }
 if(yawn>.02){
   disk(c,0,10,1.9*yawn,2.8*yawn,'#381a18');
   disk(c,0,10+1.6*yawn,1.15*yawn,.72*yawn,'#db9470')
 }
 // 沿用原版，零件放在工坊的装备格里，机器人本体和头像不画零件。
 if(b.data.rarity==='rare'||b.data.rarity==='legendary')pip(0,-14,4,b.data.rarity==='rare'?'#d9faff':'#ffd165',0);
 c.restore();
 if(down)for(let k=0;k<3;k++){
   let a=G.S.t*5+k*TAU/3;pip(x+Math.cos(a)*15,y-24+Math.sin(a)*5,4.7,'#ffcb64',a)
 }
}
function transform(obj,x,y){
 const co=Math.cos(obj.lean),si=Math.sin(obj.lean),s=obj.pop||1;
 return [obj.x+s*(x*co-y*si),obj.y+s*(y*co+x*si)]
}
// 抬稳时以队员脚底为准。原型左右站位各距蛋心 15，肩膀在脚底上方 22，拳心高约 35。
// e.x / e.y 会在转向时滞后于队形。只对绘制位置做补偿，碰撞、判定、速度仍由原关卡控制。
function eggPose(e,bots){
 const size=({small:68,big:83,dragon:99,mother:116})[e.type],lean=(e.wobble||0)*.3;
 const crew=e.state==='carried'?e.crew.filter(b=>b.state!=='dizzy'&&b.eggRef===e).sort((a,b)=>a.x-b.x):[];
 const lift=e.lift||0;
 const reach=crew.length===2&&e.type==="small"?tug(lift-14,12):0;
 const poses=reach?crew.map(b=>bots?.find(p=>p.b===b)??botPose(b)):[];
 let baseX=e.x,baseY=Y(e.y)-lift;
 if(reach){
   const mx=(poses[0].x+poses[1].x)*.5;
   const sole=(poses[0].y+poses[1].y)*.5+19;
   const k=reach*reach*(3-2*reach);
   baseX=lerp(baseX,mx+clamp((baseX-mx)*.2,-1.7,1.7),k);
   baseY=lerp(baseY,sole-35.15,k);
   // 接手时两人可能还在合拢，给站姿留出少量伸缩，避免把手臂拉成长杆。
   const shoulderSpan=clamp(poses[1].x-poses[0].x,29.5,32.5);
   for(let i=0;i<2;i++){
     const p=poses[i];
     p.x=lerp(p.x,mx+(i-.5)*shoulderSpan,k);
     p.y=lerp(p.y,sole-19+clamp(p.y-sole+19,-1.7,1.7),k);
     p.lean*=1-.42*k;
   }
 }
 const f={x:baseX+Math.sin(lean)*size*anchors.bottom,y:baseY-Math.cos(lean)*size*anchors.bottom,lean,e,size,palms:[],behind:e.state==='idle'||(e.state==='carried'&&reach<.6)};
 for(let i=0;i<poses.length;i++){
   const p=poses[i],b=p.b,s=i?1:-1;
   for(const a of [-1,1]){
     const outer=a===s;
     const point=anchors.contacts[outer?1:0];
     const [sx,sy]=transform(p,a*11.2,outer?-6.65:-5.1);
     const [hx,hy]=transform(f,s*(point[0]*size-(outer?1.57:0)),point[1]*size+(outer?1.95:0));
     // 伸手阶段在壳面上显露手掌，避免起抬时手和蛋之间出现空隙。
     const w=tug(lift-14,8);
     f.palms.push({sx,sy,hx,hy,w,col:varnish[botTint(b)]})
   }
 }
 // 一至八人分配固定的托点。前排伸双手，侧排只露靠近壳的一只手。
 // 托点始终跟随队形槽位，不会因为转弯时两个人经过彼此而交换。
 if(!reach&&crew.length&&lift>14){
   const w=tug(lift-14,10),k=w*w*(3-2*w);
   const arr=crew.map(b=>bots.find(p=>p.b===b)).filter(p=>p?.b.carrySlot);
   if(!arr.length)return f;
   const n=arr.length,odd=n%2===1;
   const front=n<3?n:odd?3:2;
   const y0=Math.max(...arr.map(p=>p.b.carrySlot[1]));
   const mx=arr.reduce((v,p)=>v+p.x-p.b.carrySlot[0],0)/n;
   const sy0=arr.reduce((v,p)=>v+p.y+(y0-p.b.carrySlot[1])*Q,0)/n;
   f.x=lerp(f.x,mx,k);
   f.y=lerp(f.y,sy0-16.5-size*anchors.bottom,k);
   f.behind=w<.58;
   for(const p of arr){
     const [dx,dy]=p.b.carrySlot;
     const dyFront=y0-dy,s=Math.sign(dx)||1;
     const px=mx+dx,py=sy0-Q*dyFront;
     // 队员在障碍旁被挤开时不将身体强拉过墙。
     p.x+=clamp(px-p.x,-6,6)*k;
     p.y+=clamp(py-p.y,-6,6)*k;
     p.lean*=1-.48*k;
     const grip=(a,u,v)=>{
       const [sx,sy]=transform(p,a*10.4,-5.7);
       const [hx,hy]=transform(f,u*size,v*size);
       if(hyp(hx-sx,hy-sy)<=30)f.palms.push({sx,sy,hx,hy,w,col:varnish[botTint(p.b)]})
     };
     if(n===1){
       for(const a of [-1,1])grip(a,a*.108,.357)
     }else if(dyFront<6){
       if(front===2){
         grip(-s,s*.046,.371);grip(s,s*.147,.329)
       }else if(dx===0){
         for(const a of [-1,1])grip(a,a*.054,.37)
       }else{
         grip(-s,s*.151,.326);grip(s,s*.237,.263)
       }
     }else{
       const row=odd?(dyFront<35?0:1):(dyFront<20?0:dyFront<49?1:2);
       const [u,v]=odd?[[.296,.167],[.325,-.026]][row]:[[.237,.259],[.307,.111],[.321,-.074]][row];
       grip(-s,s*u,v)
     }
   }
 }
 return f;
}
function sleeves(f){
 for(const p of f.palms){
   const {sx,sy,hx,hy,w}=p;
   line(c,[sx,sy,hx,hy],'#38201b',4.88*w);
   line(c,[sx,sy,hx,hy],'#ffebc5',2.75*w);
 }
}

const eggFilter={big:'saturate(1.7) hue-rotate(7deg)',dragon:'hue-rotate(138deg) saturate(1.3)',mother:'hue-rotate(-32deg) saturate(1.6)'};
const shells={};
function shell(type) {
 if(type==='small')return IMG.egg;
 if(!shells[type]){
   const q=c2(IMG.egg.naturalWidth,IMG.egg.naturalHeight);
   q.filter=eggFilter[type];q.drawImage(IMG.egg,0,0);
   shells[type]=q.canvas;
 }
 return shells[type];
}
function drawEggField(f,t){
 const {e,x,y,size,lean}=f;
 if(e.state==='idle'){
   radial(c,x,y,60,67,'#ffbc4c43','#ffb54e24','#feb13300');
   pip(x-19,y-22,3.25+1.9*Math.sin(2.9*t), '#fff3bb',.25)
 }
 c.save();c.translate(x,y);c.rotate(lean);
 c.drawImage(shell(e.type),-size/2,-size/2,size,size);
 if(e.state==='hatching'&&G.S.hatching?.t>.45)line(c,[-13,-18,-6,-10,-10,-7,4,0,-1,5,8,11],'#462518',1.6);
 c.restore();
 for(const {hx,hy,col,w} of f.palms){
   disk(c,hx+.1,hy+.12,4.12*w,4.12*w,'#3b1a15');
   disk(c,hx,hy,3.48*w,3.48*w,grad(c,hx-2,hy-3,hx+2,hy+3,...col))
 }
}


const rigs=[];
const motherTint='hue-rotate(-15deg) saturate(1.28)';
let motherPose=null;
function prepare(S){
 MW=S.L.w;MH=TOP+S.L.h*Q;
 motherPose=null;
 for(const e of S.eggs)shell(e.type);
 for(let i=0;i<S.dragons.length;i++){
   rigs[i]??=PaperWyrm.create();
   rigs[i].reset(S.dragons[i],S.group)
 }
 return makeTerrain(S)
}
function advance(S,dt){
 for(let i=0;i<S.dragons.length;i++){
   const d=S.dragons[i],m=mouthPos(d),k=.5/d.scale;
   rigs[i].step(d,dt,S.group,{x:d.x+(m.x-d.x)*k,y:d.y+(m.y-d.y)*k})
 }
}
function restingPose(d,i){
 const b=rigs[i].state();
 if(d.mode!=='sleep'||d.attack||d.alert>=49||b.wake>0||b.age<1.65||
    b.watch>.004||b.walk>.01||Math.abs(b.turn)>.01||b.wing>.004||b.swipe)return -1;
 return Math.round(12+12*Math.sin(b.breathPhase));
}
function dragon(d,i,pose){
 const x=d.x,y=Y(d.y),drake=rigs[i],k=d.scale*2;
 c.save();c.translate(x,y);c.scale(k,k);
 if(pose>=0){
   // Same orthographic rig sampled at its original 704/500 scale.
   const side=IMG.sleepPoses.naturalWidth/5,w=side*500/704;
   const u=(pose%5)*side,v=Math.floor(pose/5)*side;
   if(d.type==='mother'){
     if(!motherPose)motherPose={q:c2(side,side),index:-1};
     if(motherPose.index!==pose){
       const q=motherPose.q;
       q.clearRect(0,0,side,side);q.filter=motherTint;
       q.drawImage(IMG.sleepPoses,u,v,side,side,0,0,side,side);
       motherPose.index=pose;
     }
     c.drawImage(motherPose.q.canvas,-w/2,-w/2,w,w)
   }else c.drawImage(IMG.sleepPoses,u,v,side,side,-w/2,-w/2,w,w);
   c.restore();return
 }
 if(d.type==='mother')c.filter=motherTint;
 drake.draw(c,0,0);
 c.filter='none';
 if(d.attack?.kind==='fire'){
   const b=drake.state(),[mx,my]=b.mouth;
   const glow=b.fire*(23+10*b.blast);
   if(glow>.1){
    c.globalCompositeOperation='lighter';c.globalAlpha=.6*b.fire;
    radial(c,mx,my,glow,glow,'#ffb541','#ff611670','#fc540000')
   }
 }
 c.restore()
}
function breathFlame(d,t){
 const a=d.attack;
 if(!a?.fired||a.kind!=='fire')return;
 const m=mouthPos(d),len=d.fireRange;
 c.save();c.translate(m.x,Y(m.y));c.scale(1,Q);c.rotate(a.ang);
 const speed=t*21;
 c.globalCompositeOperation='lighter';c.globalAlpha=.6;
 radial(c,len*.41,0,len*.63,len*.32,'#ff9126','#ff5e1959','#ef470200');
 c.globalCompositeOperation='source-over';c.globalAlpha=1;
 // 火舌限制在原攻击扇形内。风切让边缘的纸片错开，保留暖白色的焰心。
 for(let i of [-2,2,-1,1,0]){
   const k=i===0?1:Math.abs(i)===1?.83:.69;
   const L=len*k*(.935+.035*Math.sin(speed+3*i)+.021*Math.sin(speed*2.7+2*i));
   for(let j=0;j<3;j++){
     const l=L*[1,.81,.61][j],w=(.129-j*.032);
     const cols=[['#ffb148','#f67222','#da4219af'],['#fff1a1','#ffb438','#ff8d22db'],['#fff9cc','#ffe78a','#ffb538']][j];
     c.fillStyle=grad(c,0,0,l,0,...cols);
     c.beginPath();
     for(const side of [-1,1])for(let f=0;f<=22;f++){
       const u=(side===1?22-f:f)/22;
       const x=l*u,center=i*.085*x+.038*x*Math.sin(x*.058-speed+i)+.021*x*Math.cos(x*.113-speed*1.41);
       const radius=(4+2*x*w)*Math.sin(Math.PI*(.17+.83*u))*(.84+.16*Math.cos(x*.16-speed*2+side));
       c.lineTo(x,center+side*radius)
     }
     c.closePath();c.fill()
   }
 }
 c.restore()
}

let coinStamp;
function coin(o,t){
 const x=o.x,y=Y(o.y)-6+1.1*Math.sin(t*2+o.spin);
 if(!coinStamp){
   const saved=c;c=c2(84,84);c.scale(3,3);c.translate(14,14);
   shade(c,2,7,10,5,.75);disk(c,0,2,7.1,6,'#924421');disk(c,0,0,7.2,6.3,grad(c,-4,-6,2,6,'#fff1ae','#f3ad35','#c06920'));
   disk(c,0,0,5,4.4,'#aa541e');disk(c,0,.55,4.65,4.12,'#ffc156');pip(0,0,3.9,'#fff6b8',.22);
   coinStamp=c.canvas;c=saved;
 }
 c.drawImage(coinStamp,x-14,y-14,28,28);
 if(Math.sin(t*2.7+o.spin)>.82)pip(x-4,y-4,2.5,'#fff6b8',.23)
}
function formation(S){
 const bots=S.bots.map(botPose);
 const eggs=S.eggs.filter(e=>e.state!=='done').map(e=>eggPose(e,bots));
 // Height changes from hops, leaning or being stunned must never swap depth.
 bots.sort((a,b)=>a.b.y-b.b.y);
 return {bots,eggs};
}
// All depths are world coordinates on the floor, before the orthographic
// projection. A lifted egg and its crew form a single articulated object.
function depthQueue(S,visible){
 const {bots,eggs}=formation(S),list=[],crew=new Set();
 for(const obj of S.scenery)if(visible(obj.x,Y(obj.z),obj.r))list.push(obj);
 for(const g of S.gates)if(!g.open){
   const [x,y,w,h]=g.rect,z=y+h/2;
   if(visible(x+w/2,Y(z),Math.max(w,h)/2+38))list.push({kind:'gate',z,g});
 }
 for(let i=0;i<S.dragons.length;i++){
   const d=S.dragons[i],pose=restingPose(d,i);
   if(visible(d.x,Y(d.y),(pose<0?500:302)*d.scale+12))
     list.push({kind:'dragon',z:d.y+d.bodyOff,d,i,pose});
 }
 for(const f of eggs){
   const e=f.e;
   const team=e.state==='carried'&&f.palms.length
     ? bots.filter(p=>p.b.eggRef===e&&!p.down&&e.crew.includes(p.b)):null;
   if(team?.length){
     for(const p of team)crew.add(p);
     // Front feet are the support line. Never use the height of the raised shell.
     list.push({kind:'lift',z:team[team.length-1].b.y,team,f});
   }else if(visible(f.x,f.y,95))list.push({kind:'egg',z:e.y,f});
 }
 for(const p of bots)if(!crew.has(p)&&visible(p.x,p.y,51))list.push({kind:'bot',z:p.b.y,p});
 list.sort((a,b)=>a.z-b.z);
 return {list,bots,eggs}
}
function paintActors(S,t,visible,drawGate,lowMotion){
 const {list,bots,eggs}=depthQueue(S,visible);
 for(const a of S.coins)if(!a.taken&&visible(a.x,Y(a.y),19))coin(a,t);
 for(const p of bots)if(visible(p.x,Y(p.b.y),40)){
   shade(c,p.x+6,Y(p.b.y)+3,32,14,.62);shade(c,p.x,Y(p.b.y),20,7,.95)
 }
 for(const {e} of eggs)if(visible(e.x,Y(e.y),48)){
   shade(c,e.x+8,Y(e.y)+1,37,14,.62);if(e.lift<10)shade(c,e.x,Y(e.y),24,8,.95)
 }
 for(const o of list){
   switch(o.kind){
     case 'dragon': dragon(o.d,o.i,o.pose);break;
     case 'bot': bot(o.p);break;
     case 'gate': drawGate(o.g,t);break;
     case 'egg': drawEggField(o.f,t);break;
     case 'lift': {
       const {team,f}=o;
       if(f.behind){sleeves(f);drawEggField(f,t)}
       for(const p of team)bot(p);
       if(!f.behind){sleeves(f);drawEggField(f,t)}
       break;
     }
     case 'mushroom': {
       const z=o.zone;
       const clear=clamp((hyp(S.group.x-z.x,S.group.y-z.y)-z.r+15)/105,0,1);
       c.globalAlpha=(lowMotion ? .92 : .90+.09*Math.sin(t*1.6+z.x*.01))*(.32+.68*clear);
       c.drawImage(o.image,o.u,o.v,96,96,o.x-24,Y(o.z)-34*Q,48,48*Q);
       c.globalAlpha=1;
       break;
     }
     default:
       c.drawImage(o.image,o.left,o.top,o.width,o.height);
       if(o.kind==='sign')homeLettering(c,S.L.nest);
   }
 }
 // Damage effects and warning markers remain readable through foreground cover.
 for(const d of S.dragons)if(d.attack?.fired)breathFlame(d,t);
}
function particles(S,t){
 for(let p of S.particles){
   const a=tug(p.life,p.max),y=Y(p.y);c.save();c.globalAlpha=a;
   if(p.type==='zzz'){
     const d=p.source;
     if(d&&d.mode==='sleep'&&d.alert<78&&p.light===d.light)text(c,p.x-30,y-7,'Z',p.size,p.color);
   }else if(p.type==='shell'){
     c.translate(p.x,y);c.rotate(p.rot);const r=p.size;
     c.beginPath();c.moveTo(-.77*r,-.34*r);c.lineTo(-.32*r,-.12*r);
     c.lineTo(.18*r,-.56*r);c.lineTo(.61*r,-.22*r);
     c.quadraticCurveTo(.75*r,.52*r,-.44*r,.66*r);c.closePath();
     c.fillStyle=grad(c,0,-r,0,r,'#fff5dc',p.color,'#955535');c.fill();
     c.lineWidth=.85;c.strokeStyle='#713b2599';c.stroke()
   }else if(p.type==='note'){
     c.translate(p.x,y);c.rotate(.17*Math.sin(6*t+p.vx));
     disk(c,-2,3,4.2,3.2,'#3b2020',-.48);disk(c,-2,3,3.4,2.4,p.color,-.48);
     const stem=[.75,2,.75,-8,6,-5];
     line(c,stem,'#48271d',3.6);line(c,stem,p.color,1.9)
   }else if(p.type==='fire'){
     c.globalAlpha=a*.84;
     c.translate(p.x,y);c.rotate(Math.atan2(p.vy*Q,p.vx));
     const w=p.size*(.38+.28*(1-a));
     disk(c,0,0,w,.29*w,p.color);disk(c,.23*w,0,w*.45,w*.105,'#fff5b0')
   }
   else if(p.type==='star')pip(p.x,y,p.size*.87,p.color,p.rot);
   else disk(c,p.x,y,p.size,p.size,p.color);c.restore()
 }
 for(const tx of S.texts){
   c.save();c.globalAlpha=tug(tx.life,.5);
   // 金币从队伍上缘飘起，避开手掌、眼睛和蛋壳。
   const isCoin=tx.text.startsWith('+');
   const oy=isCoin?(S.carried.length?95:52):tx.text.length>3?58:20;
   let y=Y(tx.y)-oy;
   if(isCoin){
     for(const b of S.bots)if(Math.abs(b.x-tx.x)<37)y=Math.min(y,Y(b.y)-61);
     for(const e of S.carried)if(Math.abs(e.x-tx.x)<e.r+25)y=Math.min(y,Y(e.y)-e.r*2.7-51);
   }
   text(c,tx.x,Math.max(20,y),tx.text,14,tx.color);c.restore()
 }
}


// 结局用同一套窝、地表、角色与正交投影。相册画布独立于本关相机。
function familyScene(canvas,roster){
 const nest={x:265,y:135,r:110};
 const ground=makeTerrain({
   L:{...LEVELS[0],nest,rocks:[[34,99,36],[72,177,22],[495,59,25],[465,200,40]]},
   dragons:[],photo:true,zones:[{t:'moss',x:44,y:226,r:74},{t:'moss',x:482,y:127,r:71}]
 },530,312);
 const q=canvas.getContext('2d',{alpha:false}),width=480,height=254;
 const size=canvas.width/width,rand=seeded(roster.length+42);
 const points=Array.from({length:34},()=>[rand()*width,rand()*height,rand()*6.28,1+rand()*2.2]);
 const last=roster.length-1;
 const seats=[[-19,160],[19,160],[-57,157],[57,157],[-95,151],[95,151],[-132,142],[132,142],
   [-38,116],[38,116],[-77,111],[77,111],[0,118],[-39,198],[39,198],[-78,192],[78,192],[0,201]];
 // 旧存档可能曾经重复通关。拍照仍让所有伙伴入镜。
 if(roster.length>seats.length){
   const cols=Math.ceil(Math.sqrt(roster.length*2.45)),rows=Math.ceil(roster.length/cols);
   seats.length=0;
   for(let j=0;j<rows;j++){
     const n=Math.min(cols,roster.length-j*cols);
     for(let i=0;i<n;i++)seats.push([(i-(n-1)/2)*Math.min(37,355/cols),85+j*132/(rows-1)])
   }
   seats.sort((a,b)=>hyp(a[0],a[1]-153)-hyp(b[0],b[1]-153));
 }
 const relative=roster.length<=18?1:Math.min(1,350/Math.ceil(Math.sqrt(roster.length*2.45))/39);
 const ease=t=>t*t*(3-2*t);
 function draw(seconds){
   const t=Math.min(seconds,4.7),saved=c;c=q;
   try{
     q.setTransform(size,0,0,size,0,0);
     q.drawImage(ground,-25,-33,530,312);
     q.save();q.translate(-25,-33);homeLettering(q,nest);q.restore();
     radial(q,240,136,208,129,'#ffc25145','#df94321d','#72210b00');
     const actors=[];
     roster.forEach((data,i)=>{
       const [dx,dest]=seats[i],late=i===last&&i>1;
       const start=late?3.12:.25+2.32*(i-2)/Math.max(1,last-3);
       const u=i<2?1:tug(t-start,late?.79:.85);
       if(!u)return;
       const side=Math.sign(dx)||(i%2?1:-1),move=1-ease(u),jump=4*u*(1-u);
       const x=240+dx+(late?6:side*(272-Math.abs(dx)))*move;
       const y=dest+(late?74:36*Math.sin(i*12))*move+jump*(late?-15:6);
       const step=u<1?Math.abs(Math.sin(u*19))*3:0;
       const cheer=tug(t-3.91-Math.abs(dx)*.001,.41);
       const z=step+Math.sin(cheer*Math.PI)*(late?14:7)+jump*(late?10:1);
       const b={data,phase:t*22+i*.68,lookX:move?-side:Math.sin(i*7.7)*.21,lookY:move?-.3:-.2,
         blink:t<3.86?.14*tug((Math.sin(t*4.2+i*11)-.974)/.026,1):0};
       actors.push({x,y,z,lean:side*(move*.11-.028)+.025*Math.sin(t*3+i),walk:!!move,b})
     });
     actors.sort((a,b)=>a.y-b.y);
     q.lineCap=q.lineJoin='round';
     for(const a of actors)shade(q,a.x+2,a.y+18*relative,22*relative,9*relative,.73);
     for(const a of actors)bot({...a,y:a.y-a.z,pop:relative,down:false,carry:false});
     radial(q,240,137,313,189,'#150c1200','#14091100','#1d0c125c','#140813b8');
     for(const [x,y,theta,r] of points){
       const dy=(y+height-6*t)%height;
       if(Math.abs(x-240)<150&&dy>80&&dy<225)continue;
       pip(x+4*Math.sin(theta+t),dy,r*(.77+.34*Math.cos(3*t+theta)),'#ffe9a8',theta+.4*t)
     }
     if(t>4.24&&t<4.64){
       q.fillStyle='rgba(255,244,206,'+(.34*Math.pow(1-(t-4.24)/.4,2))+')';q.fillRect(0,0,width,height)
     }
   }finally{c=saved}
 }
 return draw
}

function portrait(b,t,options){
 const saved=c;c=options.ctx;
 c.save();
 const s=options.size/26;
 c.translate(c.canvas.width/2,c.canvas.height*.49);
 c.scale(s,s);
 bot({x:0,y:0,walk:false,down:false,pop:1,lean:0,carry:false,b});
 c.restore();c=saved
}
return {prepare,advance,formation,depthQueue,paintActors,particles,portrait,familyScene,homeLettering,Q,TOP,Y,get width(){return MW},get height(){return MH}}
})();
