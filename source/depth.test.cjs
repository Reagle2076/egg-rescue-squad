'use strict';
// node depth.test.cjs. Run the actual scene builder with a no-op canvas backend.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const noop=()=>{};
function canvas(){
 const t={width:0,height:0};
 const ctx=new Proxy({canvas:t,createImageData:()=>({data:[]}),
   createPattern:()=>({setTransform:noop}),createLinearGradient:()=>({addColorStop:noop}),
   createRadialGradient:()=>({addColorStop:noop})},{get:(target,k)=>target[k]??noop});
 t.getContext=()=>ctx;return t
}
const env=vm.createContext({
 assert,console,document:{createElement:canvas,getElementById:canvas},
 DOMMatrix:class { scale(){return this} },
 SFX:new Proxy({},{get:()=>noop}),Render:{prepareLevel:noop, screenToWorld:(x,y)=>({x,y})},
 showBanner:noop,bannerT:0,
 PaperWyrm:{create(){
   const state={age:3,wake:0,turn:0,wing:0,watch:0,walk:0,breathPhase:Math.PI/2};
   return {reset:noop,step:noop,state:()=>state}
 }}
});
for(const f of ['text','levels','game','art']){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'js',f+'.js'),'utf8'),env);
}
vm.runInContext(`
 Math.random=seeded(14);
 IMG.egg={naturalWidth:192,naturalHeight:192};
 G.phase='play';G.run=newRun();
 for(let i=0;i<5;i++){
   startLevel(i);
   const S=G.S,L=S.L;
   Art.prepare(S);
   const queue=(v=()=>true)=>Art.depthQueue(S,v).list;
   const items=queue(), group=k=>items.filter(o=>o.kind===k);
   assert.equal(group('rock').length,L.rocks.length);
   assert.equal(group('sign').length,1);
   assert.equal(group('wall').length,L.blocks.length);
   assert.equal(group('gate').length,L.gates.length);
   assert.equal(group('dragon').length,L.dragons.length);
   assert.equal(group('mushroom').length,S.zones.reduce((n,z)=>n+(z.shrooms?.length||0),0));
   assert.ok(items.every((a,j)=>Number.isFinite(a.z)&&(!j||a.z>=items[j-1].z)));
   assert.equal(queue(()=>false).length,0);
   for(const d of S.dragons){
     const get=()=>queue().find(o=>o.d===d).pose;
     assert.equal(get(),24);d.alert=75;assert.equal(get(),-1);
     d.alert=0;d.mode='awake';assert.equal(get(),-1);d.mode='sleep';
   }
   for(const g of S.gates){g.open=true;assert.ok(!queue().some(o=>o.g===g))}
   for(const kind of ['dragon','rock','sign','mushroom','egg']){
     const obj=group(kind)[0];if(!obj)continue;
     // Physical foot position wins even if the nearer bot is in midair.
     const [a,b]=S.bots;a.y=obj.z-1;b.y=obj.z+1;a.state='dizzy';b.hopZ=25;
     const order=queue(),at=order.findIndex(o=>o.kind===kind);
     assert.ok(order.findIndex(o=>o.p?.b===a)<at && order.findIndex(o=>o.p?.b===b)>at,kind);
     a.state='ok';b.hopZ=0;
   }
   const e=S.eggs[0];
   Object.assign(e,{crew:S.bots,state:'carried',lift:36});
   e.crew.forEach((b,j)=>Object.assign(b,{eggRef:e,x:e.x+30*j-15,y:e.y+5}));
   const holding=queue();
   assert.equal(holding.filter(o=>o.kind==='bot').length,0);
   const lift=holding.find(o=>o.kind==='lift');
   assert.equal(lift.f.palms.length,4);assert.equal(lift.z,e.y+5);
   console.log('Level',i+1,'depth, culling, sleep and carry checks passed');
 }
`,env);
