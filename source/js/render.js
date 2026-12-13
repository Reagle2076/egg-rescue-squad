'use strict';
// =============================================================
// 蛋蛋大盗 · 画面：剪纸洞穴风格
// =============================================================
const Render = (() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap');
  const mctx = mini.getContext('2d');
  let dpr = 1, W = 0, H = 0, scale = 1, viewX = 0, viewY = 0;
  let vignette = null, miniBg = null;
  const CORNER_R = 100;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    scale = clamp(Math.min(W / 1380, H / 820), 0.42, 1.7);
    // 暗角
    vignette = document.createElement('canvas');
    vignette.width = Math.max(1, W); vignette.height = Math.max(1, H);
    const v = vignette.getContext('2d');
    const gr = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    gr.addColorStop(0, 'rgba(12,8,16,0)');
    gr.addColorStop(1, 'rgba(12,8,16,0.48)');
    v.fillStyle = gr; v.fillRect(0, 0, W, H);
    if(G.S){track(G.S,0);draw()}
  }
  window.addEventListener('resize', resize);
  resize();

  const {Q,TOP,Y}=Art;
  let overview=false,ground=null;
  function screenToWorld(sx,sy){
    return {x:viewX+sx/scale,y:(viewY+sy/scale-TOP)/Q}
  }
  function worldToScreen(x,y){return {x:(x-viewX)*scale,y:(Y(y)-viewY)*scale}}
  function track(S,dt){
    if(!S)return;
    const g=S.group,a=S.cam;
    // 原型的移动预判和缓动在世界坐标下计算，正交投影仅在输入与绘制边界进行。
    a.x=lerp(a.x,g.x+.35*g.vx,Math.min(1,dt*4));
    a.y=lerp(a.y,g.y+.35*g.vy,Math.min(1,dt*4));
    const fit=Math.min(W/Art.width,H/Art.height);
    const base=clamp(Math.min(W/1380,H/820),.42,1.7);
    scale=overview?fit:Math.max(base,Math.min(1.7,W/Art.width,H/Art.height));
    if(!overview&&Math.min(W,H)<575)scale=Math.max(scale,Math.min(W/550,H/385));
    const vw=W/scale,vh=H/scale;
    viewX=Art.width<=vw?(Art.width-vw)/2:clamp(a.x-vw*.5,0,Art.width-vw);
    viewY=Art.height<=vh?(Art.height-vh)/2:clamp(Y(a.y)-vh*.53,0,Art.height-vh)
  }
  function switchLens(){
    if(!G.S||G.phase!=='play')return;
    overview=!overview;
    Input.press=null;Input.mouse.down=false;Input.mouse.inside=false;
    track(G.S,0);refreshLanguage()
  }
  function refreshLanguage(){
    const el=document.getElementById('btn-lens');
    el.setAttribute('aria-pressed',String(overview));
    el.title=LANG==='en'?(overview?'Follow squad (V)':'Show full map (V)'):(overview?'跟随队伍 (V)':'查看全图 (V)');
    el.setAttribute('aria-label',el.title);
    draw()
  }
  function prepareLevel(S){
    const L=S.L,N=L.nest;
    ground=null;
    ground=Art.prepare(S);
    track(S,0);

    // 小地图底图
    miniBg = document.createElement('canvas');
    const mw = 190, mh = Math.round(190 * L.h / L.w);
    mini.width = mw * 2; mini.height = mh * 2; mini.style.width = mw + 'px'; mini.style.height = mh + 'px';
    miniBg.width = mw * 2; miniBg.height = mh * 2;
    const m = miniBg.getContext('2d');
    const k = mw * 2 / L.w;
    m.fillStyle = '#1a141d'; m.fillRect(0, 0, mw * 2, mh * 2);
    m.fillStyle = '#3d3437';
    m.beginPath(); m.roundRect(WALL_M * k, WALL_M * k, (L.w - 2 * WALL_M) * k, (L.h - 2 * WALL_M) * k, CORNER_R * k); m.fill();
    for (const z of L.zones) {
      m.fillStyle = z.t === 'moss' ? '#4b6a44' : z.t === 'gravel' ? '#8a6a32' : z.t === 'shadow' ? '#3b2d55' : '#8a5e38';
      if (z.r) { m.beginPath(); m.arc(z.x * k, z.y * k, z.r * k, 0, TAU); m.fill(); }
      else m.fillRect(z.x * k, z.y * k, z.w * k, z.h * k);
    }
    m.fillStyle = '#d4521f';
    for (const w of L.walls) m.fillRect(w[0] * k, w[1] * k, w[2] * k, w[3] * k);
    m.fillStyle = '#8a8183';
    for (const w of L.blocks || []) m.fillRect(w[0] * k, w[1] * k, w[2] * k, w[3] * k);
    m.fillStyle = '#6f676a';
    for (const r2 of L.rocks) { m.beginPath(); m.arc(r2[0] * k, r2[1] * k, r2[2] * k, 0, TAU); m.fill(); }
    m.fillStyle = '#e9d7b0';
    m.beginPath(); m.arc(N.x * k, N.y * k, N.r * k, 0, TAU); m.fill();
    m.strokeStyle = '#6ee7b7'; m.lineWidth = 3; m.stroke();
  }
  function draw(){
    const S=G.S;
    if(!S||!ground)return;
    const t=S.t,k=dpr*scale;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#1c1012';ctx.fillRect(0,0,W,H);
    const shake=G.phase==='play'&&!lowMotion.matches?Math.min(S.shake,7):0;
    const sx=Math.sin(t*143)*shake*.5,sy=Math.sin(t*197)*shake*.5;
    ctx.setTransform(k,0,0,k,-viewX*k+sx*dpr,-viewY*k+sy*dpr);
    ctx.lineJoin='round';ctx.lineCap='round';
    // Clip the source as well as the destination on the larger maps.
    const left=Math.max(0,viewX-12),top=Math.max(0,viewY-12);
    const right=viewX+W/scale,bottom=viewY+H/scale;
    const width=Math.min(Art.width,right+12)-left,height=Math.min(Art.height,bottom+12)-top;
    const rx=ground.width/Art.width,ry=ground.height/Art.height;
    ctx.drawImage(ground,left*rx,top*ry,width*rx,height*ry,left,top,width,height);
    const visible=(x,y,r)=>x+r>=left&&x-r<=right+12&&y+r>=top&&y-r<=bottom+12;
    // 光圈、碰撞提示均使用原版的地图单位，角色使用纸雕正交坐标。
    ctx.save();ctx.translate(0,TOP);ctx.scale(1,Q);
    drawLava(S,t,visible);drawRubble(S);drawNestFx(S,t);
    for(const b of S.bats)if(visible(b.x,Y(b.y+30),b.detR+60))drawBatLight(b,t);
    drawHearing(S,t);drawRipples(S);drawTelegraphs(S,t);drawControl(S,t);
    ctx.restore();
    Art.paintActors(S,t,visible,drawGate,lowMotion.matches);
    ctx.save();ctx.translate(0,TOP);ctx.scale(1,Q);
    for(const b of S.bats)if(visible(b.x,Y(b.y),85))drawBat(b,t);
    drawBellFx(S,t);drawDragonUI(S,t);drawGroupUI(S,t);
    drawClawRim(S.mother?.attack);
    ctx.restore();
    Art.particles(S,t);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(S.anyAwake){
      const gr=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.29,W/2,H/2,Math.hypot(W,H)*.56);
      gr.addColorStop(0,'#e02f1d00');gr.addColorStop(1,'rgba(226,49,26,'+(.21+.05*Math.sin(t*6))+')');
      ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
    }
    ctx.drawImage(vignette,0,0,W,H);
    const eggLabels=drawEggHints(S);
    drawCursorHint(S,eggLabels);drawNestArrow(S,t);drawMinimap(S,t)
  }
  const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');

  function drawLava(S, t, visible) {
    if (!S.L.walls.length) return;
    if (!lowMotion.matches) {
      // 河床和炭化断面已经画在背景上。这里只让少数余烬从熔岩表面升起。
      ctx.save();
      for (const c of S.lavaCells) {
        if(!visible(c.x,Y(c.y),30))continue;
        const f = (t * .32 * c.sp + c.ph) % 1;
        const x = c.x + Math.sin(t * 1.3 + c.ph) * 4, y = c.y - 22 * f;
        ctx.globalAlpha = Math.sin(f * Math.PI) * .79;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1.2, y + 2.4 + c.r * .26);
        ctx.strokeStyle = '#ffb444'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .4, y + 1.4);
        ctx.strokeStyle = '#fff6b8'; ctx.lineWidth = 1.65; ctx.stroke();
      }
      ctx.restore();
    }
    for (const z of S.zones) {
      if (z.t !== 'bridge' || !z.deck || !visible(z.x+z.w/2,Y(z.y+z.h/2),Math.max(z.w,z.h)/2+12)) continue;
      const {c,n,step,length,breadth,alongX} = z.deck;
      let load = 0, center = 0;
      if (!lowMotion.matches) for (const robot of S.bots) {
        const x = robot.x - z.x, y = robot.y - z.y;
        const a = alongX ? x : y, b = alongX ? y : breadth - x;
        const weight = clamp(Math.min(a+12, length-a+12, b+8, breadth-b+8) / 12, 0, 1);
        load += weight;
        center += weight * a;
      }
      ctx.save(); ctx.translate(z.x, z.y);
      if (!alongX) { ctx.translate(breadth,0); ctx.rotate(Math.PI*.5); }
      const len = length + 20, h = breadth + 14;
      if (!load) ctx.drawImage(c,-10,-7,len,h);
      else {
        center /= load;
        const footsteps = Math.min(1,S.group.speed/100) * Math.sin(t*13);
        const sink = Math.min(1,load/3) * (2.9 + .72*footsteps);
        for (let j=0;j<n;j++) {
          const s = j*step, mid = s+step*.5;
          const sag = Math.sin(Math.PI*mid/len) * Math.exp(-Math.pow((mid-10-center)/39,2)) * sink;
          ctx.drawImage(c,2*s,0,2*step,c.height,s-10+(alongX?0:sag),-7+(alongX?sag:0),step,h);
        }
      }
      ctx.restore();
    }
  }

  function drawNestFx(S, t) {
    const N = S.L.nest;
    if (S.carried.length) {
      ctx.save();
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 40;
      ctx.strokeStyle = `rgba(110,231,183,${0.55 + Math.sin(t * 5) * 0.25})`; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(N.x,N.y,N.r+30,-Math.PI/2+.24,1.5*Math.PI-.24); ctx.stroke();
      ctx.restore();
    }
  }

  // 鼠标操控提示：机器人群周围的两圈（圈内踮脚 / 圈外冲刺）、目的地小旗
  function drawControl(S, t) {
    const g = S.group;
    if (S.over || G.phase !== 'play') return;
    const showRings = Input.mouse.inside || Input.mouse.down;
    if (showRings) {
      ctx.save();
      ctx.setLineDash([6, 10]); ctx.lineDashOffset = -t * 10;
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(159,211,255,0.32)';
      ctx.beginPath(); ctx.ellipse(g.x, g.y, SNEAK_R, SNEAK_R, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,140,90,0.28)';
      ctx.beginPath(); ctx.ellipse(g.x, g.y, DASH_R, DASH_R, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    if (g.target) {
      const col = g.tier === 'sneak' ? '#9fd3ff' : g.tier === 'dash' ? '#ff9a5c' : '#f6ead0';
      const x = g.target.x, y = g.target.y, bob = Math.sin(t * 6) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x, y + 2, 10, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30 + bob); ctx.stroke();
      ctx.fillStyle = col; ctx.strokeStyle = '#211821'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y - 30 + bob); ctx.lineTo(x + 18, y - 24 + bob); ctx.lineTo(x, y - 18 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // 鼠标旁边的小字：点这里会是踮脚 / 走 / 冲刺
  function drawCursorHint(S, eggLabels) {
    if (S.over || S.rescueEnd || G.phase !== 'play' || !Input.mouse.inside) return;
    const g = S.group;
    let tier;
    if (Input.mouse.down && g.target) tier = g.tier;
    else {
      const w = screenToWorld(Input.mouse.x, Input.mouse.y);
      const d = hyp(w.x - g.x, w.y - g.y);
      tier = d < SNEAK_R ? 'sneak' : d > DASH_R ? 'dash' : 'walk';
    }
    const txt = tier === 'sneak' ? T('world.sneak') : tier === 'dash' ? (g.stamina < 0.3 ? T('world.dashTired') : T('world.dash')) : T('world.walk');
    const col = tier === 'sneak' ? '#9fd3ff' : tier === 'dash' ? '#ff9a5c' : '#f6ead0';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(18,12,20,0.85)';
    // 避开伙伴的脸、蛋和体力闪电，让步态文字仍然靠近指针。
    const w=ctx.measureText(txt).width,mouse=Input.mouse;
    const boxes=S.bots.map(b=>[worldToScreen(b.x,b.y),23,46,6]);
    for(const e of S.eggs)if(e.state!=='done')boxes.push([worldToScreen(e.x,e.y),e.r+6,e.r*2.7+e.lift,2]);
    boxes.push([worldToScreen(g.x,g.y),49,0,42]);
    const choices=[[16,18],[-16-w,18],[18,-20],[-18-w,-20],[46,28],[-46-w,28],[12,56],[12,-70]];
    const spot=choices.map(([dx,dy])=>[mouse.x+dx,mouse.y+dy]).find(([x,y])=>
      x>4&&x+w<W-4&&y>12&&y<H-12&&
      eggLabels.every(b=>x>b.x+b.half+4||x+w<b.x-b.half-4||Math.abs(y-b.y)>25)&&
      boxes.every(([p,r,h,b])=>
        x>p.x+r*scale+4||x+w<p.x-r*scale-4||y+12<p.y-h*scale||y-12>p.y+b*scale));
    if(!spot)return;
    const [hx,hy]=spot;ctx.strokeText(txt,hx,hy);
    ctx.fillStyle = col; ctx.fillText(txt,hx,hy);
  }
  // 标签按屏幕像素排版，切全图时保持字号。仅在接近或指向蛋时出现。
  function drawEggHints(S) {
    if(G.phase!=='play'||S.over||S.rescueEnd)return [];
    const spare=squadPower()-carriedWeight(),g=S.group,mouse=Input.mouse;
    const used=[];
    for(const e of S.eggs){
      if(e.state!=='idle')continue;
      const p=worldToScreen(e.x,e.y),h=e.r*2.52*scale;
      const hover=mouse.inside&&hyp(p.x-mouse.x,p.y-h*.48-mouse.y)<Math.max(28,h*.57);
      const dist=hyp(g.x-e.x,g.y-e.y);
      if(!hover&&(dist>=360||S.anyAwake))continue;
      const can=spare>=e.weight;
      const info=LANG==='en'
        ? (can?(S.carried.length?'Can add this egg':'Ready to lift'):'Need '+(e.weight-spare)+' more')
        : (can?(S.carried.length?'可一起抬':'可抬'):'差 '+(e.weight-spare)+' 力');
      const msg=RARITY[e.rarity].name+' · '+e.weight+(LANG==='en'?' Strength · ':' 力 · ')+info;
      ctx.save();ctx.font='bold 13px "Microsoft YaHei",sans-serif';
      const width=Math.min(ctx.measureText(msg).width+22,Math.max(28,W-16)),half=width/2;
      if(p.x<-5||p.x>W+5||p.y<0||p.y-h>H){ctx.restore();continue}
      const x=clamp(p.x,half+8,W-half-8);
      const y=[p.y+24,p.y-h-21].find(y=>y>17&&y<H-18&&
        used.every(b=>Math.abs(x-b.x)>half+b.half||Math.abs(y-b.y)>31)&&
        !S.bots.some(b=>{
          const z=worldToScreen(b.x,b.y);
          return Math.abs(x-z.x)<half+21*scale&&Math.abs(z.y-19*scale-y)<17+21*scale
        }));
      if(y!=null){
        used.push({x,y,half});ctx.globalAlpha=hover?1:clamp((360-dist)/50,0,1);
        ctx.beginPath();ctx.roundRect(x-half,y-13,width,26,10);
        ctx.fillStyle=can?'#223c32f7':'#59291df7';ctx.fill();
        ctx.strokeStyle=can?'#a6d6a5':'#eda175';ctx.lineWidth=1;ctx.stroke();
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=can?'#ddffca':'#ffe1bd';ctx.fillText(msg,x,y+.5,width-22)
      }
      ctx.restore()
    }
    return used
  }

  function drawBellFx(S, t) {
    if (S.bellFx <= 0) return;
    const k = 1 - S.bellFx / 1.6;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const kk = clamp(k * 1.3 - i * 0.18, 0, 1);
      if (kk <= 0) continue;
      ctx.strokeStyle = `rgba(255,226,140,${0.55 * (1 - kk)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(S.bellX, S.bellY, 40 + kk * 520, (40 + kk * 520), 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHearing(S, t) {
    const g = S.group;
    for (const d of S.dragons) {
      if (d.mode !== 'sleep') continue;
      const dl = hyp(d.x - g.x, d.y - g.y);
      const vis = clamp(1 - (dl - d.hearR) / 260, 0, 1);
      if (vis <= 0) continue;
      const c = alertColor(d.alert);
      ctx.save();
      ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 12;
      ctx.strokeStyle = c; ctx.globalAlpha = 0.28 * vis; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.hearR, 0, TAU); ctx.stroke();
      const r0 = 140 + 120 * d.scale;
      ctx.globalAlpha = 0.18 * vis; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.arc(d.x, d.y, r0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
  function alertColor(a) { return a < 55 ? '#5ad69d' : a < 80 ? '#f9d95c' : '#f25c66'; }

  function drawRipples(S) {
    for (const r of S.ripples) {
      const a = r.life / r.max;
      ctx.strokeStyle = r.bat ? `rgba(242,92,102,${a * 0.8})` : `rgba(246,234,208,${a * 0.45})`;
      ctx.lineWidth = r.bat ? 4 : 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r, 0, 0, TAU); ctx.stroke();
    }
  }

  function drawTelegraphs(S, t) {
    for (const d of S.dragons) {
      const a = d.attack;
      if (!a) continue;
      if (a.kind === 'fire' && a.t < 0.65) {
        const m = mouthPosR(d), len = d.fireRange, half = 0.34, k = a.t / 0.65;
        ctx.save();
        ctx.fillStyle = `rgba(255,90,40,${0.1 + k * 0.22})`;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.arc(m.x, m.y, len, a.ang - half, a.ang + half); ctx.closePath(); ctx.fill();
        ctx.setLineDash([8, 8]); ctx.strokeStyle = `rgba(255,140,80,${0.4 + k * 0.5})`; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
      } else if (a.kind === 'swipe' && !a.done) {
        const k = Math.min(1, a.t / 0.8);
        ctx.save();
        ctx.fillStyle = `rgba(242,60,60,${0.14 + k * 0.25})`;
        ctx.beginPath(); ctx.ellipse(a.x, a.y, a.r, a.r, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ff5b5b'; ctx.lineWidth = 4; ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,230,230,0.8)';
        ctx.beginPath(); ctx.ellipse(a.x, a.y, a.r * (1 - k), a.r * (1 - k), 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
  }
  // 红圈铺在地面，最外沿和收束刻度留在前景，避免龙头把预警盖住。
  function drawClawRim(a) {
    if(a?.kind!=='swipe')return;
    const k=clamp(a.t/.8,0,1),release=clamp((a.t-.8)/.35,0,1);
    ctx.save();ctx.translate(a.x,a.y);
    ctx.globalAlpha=a.done?1-release:.88;
    const r=a.r+(a.done?release*30:0);
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);
    ctx.strokeStyle='#5e1715';ctx.lineWidth=6;ctx.stroke();
    ctx.strokeStyle=a.done?'#ffe098':'#ff6551';ctx.lineWidth=3.5;ctx.stroke();
    ctx.strokeStyle='#fff0c8';ctx.lineWidth=3;
    if(!a.done){
      ctx.beginPath();ctx.arc(0,0,r-5,-Math.PI/2,-Math.PI/2+TAU*k);ctx.stroke();
    }
    for(let i=0;i<8;i++){
      ctx.rotate(TAU/8);
      const n=a.done?r+8:r+14-9*k;
      ctx.beginPath();ctx.moveTo(-5,n+6);ctx.lineTo(0,n);ctx.lineTo(5,n+6);
      ctx.strokeStyle='#622218';ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle='#ffdf98';ctx.lineWidth=2.4;ctx.stroke()
    }
    ctx.restore()
  }

  function mouthPosR(d) { return mouthPos(d); }

  function hexPath(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }

  function drawRubble(S) {
    for (const g of S.gates) {
      if (g.open) {
        for (const r of g.rubble || []) {
          ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
          ctx.fillStyle = '#6f676a'; ctx.strokeStyle = 'rgba(30,24,28,0.6)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(-r.s, 0); ctx.lineTo(-r.s * 0.3, -r.s * 0.7); ctx.lineTo(r.s * 0.8, -r.s * 0.3); ctx.lineTo(r.s * 0.5, r.s * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  function gateImage(w,h){
    const c=document.createElement('canvas'),x=20,y=20;
    c.width=(w+40)*2;c.height=(h+40)*2;
    const q=c.getContext('2d');q.scale(2,2);
    q.lineJoin=q.lineCap='round';
    q.shadowColor = 'rgba(0,0,0,0.55)'; q.shadowBlur = 18; q.shadowOffsetY = 8;
    q.fillStyle = '#857868';
    q.beginPath(); q.roundRect(x - 3, y - 3, w + 6, h + 6, 8); q.fill();
    q.shadowColor = 'transparent';
    q.strokeStyle = '#2a2024'; q.lineWidth = 3; q.stroke();
    // 砖缝
    q.strokeStyle = 'rgba(42,32,36,0.45)'; q.lineWidth = 2;
    q.beginPath();
    if (w >= h) { for (let k = 1; k < 4; k++) { q.moveTo(x + w * k / 4, y); q.lineTo(x + w * k / 4, y + h); } q.moveTo(x, y + h / 2); q.lineTo(x + w, y + h / 2); }
    else { for (let k = 1; k < 4; k++) { q.moveTo(x, y + h * k / 4); q.lineTo(x + w, y + h * k / 4); } q.moveTo(x + w / 2, y); q.lineTo(x + w / 2, y + h); }
    q.stroke();
    return c;
  }
  function drawGate(g,t){
    const [x,y,w,h]=g.rect;
    const sh=g.prog>0?Math.sin(t*55)*2.5*Math.min(1,g.prog*2):0;
    ctx.save();ctx.translate(sh,TOP);ctx.scale(1,Q);
    g.image??=gateImage(w,h);
    ctx.drawImage(g.image,x-20,y-20,w+40,h+40);
    // 力气牌
    const cx = x + w / 2, cy = y + h / 2, ok = squadPower() >= g.power;
    ctx.fillStyle = ok ? '#2f6b4f' : '#6a2f2f';
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#f6ead0'; ctx.lineWidth = 2.5; ctx.stroke();
    if (g.prog > 0) {
      ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, 25, -Math.PI / 2, -Math.PI / 2 + TAU * g.prog); ctx.stroke();
    }
    ctx.fillStyle = '#f6ead0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.fillText(String(g.power), cx, cy - 3);
    ctx.font = LANG==='en'?'bold 11px Arial, sans-serif':'bold 9px "Microsoft YaHei", sans-serif';
    ctx.fillText(T('world.gatePower'), cx, cy + 9, 26);
    ctx.restore();
  }

  function pill(x, y, text, bgc, fg, size = 12) {
    ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    const tw = ctx.measureText(text).width + 14;
    ctx.fillStyle = bgc; ctx.strokeStyle = 'rgba(20,14,22,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - size * 0.8, tw, size * 1.6, size * 0.8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }
  function label(x, y, text, col, size = 14) {
    ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(18,12,20,0.85)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = col; ctx.fillText(text, x, y);
  }
  function drawBatLight(b, t) {
    // 琥珀色巡逻灯和青紫色菌盖分开。光圈使用判定的真实半径，前缘的亮弧指向下一段航线。
    const ly=b.y+30, r=b.detR, lit=b.cd<=0&&r>1;
    const fy=b.y-28+(lowMotion.matches?0:Math.sin(t*3+b.flap*.1)*3);
    const lamp=b.x+(lowMotion.matches?0:Math.sin(t*5+b.x*.007)*2.5);
    ctx.save();
    if(lit){
      const gr=ctx.createRadialGradient(b.x,ly,0,b.x,ly,r);
      gr.addColorStop(0,'#ffd57b50');gr.addColorStop(.8,'#ffb54118');gr.addColorStop(1,'#ffa64430');
      ctx.fillStyle=gr;ctx.beginPath();ctx.arc(b.x,ly,r,0,TAU);ctx.fill();
      ctx.beginPath();ctx.moveTo(lamp,fy+21);ctx.lineTo(b.x-r*.67,ly);
      ctx.quadraticCurveTo(b.x,ly+r*.57,b.x+r*.67,ly);ctx.closePath();
      const beam=ctx.createLinearGradient(0,fy+21,0,ly+r*.3);
      beam.addColorStop(0,'#ffd6744d');beam.addColorStop(1,'#ffcf6500');ctx.fillStyle=beam;ctx.fill();
      ctx.beginPath();ctx.arc(b.x,ly,r,0,TAU);
      ctx.strokeStyle='#321e206e';ctx.lineWidth=3.4;ctx.stroke();
      ctx.setLineDash([6,6]);ctx.strokeStyle='#ffd481bf';ctx.lineWidth=1.65;ctx.stroke();ctx.setLineDash([]);
      const next=b.path[b.loop?(b.seg+1)%b.path.length:b.seg+b.dir];
      const a=Math.atan2(next[1]-b.y,next[0]-b.x);
      ctx.beginPath();ctx.arc(b.x,ly,r,a-.24,a+.24);
      ctx.lineWidth=3;ctx.strokeStyle='#ffe0a2';ctx.stroke()
    }
    ctx.fillStyle='#160f1e62';ctx.beginPath();ctx.ellipse(b.x,ly,14,5,0,0,TAU);ctx.fill();
    ctx.restore();
  }

  function drawBat(b,t) {
    const lit=b.cd<=0&&b.detR>1,alarm=b.alarm>0;
    const flap=lowMotion.matches?.36:Math.sin(b.flap);
    const fy=b.y-28+(lowMotion.matches?0:Math.sin(t*3+b.flap*.1)*3);
    const lamp=b.x+(lowMotion.matches?0:Math.sin(t*5+b.x*.007)*2.5);
    ctx.save();
    ctx.translate(b.x,fy);
    const wing=ctx.createLinearGradient(0,-17,0,9);
    wing.addColorStop(0,'#936571');wing.addColorStop(.45,'#54384d');wing.addColorStop(1,'#261e35');
    for(const s of [-1,1]){
      ctx.save();ctx.scale(s,1);
      const tip=-6-11*flap,span=32-3*flap*flap;
      ctx.beginPath();ctx.moveTo(4,-3);
      ctx.quadraticCurveTo(14,tip-10,span,tip);
      ctx.quadraticCurveTo(24,tip+3,23,tip*.36+4);
      ctx.quadraticCurveTo(19,tip*.34-1,15,tip*.23+7);
      ctx.quadraticCurveTo(11,2,6,6);
      ctx.closePath();ctx.fillStyle=wing;ctx.fill();ctx.lineWidth=1.45;ctx.strokeStyle='#221424';ctx.stroke();
      ctx.beginPath();ctx.moveTo(4,-3);ctx.quadraticCurveTo(14,tip-10,span,tip);
      ctx.lineWidth=1.25;ctx.strokeStyle='#e1a664';ctx.stroke();
      ctx.beginPath();ctx.moveTo(23,tip*.36+3);ctx.lineTo(15,tip*.74-3.1);ctx.lineTo(15,tip*.23+6);
      ctx.strokeStyle='#b7847d';ctx.lineWidth=.85;ctx.stroke();
      ctx.beginPath();ctx.moveTo(4,-5);ctx.lineTo(9,-15);ctx.lineTo(9,0);
      ctx.fillStyle='#482c40';ctx.fill();ctx.strokeStyle='#201422';ctx.stroke();
      ctx.restore()
    }
    const body=ctx.createLinearGradient(-5,-9,4,9);
    body.addColorStop(0,'#946475');body.addColorStop(.5,'#48283d');body.addColorStop(1,'#211926');
    ctx.fillStyle=body;ctx.strokeStyle='#20121c';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.ellipse(0,0,9,10,0,0,TAU);ctx.fill();ctx.stroke();
    ctx.fillStyle=alarm?'#ff774d':'#ffe399';
    for(const x of [-3.6,3.6]){ctx.beginPath();ctx.ellipse(x,-1,1.8,2.4,0,0,TAU);ctx.fill()}
    const dx=lamp-b.x;
    ctx.strokeStyle='#713d25';ctx.lineWidth=1.9;ctx.beginPath();ctx.moveTo(0,9);ctx.lineTo(dx,16);ctx.stroke();
    ctx.translate(dx,19);
    if(lit||alarm){
      const glow=ctx.createRadialGradient(0,0,1,0,0,17);
      glow.addColorStop(0,alarm?'#ff6830a8':'#ffd157a8');glow.addColorStop(1,'#ed803c00');
      ctx.fillStyle=glow;ctx.fillRect(-17,-17,34,34)
    }
    ctx.fillStyle=alarm?'#ff6d40':lit?'#ffe18a':'#695042';
    ctx.fillRect(-4,-5,8,10);ctx.strokeStyle='#66321d';ctx.lineWidth=1.4;ctx.strokeRect(-4,-5,8,10);
    ctx.fillStyle=lit||alarm?'#fff5b8':'#9c7854';ctx.fillRect(-2,-3,2,6);
    ctx.fillStyle='#b06b36';ctx.fillRect(-5,-6,10,2);ctx.fillRect(-5,4,10,2);
    ctx.restore();
    if(alarm)label(b.x,fy-26,T('world.batShriek'),'#ff7a7a',15);
  }

  function drawDragonUI(S, tt) {
    const g = S.group;
    for (const d of S.dragons) {
      const top = d.mode === 'sleep' ? d.y - 518 * d.scale * 0.51 : d.y - 603 * d.scale * 0.53;
      const dl = hyp(d.x - g.x, d.y - g.y);
      if (d.mode === 'sleep') {
        if (d.alert > 2 || dl < d.hearR + 150) {
          const bw = 100, x = d.x - bw / 2, y = top - 6;
          ctx.fillStyle = 'rgba(20,14,24,0.85)'; ctx.strokeStyle = '#c9a35a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(x - 3, y - 3, bw + 6, 14, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = alertColor(d.alert);
          ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, bw * d.alert / 100), 8, 4); ctx.fill();
          if (d.label) label(d.x, y - 14, d.label + (d.cycle ? ' · ' + T(d.light ? 'world.lightSleep' : 'world.deepSleep') : ''), d.type === 'mother' ? '#ffb86b' : '#ffd0d4', 13);
          else if (d.cycle) label(d.x, y - 14, T(d.light ? 'world.lightSleep' : 'world.deepSleep'), d.light ? '#ffd166' : '#9fd3ff', 13);
        }
        if (d.alert >= 55) bubble(d.x - 626 * d.scale * 0.22, top + 20, d.alert >= 80 ? '!?' : '?', d.alert >= 80 ? '#f25c66' : '#f9d95c', tt);
      } else if (d.mode === 'awake') {
        if (d.roarT > 0) bubble(d.x, top, T('world.roar'), '#f25c66', tt);
        else if (!d.visible) bubble(d.x, top, '?', '#f9d95c', tt);
        if (d.drowsy > 0) label(d.x, top - 30, T('world.drowsy'), '#9fd3ff', 14);
        if (d.type === 'mother') label(d.x, top - 8, T('world.mother'), '#ffb86b', 15);
      } else if (d.mode === 'return') {
        label(d.x, top, T('world.yawn'), '#cfc3e8', 14);
      }
    }
  }

  function bubble(x, y, text, col, t) {
    const s = 1 + Math.sin(t * 8) * 0.06;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.font = 'bold 22px "Microsoft YaHei", sans-serif';
    const w = Math.max(36, ctx.measureText(text).width + 18);
    ctx.fillStyle = '#f6ead0'; ctx.strokeStyle = '#211821'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-w / 2, -18, w, 34, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 15); ctx.lineTo(0, 26); ctx.lineTo(6, 15); ctx.fill();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle=col==='#f9d95c'?'#9c500c':'#af291e';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function drawGroupUI(S, tt) {
    const g = S.group;
    for (const b of S.bots) {
      if (b.path && b.state !== 'dizzy' && !b.eggRef && hyp(b.x - g.x, b.y - g.y) > 110) label(b.x, b.y - 52, T('world.waitForMe'), '#ffd84a', 13);
    }
    // v6：头顶不再画护盾层数的小六边形（底部「护盾 n/n」小牌子里有）
    if (S.shieldFx > 0) {
      const k = 1 - S.shieldFx / 0.7;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      hexPath(g.x, g.y - 16, 70 + k * 70);
      ctx.fillStyle = 'rgba(159,211,255,0.18)'; ctx.fill();
      ctx.strokeStyle = '#9fd3ff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
    }
    if (g.stamina < g.maxStam - 0.01) {
      let bottom = g.y;
      for (const b of S.bots) if (b.state !== 'dizzy' && b.y > bottom) bottom = b.y;
      const w = 56, x = g.x - w / 2, y = bottom + 16;
      const col = g.stamina < 0.3 ? '#f25c66' : '#ff9a5c';
      ctx.fillStyle = 'rgba(20,14,24,0.75)'; ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w * g.stamina / g.maxStam, 4);
      // 条子左边的小闪电：告诉玩家这是冲刺体力
      const bx = x - 9, by = y + 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx + 1.5, by - 7); ctx.lineTo(bx - 4, by + 1); ctx.lineTo(bx - 0.5, by + 1);
      ctx.lineTo(bx - 1.5, by + 7); ctx.lineTo(bx + 4, by - 1); ctx.lineTo(bx + 0.5, by - 1);
      ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = 2.5; ctx.strokeStyle = '#140e18'; ctx.stroke();
      ctx.fillStyle = col; ctx.fill();
      ctx.restore();
    }
  }

  function drawNestArrow(S, t) {
    if (!S.carried.length) return;
    const N = S.L.nest, p = worldToScreen(N.x, N.y);
    const m = 46;
    if (p.x > m && p.x < W - m && p.y > m && p.y < H - m) return;
    const cx = W / 2, cy = H / 2, dx = p.x - cx, dy = p.y - cy;
    const k = Math.min((W / 2 - m) / Math.abs(dx || 1), (H / 2 - m) / Math.abs(dy || 1));
    const x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx);
    ctx.save(); ctx.translate(x, y);
    const pu = 1 + Math.sin(t * 6) * 0.08; ctx.scale(pu, pu);
    ctx.fillStyle = 'rgba(20,14,24,0.85)'; ctx.strokeStyle = '#6ee7b7'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.rotate(a);
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(22, -9); ctx.lineTo(22, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e9fff5'; ctx.font = LANG==='en'?'bold 12px Arial, sans-serif':'bold 15px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(T('world.home'), x, y + 1, 35);
  }

  function drawMinimap(S, t) {
    if (!miniBg || overview) return;
    const L = S.L, k = mini.width / L.w;
    mctx.drawImage(miniBg, 0, 0);
    for (const e of S.eggs) {
      if (e.state !== 'idle') continue;
      mctx.fillStyle = EGG_TYPES[e.type].dot;
      mctx.beginPath(); mctx.arc(e.x * k, e.y * k, e.type === 'small' ? 4 : e.type === 'big' ? 5.5 : 7, 0, TAU); mctx.fill();
      mctx.strokeStyle = '#1a141d'; mctx.lineWidth = 1.5; mctx.stroke();
    }
    for (const g of S.gates) {
      if (g.open) continue;
      mctx.fillStyle = squadPower() >= g.power ? '#6ee7b7' : '#c9a35a';
      mctx.fillRect(g.rect[0] * k, g.rect[1] * k, Math.max(3, g.rect[2] * k), Math.max(3, g.rect[3] * k));
    }
    for (const b of S.bots) if (b.state === 'dizzy') { mctx.fillStyle = '#ffd84a'; mctx.fillRect(b.x * k - 2, b.y * k - 2, 4, 4); }
    for (const d of S.dragons) {
      mctx.fillStyle = d.mode === 'awake' ? '#ff4d5e' : d.mode === 'return' ? '#c9a0ff' : alertColor(d.alert);
      const r = (d.type === 'mother' ? 11 : 8) + (d.mode === 'awake' ? Math.sin(t * 10) * 2 : 0);
      mctx.beginPath(); mctx.arc(d.x * k, d.y * k, r, 0, TAU); mctx.fill();
      mctx.strokeStyle = '#120c16'; mctx.lineWidth = 2; mctx.stroke();
    }
    for (const b of S.bats) { mctx.fillStyle = '#b98cff'; mctx.beginPath(); mctx.arc(b.x * k, b.y * k, 3.5, 0, TAU); mctx.fill(); }
    for (const b of S.bots) if (b.state !== 'dizzy') { mctx.fillStyle = '#f6ead0'; mctx.fillRect(b.x * k - 1.5, b.y * k - 1.5, 3, 3); }
    const g = S.group;
    mctx.fillStyle = '#fff'; mctx.strokeStyle = '#f25c66'; mctx.lineWidth = 2.5;
    mctx.beginPath(); mctx.arc(g.x * k, g.y * k, 5.5, 0, TAU); mctx.fill(); mctx.stroke();
    if (g.target) { mctx.fillStyle = '#ffd84a'; mctx.beginPath(); mctx.arc(g.target.x * k, g.target.y * k, 3.5, 0, TAU); mctx.fill(); }
    mctx.strokeStyle = 'rgba(246,234,208,0.6)'; mctx.lineWidth = 2;
    mctx.strokeRect(viewX * k, (viewY-TOP)*k/Q, (W / scale) * k, (H / scale) * k/Q);
  }

  return {resize,draw,prepareLevel,screenToWorld,worldToScreen,drawBot:Art.portrait,track,switchLens,refreshLanguage,full:()=>overview,get scale(){return scale}};
})();
