'use strict';
// node carry.test.cjs  用同一块空地重复检查一人到八人的接手和掉头，不计入通关成绩。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const noop = () => {};
const env = vm.createContext({
  assert, console, document:{getElementById:()=>({getContext:noop})},
  SFX:new Proxy({},{get:()=>noop}), Render:{prepareLevel:noop, screenToWorld:(x,y)=>({x,y})},
  showBanner:noop, bannerT:0,
});
for(const file of ['text','levels','game','art']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'js',file+'.js'),'utf8'),env);
}
vm.runInContext(`
for(let n=1;n<=8;n++){
  Math.random=seeded(10);
  G.run=newRun();G.phase='play';
  while(G.run.robots.length<n)G.run.robots.push(makeRobotData('legendary',G.run));
  G.run.robots.length=n;
  startLevel(4);
  const S=G.S,type=n<=2?'small':n<=3?'big':n<=5?'dragon':'mother';
  const e=Object.assign(S.eggs[0],{type,weight:EGG_TYPES[type].weight,r:EGG_TYPES[type].r,x:690,y:1250});
  S.eggs=[e];S.dragons=[];S.bats=[];S.mother=null;
  for(const b of S.bots){b.x+=400;b.y-=70}
  S.group.x=690;S.group.y=1250;
  for(let i=0;i<e.weight-n;i++)S.bots[i].data.parts.push('arm');
  for(let i=0;i<100;i++)update(1/60);
  let min=Infinity,max=0;
  for(let i=0;i<360;i++){
    if(i%90===0)Input.press={x:i%180===0?875:690,y:i%180===0?1150:1250};
    update(1/60);
    assert.ok(e.lift>=24,'托举中断');
    const {bots,eggs}=Art.formation(S);
    const palms=eggs[0].palms;
    assert.equal(e.crew.length,n);
    assert.equal(palms.length,n+(n<3?n:n%2?3:2));
    for(const b of bots)assert.ok(palms.some(p=>hyp(p.sx-b.x,p.sy-b.y)<14),'手臂未连接');
    for(const p of palms){
      max=Math.max(max,hyp(p.hx-p.sx,p.hy-p.sy));
      for(const q of palms)if(p!==q)min=Math.min(min,hyp(p.hx-q.hx,p.hy-q.hy));
    }
  }
  assert.ok(min>=8.2&&max<=30,'手掌挤在一起或过度伸展');
  console.log(n+' 人托举通过，最近拳距 '+min.toFixed(2)+'，最长手臂 '+max.toFixed(2));
}
`,env);
