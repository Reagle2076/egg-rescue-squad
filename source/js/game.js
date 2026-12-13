'use strict';
// =============================================================
// 蛋蛋大盗 v4 · 核心玩法
// 没有队长：玩家用鼠标指挥整群机器人（group 是这群的中心点）
// =============================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
const rand = (a, b) => a + Math.random() * (b - a);
const WALL_M = 46;               // 洞壁厚度
const SNEAK_R = 170, DASH_R = 420; // 点击距离：近 = 踮脚，远 = 冲刺
const BASE_SPD = 175;

// ---------------- 图片 ----------------
const IMG = {};
const SHAPES = ['round', 'square', 'droplet', 'hexagon'];
const COLORS = ['coral', 'mint', 'yellow', 'blue', 'orange'];

function loadImages(onProgress) {
  const names=['floor','egg','sleepPoses',...COLORS];
  let done=0;
  return Promise.all(names.map(async n=>{
    const im=IMG[n]=new Image();
    im.src=media[n]; await im.decode(); onProgress(++done/names.length);
  }));
}

// ---------------- 存档（跨关保留的军团）----------------
function pickName(used) {
  // 共用原来的名字池与存档字段，切换语言不会改变伙伴身份或使已用名字再次出现。
  const pool = TEXT.zh.names.filter(n => !used.has(n));
  return pool.length ? pool[Math.random() * pool.length | 0] : TEXT.zh.nameFallback.replace('{n}', used.size + 1);
}
function botName(data) {
  const name = data.name;
  if (LANG === 'zh') return name;
  const index = TEXT.zh.names.indexOf(name);
  if (index >= 0) return TEXT[LANG].names[index];
  const serial = /^小(\d+)$/.exec(name);
  return serial ? T('nameFallback', { n: serial[1] }) : name;
}
function makeRobotData(rarity, run, usedNames) {
  const used = usedNames || new Set(run.robots.map(r => r.name));
  const name = pickName(used);
  used.add(name);
  return {
    id: run.nextId++, name, rarity,
    shape: SHAPES[Math.random() * 4 | 0], color: COLORS[Math.random() * 5 | 0],
    personality: PERSONALITY_ORDER[Math.random() * 4 | 0], parts: [],
  };
}
function newRun() {
  const run = { v: 4, coins: 0, robots: [], inventory: { arm: 0, pad: 0, shield: 0, bell: 0 },
    best: [0, 0, 0, 0, 0], bestTime: [0, 0, 0, 0, 0], playTime: 0, level: 0, wakesTotal: 0, nextId: 1 };
  run.robots.push(makeRobotData('normal', run));
  run.robots.push(makeRobotData('normal', run));
  Object.assign(run.robots[0],{shape:'round',color:'coral',personality:'curious'});
  Object.assign(run.robots[1],{shape:'square',color:'mint',personality:'timid'});
  return run;
}
const G = { phase: 'loading', levelIndex: 0, run: newRun(), seenHints: new Set(), S: null };

function saveGame() {
  try { localStorage.setItem('eh4_paper_adventure_1', JSON.stringify({ run: G.run, hints: [...G.seenHints] })); } catch (e) { }
}
// 蛋按关卡配置中的顺序编号，与搬回来的先后、后续掉落位置无关。
function eggId(level, index) { return level.id + '-' + index; }
function restoreEggIds(run) {
  // 旧存档只记入队顺序与稀有度。跳过两位初始伙伴，按已过关卡和稀有度
  // 匹配最早入队的成员。旧版重玩多出的伙伴及其装备照常保留。
  const rescued = run.robots.slice(2);
  const known = new Set(rescued.map(r => r.eggId));
  for (const level of LEVELS.slice(0, run.level)) {
    level.eggs.forEach(([type], index) => {
      const id = eggId(level, index);
      if (known.has(id)) return;
      const robot = rescued.find(r => !r.eggId && r.rarity === EGG_TYPES[type].rarity);
      if (robot) robot.eggId = id;
    });
  }
}
function loadGame() {
  try {
    const raw = localStorage.getItem('eh4_paper_adventure_1');
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !d.run || d.run.v !== 4 || !Array.isArray(d.run.robots)) return null;
    restoreEggIds(d.run);
    return d;
  } catch (e) { return null; }
}

const Input = { mouse: { down: false, x: 0, y: 0, inside: false }, press: null };
const ZONE_NOISE = { moss: 0.45, gravel: 2.1, bridge: 1.8, shadow: 0.35 };

// ---------------- 工具 ----------------
function inZone(z, x, y) {
  if (z.r) return hyp(x - z.x, y - z.y) < z.r;
  return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
}
function zoneInfo(x, y) {
  const info = { m: 1, hidden: false, gravel: false, bridge: false, moss: false };
  for (const z of G.S.zones) {
    if (!inZone(z, x, y)) continue;
    info.m *= ZONE_NOISE[z.t] || 1;
    if (z.t === 'shadow') info.hidden = true;
    else info[z.t] = true;
  }
  return info;
}
function pushOutRect(e, r, w) {
  const [x, y, ww, hh] = w;
  const cx = clamp(e.x, x, x + ww), cy = clamp(e.y, y, y + hh);
  const dx = e.x - cx, dy = e.y - cy, d = hyp(dx, dy);
  if (d >= r) return false;
  if (d > 0.0001) { e.x = cx + dx / d * r; e.y = cy + dy / d * r; }
  else {
    const l = e.x - x, rr = x + ww - e.x, t = e.y - y, b = y + hh - e.y;
    const m = Math.min(l, rr, t, b);
    if (m === l) e.x = x - r; else if (m === rr) e.x = x + ww + r; else if (m === t) e.y = y - r; else e.y = y + hh + r;
  }
  return true;
}
function collide(e, r) {
  const S = G.S, L = S.L;
  for (const k of L.rocks) {
    const dx = e.x - k[0], dy = e.y - k[1], d = hyp(dx, dy), m = k[2] + r;
    if (d < m && d > 0.001) { e.x = k[0] + dx / d * m; e.y = k[1] + dy / d * m; }
  }
  for (const d of S.dragons) {
    if (d.mode !== 'sleep') continue;
    const cy = d.y + d.bodyOff;
    const dx = e.x - d.x, dy = e.y - cy, dd = hyp(dx, dy), m = d.bodyR + r;
    if (dd < m && dd > 0.001) { e.x = d.x + dx / dd * m; e.y = cy + dy / dd * m; }
  }
  for (const w of L.walls) pushOutRect(e, r, w);
  for (const w of L.blocks) pushOutRect(e, r, w);
  for (const g of S.gates) if (!g.open) pushOutRect(e, r, g.rect);
  e.x = clamp(e.x, WALL_M + r, L.w - WALL_M - r);
  e.y = clamp(e.y, WALL_M + r, L.h - WALL_M - r);
  // 圆角洞壁
  const R = 100, x0 = WALL_M + R, y0 = WALL_M + R, x1 = L.w - WALL_M - R, y1 = L.h - WALL_M - R;
  const cx = e.x < x0 ? x0 : e.x > x1 ? x1 : null, cy = e.y < y0 ? y0 : e.y > y1 ? y1 : null;
  if (cx !== null && cy !== null) {
    const dx = e.x - cx, dy = e.y - cy, d = hyp(dx, dy);
    if (d > R - r) { e.x = cx + dx / d * (R - r); e.y = cy + dy / d * (R - r); }
  }
}
function blockedAt(x, y, r) {
  const S = G.S, L = S.L;
  for (const k of L.rocks) if (hyp(x - k[0], y - k[1]) < k[2] + r) return true;
  for (const d of S.dragons) if (d.mode === 'sleep' && hyp(x - d.x, y - d.y - d.bodyOff) < d.bodyR + r) return true;
  const inR = w => x > w[0] - r && x < w[0] + w[2] + r && y > w[1] - r && y < w[1] + w[3] + r;
  for (const w of L.walls) if (inR(w)) return true;
  for (const w of L.blocks) if (inR(w)) return true;
  for (const g of S.gates) if (!g.open && inR(g.rect)) return true;
  return x < WALL_M + r || y < WALL_M + r || x > L.w - WALL_M - r || y > L.h - WALL_M - r;
}

// ---------------- 实体 ----------------
function makeBot(data, x, y) {
  return {
    data, x, y, vx: 0, vy: 0, state: 'ok', dizzyT: 0, invuln: 0, phase: Math.random() * TAU,
    blinkT: rand(1, 4), blink: 0, lookX: 1, lookY: 0, glanceT: rand(1, 3), pop: 1, hopZ: 0, hop: null, farT: 0,
    target: [x, y], ph: Math.random() * TAU, eggRef: null, slot: null,
    path: null, pi: 0, pathT: 0, chaseCheck: Math.random() * 0.3, stuckN: 0, lastD: null, forceChase: false,
  };
}
function botPower(b) { let p = 1; for (const q of b.data.parts) if (q === 'arm') p++; return p; }
function makeDragon(def, L) {
  const scale = def.scale || 0.55;
  return {
    x: def.x, y: def.y, homeX: def.x, homeY: def.y, scale,
    hear: def.hear || 1, hearR: def.hearR || 540, type: def.type || 'normal', get label() { return def.label ? T('dragonLabel.' + def.label) : ''; },
    cycle: !!L.cycles, cyc: Math.random() * 7, light: false,
    mode: 'sleep', alert: 0, cue55: false, cue80: false,
    facing: -1, awakeT: 0, roarT: 0, fireCD: 0, attack: null, lastX: def.x, lastY: def.y,
    visible: false, drowsy: 0, moving: false, bob: 0, zzzT: Math.random(), heard: 0,
    bodyR: 626 * scale * 0.3, bodyOff: 518 * scale * 0.06,
    fireRange: 230 + 100 * scale, speed: L.dragonSpeed || 135,
  };
}

// ---------------- 开始关卡 ----------------
function startLevel(i) {
  const L = LEVELS[i];
  G.levelIndex = i;
  const N = L.nest;
  const S = {
    L, t: 0, timeLeft: L.time, timeMax: L.time, par: L.par,
    delivered: 0, wakes: 0, coinsGot: 0, over: false, rescueEnd: null, endDelay: null, parMissed: false, warned30: false, warnTick: 11,
    nextId: G.run.nextId, // 等本关成功后才一起保存，失败重开不消耗伙伴编号。
    group: { x: N.x, y: N.y, vx: 0, vy: 0, dirX: 1, dirY: 0, sdir: 0, tier: 'walk', mode: 'idle', target: null,
             stamina: 2.2, maxStam: 2.2, dashing: false, regenWait: 0, speed: 0, stuckT: 0, side: 1 },
    bots: [], eggs: [], dragons: [], bats: [], coins: [], particles: [], ripples: [], texts: [],
    zones: L.zones, carried: [], hatching: null, hatchQueue: [],
    emission: 0, emitSmooth: 0, hidden: false, inNest: true, zinfo: null,
    shake: 0, stepT: 0, shields: 0, shieldFx: 0, bellCD: 4, bellFx: 0, bellX: 0, bellY: 0, contactCD: 0,
    gates: (L.gates || []).map(g => ({ rect: [g.x, g.y, g.w, g.h], power: g.power, open: false, prog: 0, warnT: 0 })),
    maxAlert: 0, anyAwake: false, mother: null, knockedTotal: 0, stats: null,
    slotSig: '', slotT: -9, cam: { x: N.x, y: N.y },
  };
  G.S = S;
  G.run.robots.forEach((d, k) => {
    const a = k / Math.max(1, G.run.robots.length) * TAU;
    S.bots.push(makeBot(d, N.x + Math.cos(a) * 30, N.y + Math.sin(a) * 26));
  });
  for (const [type, x, y] of L.eggs) {
    const ET = EGG_TYPES[type];
    S.eggs.push({ id: eggId(L, S.eggs.length), type, x, y, homeX: x, homeY: y, vx: 0, vy: 0, state: 'idle', wobble: 0, warnT: 0, lift: 0,
      get name() { return ET.name; }, weight: ET.weight, rarity: ET.rarity, r: ET.r, tx: x, ty: y, crew: [] });
  }
  for (const d of L.dragons) {
    const dr = makeDragon(d, L);
    S.dragons.push(dr);
    if (dr.type === 'mother') { S.mother = dr; dr.cycle = false; }
  }
  for (const b of L.bats) {
    S.bats.push({ path: b.path, loop: !!b.loop, speed: b.speed || 75, seg: 0, dir: 1, x: b.path[0][0], y: b.path[0][1], cd: 0, alarm: 0, flap: Math.random() * TAU, detR: 90 });
  }
  for (const c of L.coins) {
    const e = { x: c[0], y: c[1], v: c[2] || 1, taken: false, spin: Math.random() * TAU };
    collide(e, 12);
    S.coins.push(e);
  }
  // 蘑菇丛装饰
  S.zones.forEach((z, zi) => {
    if (z.t !== 'shadow') return;
    const r = seeded(100 + zi * 7 + i * 31);
    z.shrooms = [];
    const n2 = 9 + (z.r / 12 | 0);
    for (let k = 0; k < n2; k++) {
      const a = r() * TAU, rr = z.r * (0.55 + r() * 0.5);
      z.shrooms.push({ x: z.x + Math.cos(a) * rr, y: z.y + Math.sin(a) * rr * 0.85, s: 7 + r() * 11, hue: r() < 0.5 ? 0 : 1, ph: r() * TAU });
    }
    z.shrooms.sort((a, b) => a.y - b.y);
  });
  // 熔岩气泡
  S.lavaCells = [];
  const rr = seeded(900 + i);
  for (const w of L.walls) {
    const n3 = Math.max(4, (w[2] * w[3]) / 5000 | 0);
    for (let k = 0; k < n3; k++) S.lavaCells.push({ x: w[0] + rr() * w[2], y: w[1] + rr() * w[3], r: 6 + rr() * 16, ph: rr() * TAU, sp: 0.6 + rr() * 1.4 });
  }
  const st = refreshStats();
  S.shields = st.shields;
  buildNav(); // 关卡加载时就算好寻路格子，开始玩时不卡
  Render.prepareLevel(S);
  updateFormation(0, BASE_SPD);
  for (const b of S.bots) { b.x = b.target[0]; b.y = b.target[1]; collide(b, 13); }
  SFX.setMode('calm'); SFX.setDawn(false);
}

// 当前清醒的机器人统计
function refreshStats() {
  const S = G.S;
  let count = 0, power = 0, pads = 0, shields = 0, bells = 0;
  for (const b of S.bots) {
    if (b.state === 'dizzy') continue;
    count++; power++;
    for (const p of b.data.parts) { if (p === 'arm') power++; else if (p === 'pad') pads++; else if (p === 'shield') shields++; else if (p === 'bell') bells++; }
  }
  S.stats = { count, power, pads, shields, bells, hush: Math.max(0.5, Math.pow(0.92, pads)) };
  return S.stats;
}
function squadCount() { return G.S.stats ? G.S.stats.count : 0; }
function squadPower() { return G.S.stats ? G.S.stats.power : 0; }
function carriedWeight() { let w = 0; for (const e of G.S.carried) w += e.weight; return w; }

// ---------------- 粒子 ----------------
function addParticle(p) { const P = G.S.particles; if (P.length < 600) P.push(Object.assign({ life: 1, max: 1, vx: 0, vy: 0, rot: 0, vr: 0, g: 0 }, p)); }
function spawnStars(x, y, n, colors) {
  const cs = colors || ['#ffd84a', '#ff7a5c', '#6ee7b7', '#7cc4ff', '#f6ead0'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = rand(90, 300);
    addParticle({ type: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, g: 380, life: rand(0.8, 1.5), max: 1.5, size: rand(5, 10), color: cs[i % cs.length], rot: Math.random() * TAU, vr: rand(-8, 8) });
  }
}
function spawnDust(x, y, n = 6, col = 'rgba(190,170,150,0.5)') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = rand(20, 80);
    addParticle({ type: 'dust', x: x + rand(-8, 8), y: y + rand(-4, 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - 15, life: rand(0.4, 0.8), max: 0.8, size: rand(4, 9), color: col });
  }
}
function floatText(x, y, text, color = '#ffe28a') { G.S.texts.push({ x, y, text, color, life: 1.4 }); }

function hint(key, text, dur = 4.5) {
  if (G.seenHints.has(key)) return;
  if (showBanner(text, dur)!==false) G.seenHints.add(key);
}

// 噪音爆发（蝙蝠、掉蛋、推门）
function noiseBurst(x, y, amt, radius) {
  for (const d of G.S.dragons) {
    if (d.mode !== 'sleep') continue;
    const dd = hyp(d.x - x, d.y - y);
    if (dd > radius) continue;
    d.alert = Math.min(100, d.alert + amt * (1 - 0.6 * dd / radius) * d.hear);
  }
}

// =============================================================
// 主更新
// =============================================================
function update(dt) {
  const S = G.S, L = S.L, g = S.group;
  if (S.over) return;
  S.t += dt;
  if (!S.rescueEnd) {
    S.timeLeft -= dt;
    // 消除 1/60 累加误差。恰好在限时帧内入窝有效，越过限时则不能再移动。
    const whole = Math.round(S.timeLeft);
    if (Math.abs(S.timeLeft - whole) < 1e-8) S.timeLeft = whole;
    if (S.timeLeft < 0) { S.timeLeft = 0; finishLevel(false); return; }
  }
  S.shake = Math.max(0, S.shake - dt * 30);
  if (S.contactCD > 0) S.contactCD -= dt;
  const st = refreshStats();

  // ---- 鼠标：点哪走哪，点的远近决定快慢 ----
  if (Input.press && !S.rescueEnd) {
    const w = Render.screenToWorld(Input.press.x, Input.press.y);
    const d = hyp(w.x - g.x, w.y - g.y);
    g.tier = d < SNEAK_R ? 'sneak' : d > DASH_R ? 'dash' : 'walk';
    g.target = { x: clamp(w.x, WALL_M, L.w - WALL_M), y: clamp(w.y, WALL_M, L.h - WALL_M) };
    g.stuckT = 0;
    if (g.tier === 'dash') SFX.dash();
  }
  Input.press = null;
  if (Input.mouse.down && g.target && !S.rescueEnd) {
    const w = Render.screenToWorld(Input.mouse.x, Input.mouse.y);
    g.target.x = clamp(w.x, WALL_M, L.w - WALL_M); g.target.y = clamp(w.y, WALL_M, L.h - WALL_M);
  }
  if (S.rescueEnd) g.target = null;

  // ---- 群体移动 ----
  let ix = 0, iy = 0, dist = 0;
  if (g.target) {
    const dx = g.target.x - g.x, dy = g.target.y - g.y;
    dist = hyp(dx, dy);
    if (dist < 10 && !Input.mouse.down) g.target = null;
    else if (dist > 1) { ix = dx / dist; iy = dy / dist; }
  }
  // 被石头卡住时往旁边绕
  if (g.target && dist > 30 && g.speed < 15) {
    g.stuckT += dt;
    if (g.stuckT > 0.25) {
      const a = Math.atan2(iy, ix);
      const l = a + 1.1, r = a - 1.1;
      const okL = !blockedAt(g.x + Math.cos(l) * 40, g.y + Math.sin(l) * 40, 16);
      const okR = !blockedAt(g.x + Math.cos(r) * 40, g.y + Math.sin(r) * 40, 16);
      if (okL !== okR) g.side = okL ? 1 : -1;
      const b = a + 1.1 * g.side;
      ix = Math.cos(b); iy = Math.sin(b);
      if (g.stuckT > 1.6) { g.stuckT = 0; g.side = -g.side; }
    }
  } else if (g.speed > 40) g.stuckT = 0;

  // 大家都晕倒了就走不动
  if (st.count === 0 && g.target) { g.target = null; showBanner(T('msg.allDizzy'), 2.5, 'danger'); }
  const moving = !!g.target && dist > 1;
  const wantDash = moving && g.tier === 'dash';
  const dashing = wantDash && g.stamina > 0.05;
  if (dashing) { g.stamina = Math.max(0, g.stamina - dt); g.regenWait = 0.5; }
  else if (g.regenWait > 0) g.regenWait -= dt;
  else g.stamina = Math.min(g.maxStam, g.stamina + dt * 0.45);
  g.dashing = dashing;
  g.mode = !moving ? 'idle' : g.tier === 'sneak' ? 'sneak' : dashing ? 'dash' : 'walk';
  if (wantDash && !dashing && g.stamina <= 0.05) hint('stamina', T('msg.tired'), 3.5);
  // 第一次看到脚下的体力条时说明一次（等别的提示播完再说，不抢）
  if (!S.rescueEnd && g.stamina < g.maxStam * 0.85 && bannerT <= 0) hint('staminaBar', T('msg.staminaBar'), 6);

  let spd = BASE_SPD * (g.mode === 'sneak' ? 0.45 : g.mode === 'dash' ? 1.65 : 1);
  const W = carriedWeight();
  if (W > 0) {
    const ratio = W / Math.max(1, st.power);
    const pen = 0.5 * Math.min(ratio, 1) + (ratio > 1 ? 0.25 * (ratio - 1) : 0);
    spd *= clamp(1 - pen, 0.3, 1);
  }
  S.modeSpeed = spd;
  const want = moving ? Math.min(spd, dist * 5) : 0;
  const k = Math.min(1, dt * 10);
  g.vx += (ix * want - g.vx) * k; g.vy += (iy * want - g.vy) * k;
  g.x += g.vx * dt; g.y += g.vy * dt;
  collide(g, 16);
  g.speed = hyp(g.vx, g.vy);
  if (g.speed > 20) { g.dirX = g.vx / g.speed; g.dirY = g.vy / g.speed; }
  const ta = Math.atan2(g.dirY, g.dirX);
  let da = ta - g.sdir;
  while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  g.sdir += da * Math.min(1, dt * 3);

  // ---- 区域 ----
  const zi = zoneInfo(g.x, g.y);
  S.zinfo = zi; S.hidden = zi.hidden;
  S.inNest = hyp(g.x - L.nest.x, g.y - L.nest.y) < L.nest.r;
  if (zi.hidden) hint('hide', T('msg.hide'));
  if (zi.gravel && g.speed > 20) hint('gravel', T('msg.gravel'));
  if (zi.bridge && g.speed > 20) hint('bridge', T('msg.bridge'));

  // ---- 噪音 ----
  let base = 0;
  if (g.speed > 12) base = (g.mode === 'sneak' ? 6 : g.mode === 'dash' ? 55 : 24) * clamp(g.speed / Math.max(1, spd), 0.3, 1.1);
  const carryM = W > 0 ? 1 + 0.7 * Math.min(1.5, W / Math.max(1, st.power)) : 1;
  S.emission = base * carryM * zi.m * st.hush;
  S.emitSmooth = lerp(S.emitSmooth, S.emission, Math.min(1, dt * 6));
  if (g.speed > 20) {
    S.stepT -= dt * (g.speed / 60);
    if (S.stepT <= 0) {
      S.stepT = 1;
      SFX.step(g.mode === 'sneak' ? 'sneak' : g.mode === 'dash' ? 'dash' : zi.gravel ? 'gravel' : zi.bridge ? 'bridge' : 'walk');
      if (S.emission > 3) S.ripples.push({ x: g.x, y: g.y + 4, r: 6, maxR: clamp(18 + S.emission * 3.2, 24, 340), life: 0.9, max: 0.9 });
      if (g.mode === 'dash') spawnDust(g.x, g.y + 6, 2);
    }
  }

  // ---- 队形、蛋、门 ----
  updateFormation(dt, spd);
  updateEggs(dt, st);
  updateHatching(dt);
  if (!S.rescueEnd) updateGates(dt, st.power);

  // ---- 护盾：回窝补满 ----
  if (S.shieldFx > 0) S.shieldFx -= dt;
  if (S.inNest && S.shields < st.shields) {
    S.shields = st.shields;
    floatText(g.x, g.y - 70, T('msg.shieldRefill', { n: S.shields }), '#9fd3ff');
  }

  // ---- 金币 ----
  if (!S.rescueEnd) for (const c of S.coins) {
    if (c.taken) continue;
    c.spin += dt * 3;
    const dl = hyp(c.x - g.x, c.y - g.y);
    if (dl < 90 && dl > 0.1) { const pull = (1 - dl / 90) * 340 * dt; c.x += (g.x - c.x) / dl * pull; c.y += (g.y - c.y) / dl * pull; }
    let got = dl < 26;
    if (!got) for (const b of S.bots) if (b.state !== 'dizzy' && Math.abs(b.x - c.x) < 22 && hyp(b.x - c.x, b.y - c.y) < 20) { got = true; break; }
    if (got) {
      c.taken = true; S.coinsGot += c.v;
      SFX.coin(); floatText(c.x, c.y - 12, '+' + c.v, '#ffd84a');
      noiseBurst(c.x, c.y, 2.5 * Math.sqrt(c.v), 380);
      for (let i = 0; i < 4; i++) addParticle({ type: 'spark', x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-90, -20), g: 200, life: 0.5, max: 0.5, size: 3, color: '#ffe28a' });
    }
  }

  updateDragons(dt);
  if (!S.rescueEnd) {
    updateBats(dt);
    updateBells(dt, st);
  } else {
    S.bellFx = Math.max(0, S.bellFx - dt);
  }

  // ---- 晕倒的伙伴 ----
  for (const b of S.bots) {
    if (b.state !== 'dizzy') continue;
    b.dizzyT += dt;
    b.vx *= Math.pow(0.02, dt); b.vy *= Math.pow(0.02, dt);
    b.x += b.vx * dt; b.y += b.vy * dt;
    collide(b, 13);
    let rescued = hyp(b.x - L.nest.x, b.y - L.nest.y) < L.nest.r || hyp(b.x - g.x, b.y - g.y) < 40;
    if (!rescued) for (const o of S.bots) if (o !== b && o.state !== 'dizzy' && Math.abs(o.x - b.x) < 30 && hyp(o.x - b.x, o.y - b.y) < 28) { rescued = true; break; }
    if (b.dizzyT > 0.7 && rescued) {
      b.state = 'ok'; b.invuln = 1.2; b.pop = 0.6;
      SFX.rescue(); floatText(b.x, b.y - 30, T('msg.rescued', { name: botName(b.data) }), '#9ff0c0');
    } else if (b.dizzyT > 8) {
      b.state = 'ok'; b.invuln = 1.5; b.forceChase = true; b.chaseCheck = 0; b.lastD = null;
      floatText(b.x, b.y - 30, T('msg.selfWake', { name: botName(b.data) }), '#9ff0c0');
    }
  }

  // ---- 粒子 ----
  for (const p of S.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const r of S.ripples) { r.life -= dt; r.r = lerp(r.r, r.maxR, Math.min(1, dt * 4)); }
  S.ripples = S.ripples.filter(r => r.life > 0);
  for (const t of S.texts) { t.life -= dt; t.y -= dt * 34; }
  S.texts = S.texts.filter(t => t.life > 0);

  // 送达时已锁定成绩。队列逐颗孵化并展示完最后一位伙伴后才提交本关。
  if (S.rescueEnd) {
    if (!S.hatching && !S.hatchQueue.length) {
      if (S.endDelay == null) S.endDelay = 1.8;
      S.endDelay -= dt;
      if (S.endDelay <= 0) finishLevel(true);
    }
    return;
  }

  // ---- 提示与计时 ----
  if (S.maxAlert > 30 && g.mode !== 'sneak') hint('sneak', T('msg.sneak'), 5);
  if (L.cycles) {
    for (const d of S.dragons) if (d.mode === 'sleep' && d.light && hyp(d.x - g.x, d.y - g.y) < d.hearR) {
      hint('light', T('msg.light'), 5.5);
      break;
    }
  }
  const elapsed = S.timeMax - S.timeLeft;
  if (!S.over && !S.parMissed && elapsed > S.par) { S.parMissed = true; showBanner(T('msg.parMissed'), 3); }
  if (!S.over && !S.warned30 && S.timeLeft < 30) { S.warned30 = true; showBanner(T('msg.dawn30'), 3, 'danger'); }
  if (!S.over && S.timeLeft < S.warnTick - 1 && S.timeLeft > 0) { S.warnTick = Math.ceil(S.timeLeft); if (S.warnTick <= 10) SFX.tick(); }

  if (S.timeLeft <= 0) { finishLevel(false); return; }
  if (S.maxAlert >= 55) S.musicTense = true; else if (S.maxAlert < 42) S.musicTense = false;
  if (!S.over) {
    SFX.setMode(S.anyAwake ? 'chase' : S.musicTense ? 'tense' : 'sneak');
    SFX.setDawn(S.timeLeft < 30);
  }
}

function animBot(b, dt, sp) {
  b.phase += dt * (sp > 15 ? 6 + sp / 30 : 2);
  b.hopZ = sp > 15 ? Math.abs(Math.sin(b.phase)) * 4 : 0;
  if (b.cheer > 0) {
    b.cheer = Math.max(0, b.cheer - dt);
    if (!b.eggRef) b.hopZ += 12 * Math.sin(Math.PI * b.cheer / 0.4);
  }
  if (b.pop < 1) b.pop = Math.min(1, b.pop + dt * 2.5);
  b.blinkT -= dt;
  if (b.blinkT <= 0) { b.blink = 0.14; b.blinkT = rand(2, 5); }
  if (b.blink > 0) b.blink -= dt;
}

// =============================================================
// 寻路：被挡住的机器人沿着能走的格子绕回来（不再飞）
// =============================================================
const NAV = { cell: 20, cols: 0, rows: 0, grid: null, dirty: true };
function buildNav() {
  const L = G.S.L, C = NAV.cell;
  NAV.cols = Math.ceil(L.w / C); NAV.rows = Math.ceil(L.h / C);
  NAV.grid = new Uint8Array(NAV.cols * NAV.rows);
  for (let r = 0; r < NAV.rows; r++) for (let c = 0; c < NAV.cols; c++) {
    NAV.grid[r * NAV.cols + c] = blockedAt(c * C + C / 2, r * C + C / 2, 11) ? 1 : 0;
  }
  NAV.dirty = false;
}
function navFree(x, y) {
  const c = x / NAV.cell | 0, r = y / NAV.cell | 0;
  if (c < 0 || r < 0 || c >= NAV.cols || r >= NAV.rows) return false;
  return NAV.grid[r * NAV.cols + c] === 0;
}
function lineFree(ax, ay, bx, by) {
  if (NAV.dirty) buildNav();
  const d = hyp(bx - ax, by - ay), n = Math.ceil(d / 10);
  for (let i = 1; i < n; i++) if (!navFree(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
  return true;
}
function findPath(sx, sy, tx, ty) {
  if (NAV.dirty) buildNav();
  const C = NAV.cell, cols = NAV.cols, rows = NAV.rows, grid = NAV.grid;
  const cellOf = (x, y) => clamp(y / C | 0, 0, rows - 1) * cols + clamp(x / C | 0, 0, cols - 1);
  // 起点或终点在障碍里时，找最近的空格
  const nearestFree = idx => {
    if (!grid[idx]) return idx;
    const c0 = idx % cols, r0 = idx / cols | 0;
    for (let rad = 1; rad < 8; rad++) for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
      const c = c0 + dc, r = r0 + dr;
      if (c >= 0 && r >= 0 && c < cols && r < rows && !grid[r * cols + c]) return r * cols + c;
    }
    return -1;
  };
  const s0 = nearestFree(cellOf(sx, sy)), goal = nearestFree(cellOf(tx, ty));
  if (s0 < 0 || goal < 0) return null;
  const N = cols * rows, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const gc = goal % cols, gr = goal / cols | 0;
  const hfn = i => { const dc = Math.abs(i % cols - gc), dr = Math.abs((i / cols | 0) - gr); return (dc + dr) + (1.414 - 2) * Math.min(dc, dr); };
  const heap = [];
  const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  gs[s0] = 0; push(s0, hfn(s0));
  let it = 0, found = false;
  while (heap.length && it++ < 12000) {
    const [, cur] = pop();
    if (closed[cur]) continue;
    if (cur === goal) { found = true; break; }
    closed[cur] = 1;
    const cc = cur % cols, cr = cur / cols | 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nc = cc + dc, nr = cr + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const ni = nr * cols + nc;
      if (grid[ni] || closed[ni]) continue;
      if (dr && dc && (grid[cr * cols + nc] || grid[nr * cols + cc])) continue; // 不切墙角
      const ng = gs[cur] + (dr && dc ? 1.414 : 1);
      if (ng < gs[ni]) { gs[ni] = ng; from[ni] = cur; push(ni, ng + hfn(ni)); }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let i = goal; i >= 0; i = from[i]) { cells.push(i); if (i === s0) break; }
  cells.reverse();
  const pts = cells.map(i => [(i % cols) * C + C / 2, (i / cols | 0) * C + C / 2]);
  pts[pts.length - 1] = [tx, ty];
  // 拉直：能直接看到的点就跳过中间的
  const out = [];
  let ax = sx, ay = sy, k = 0;
  while (k < pts.length) {
    let far = k;
    for (let j = pts.length - 1; j > k; j--) if (lineFree(ax, ay, pts[j][0], pts[j][1])) { far = j; break; }
    out.push(pts[far]); ax = pts[far][0]; ay = pts[far][1]; k = far + 1;
  }
  return out;
}
function startChase(b) {
  const p = findPath(b.x, b.y, b.target[0], b.target[1]);
  if (!p || !p.length) return false;
  b.path = p; b.pi = 0; b.pathT = 1.2;
  if (!b.chaseShown) { b.chaseShown = true; hint('chase', T('msg.chaseHint'), 3); }
  return true;
}

// =============================================================
// 队形：抬蛋的把蛋顶在头上；其余的按性格跟在旁边
// =============================================================
const CARRY_LIFT = 28;
// 抬蛋的人在蛋下面怎么站（相对蛋的落地位置，画面上的左右前后）
function carrySlots(n, r) {
  const w = Math.max(15, r * 0.62);
  if (n === 1) return [[0, 7]];
  if (n === 2) return [[-w, 5], [w, 5]];
  // 多人围成浅弧。把侧面的伙伴排在蛋的两旁，避免后排被完全遮挡。
  const odd=n%2===1,front=odd?3:2;
  const rows=(n-front)/2;
  const y=rows===3?25:rows===2?18:rows===1?11:6;
  const out=odd?[[-26,y],[0,y+3],[26,y]]:[[-14.5,y],[14.5,y]];
  for(let i=0;i<rows;i++){
    const [dx,dy]=odd?[[44,24],[51,51]][i]:[[38,12],[50,38],[51,66]][i];
    out.push([-dx,y-dy],[dx,y-dy]);
  }
  return out;
}

function updateFormation(dt, leaderSpd) {
  const S = G.S, g = S.group;
  const act = S.bots.filter(b => b.state !== 'dizzy');
  const carried = S.carried;

  // 1) 给每颗蛋分配抬蛋的：刚好够力气的几个（尽量保持原来的人，不够再找离蛋最近的）
  for (const b of S.bots) if (b.state === 'dizzy' || (b.eggRef && !carried.includes(b.eggRef))) b.eggRef = null;
  const pool = new Set(act);
  for (const e of carried) {
    let need = e.weight;
    e.crew = [];
    for (const b of act) if (b.eggRef === e && need > 0 && pool.has(b)) { e.crew.push(b); pool.delete(b); need -= botPower(b); }
    while (need > 0) {
      let best = null, bd = 1e9;
      for (const b of pool) {
        const dist=hyp(b.x-e.x,b.y-e.y);
        // 同样合适的人选，优先让刚到家的小伙伴帮一次忙。
        const firstHelp=b===S.newFriend&&dist<80&&!b.path;
        const d=dist-(botPower(b)-1)*40-(firstHelp?13:0);
        if(d<bd){bd=d;best=b}
      }
      if (!best) break;
      e.crew.push(best); pool.delete(best); best.eggRef = e; need -= botPower(best);
      if(best===S.newFriend){
        if(S.L.id===1)floatText(e.x,e.y-86,T('msg.helpCarry', {name:botName(best.data)}),'#bcecc0');
        S.newFriend=null;
      }
    }
  }
  for (const b of pool) b.eggRef = null;

  // 2) 蛋的位置：一颗在中心；多颗并排
  const k = carried.length, ang = g.sdir;
  let extent = 0;
  if (k === 1) { carried[0].tx = g.x; carried[0].ty = g.y; extent = carried[0].r + 30; }
  else if (k > 1) {
    const maxE = Math.max(...carried.map(e => e.r + 34));
    const Re = maxE / Math.sin(Math.PI / k) * 0.95;
    carried.forEach((e, i) => {
      const a = ang + Math.PI / 2 + i * TAU / k;
      e.tx = g.x + Math.cos(a) * Re; e.ty = g.y + Math.sin(a) * Re * 0.85;
    });
    extent = Re + maxE;
  }
  // 3) 抬蛋的站到蛋下面，把蛋顶在头上
  for (const e of carried) {
    const slots = carrySlots(e.crew.length, e.r);
    e.crew.forEach((b, i) => { b.carrySlot = slots[i]; b.target = [e.tx + slots[i][0], e.ty + slots[i][1]]; });
  }
  // 4) 其余的按性格站在旁边，和抬蛋小队之间留一点空隙
  const free = act.filter(b => !b.eggRef);
  const sig = free.map(b => b.data.id).join(',') + '|' + Math.round(extent / 12);
  if (sig !== S.slotSig || S.t - S.slotT > 0.8) { assignSlots(free, extent ? extent + 20 : 0); S.slotSig = sig; S.slotT = S.t; }
  for (const b of free) {
    if (!b.slot) b.slot = { r: 20, a: 0 };
    let r = b.slot.r, a = b.slot.a;
    if (b.data.personality === 'curious') { r += Math.sin(S.t * 0.9 + b.ph) * 12; a += Math.sin(S.t * 0.55 + b.ph) * 0.35; }
    if(b.data.personality==='timid'&&S.anyAwake)r=Math.max(extent?extent+16:9,r*.78);
    const aa = ang + a;
    b.target = [g.x + Math.cos(aa) * r, g.y + Math.sin(aa) * r * 0.85];
  }

  // 5) 移动
  for (const b of act) {
    if (b.invuln > 0) b.invuln -= dt;
    if (dt <= 0) continue;
    const pers = b.data.personality;
    let tx = b.target[0], ty = b.target[1];
    const d = hyp(tx - b.x, ty - b.y);
    // 被挡住了？就找路绕回来
    b.chaseCheck -= dt;
    if (!b.path && b.chaseCheck <= 0) {
      b.chaseCheck = 0.3;
      if (d > 60) {
        const blockedLine = !lineFree(b.x, b.y, tx, ty);
        if (b.lastD != null && b.lastD - d < 6) b.stuckN++; else b.stuckN = 0;
        if (blockedLine || b.stuckN >= 2 || b.forceChase) startChase(b);
      } else b.stuckN = 0;
      b.lastD = d;
      b.forceChase = false;
    }
    let maxSp = Math.max(230, leaderSpd * 1.5) * (pers === 'sleepy' ? 0.8 : pers === 'eager' ? 1.12 : 1);
    if (b.path) {
      // 追赶：沿着路线跑，比队伍快
      maxSp = clamp(1.6 * Math.max(g.speed, 140), 220, 300);
      b.pathT -= dt;
      if (b.pathT <= 0) { if (!startChase(b)) b.path = null; }
      if (b.path) {
        let wp = b.path[b.pi];
        while (wp && hyp(wp[0] - b.x, wp[1] - b.y) < 14 && b.pi < b.path.length - 1) { b.pi++; wp = b.path[b.pi]; }
        if (d < 50 || (b.pi >= b.path.length - 1 && hyp(wp[0] - b.x, wp[1] - b.y) < 14) || (d < 120 && lineFree(b.x, b.y, tx, ty))) { b.path = null; b.stuckN = 0; b.lastD = null; }
        else { tx = wp[0]; ty = wp[1]; }
      }
    }
    const dx = tx - b.x, dy = ty - b.y, dd = hyp(dx, dy);
    const want = b.path ? maxSp : Math.min(maxSp, dd * (pers === 'sleepy' ? 4 : 6));
    const vx = dd > 0.5 ? dx / dd * want : 0, vy = dd > 0.5 ? dy / dd * want : 0;
    const kk = Math.min(1, dt * 10);
    b.vx += (vx - b.vx) * kk; b.vy += (vy - b.vy) * kk;
    b.x += b.vx * dt; b.y += b.vy * dt;
    // 分开一点，别叠在一起（同一颗蛋下面的可以挤紧些）
    for (const o of act) {
      if (o === b) continue;
      const ex = b.x - o.x, ey = b.y - o.y;
      if (ex > 18 || ex < -18 || ey > 18 || ey < -18) continue;
      const lim = b.eggRef && b.eggRef === o.eggRef ? 13 : 18;
      const ed = hyp(ex, ey);
      if (ed < lim && ed > 0.01) { const p = (lim - ed) * 0.5; b.x += ex / ed * p; b.y += ey / ed * p; }
    }
    collide(b, 13);
    const sp = hyp(b.vx, b.vy);
    b.glanceT -= dt;
    if (b.eggRef) {
      // 抬蛋的抬头看着蛋
      b.lookX = clamp((b.eggRef.x - b.x) / 25, -1, 1); b.lookY = -0.95;
    } else if (sp > 20) { b.lookX = b.vx / sp; b.lookY = b.vy / sp; }
    else if (b.glanceT <= 0) {
      b.glanceT = pers === 'curious' ? rand(0.6, 1.6) : rand(2, 4);
      const a = Math.random() * TAU; b.lookX = Math.cos(a); b.lookY = Math.sin(a) * 0.6;
    }
    const hatch=S.hatching;
    if(hatch&&!b.eggRef&&hatch.t>.4&&hatch.t<1.38&&sp<90){
      const dx=hatch.egg.x-b.x,dy=hatch.egg.y-b.y;
      if(hyp(dx,dy)<175){
        b.lookX=clamp(dx/20,-1,1);
        b.lookY=clamp((dy-12)/20,-1,1);
        b.glanceT=.1
      }
    }
    animBot(b, dt, sp);
    // 抬同一颗蛋的步子一致
    if (b.eggRef) { b.phase = b.eggRef.stepPhase || 0; b.hopZ = g.speed > 15 ? Math.abs(Math.sin(b.phase)) * 3 : 0; }
  }
}

// 性格站位：胆小挤中间，急性子在前，慢吞吞在后，好奇在外圈
function assignSlots(free, extent) {
  const n = free.length;
  if (!n) return;
  const rmin = extent > 0 ? extent + 6 : 0, A = 420, M = n * 2 + 6;
  const slots = [];
  for (let i = 0; i < M; i++) slots.push({ r: Math.sqrt(rmin * rmin + (i + 0.5) * A / Math.PI), a: i * 2.39996, used: false });
  const prio = { eager: 0, sleepy: 1, timid: 2, curious: 3 };
  const score = (b, s) => {
    const c = Math.cos(s.a);
    switch (b.data.personality) {
      case 'timid': return -s.r;
      case 'curious': return s.r;
      case 'eager': return c * 30 - s.r * 0.15;
      default: return -c * 30 - s.r * 0.15;
    }
  };
  const order = free.slice().sort((p, q) => prio[p.data.personality] - prio[q.data.personality]);
  for (const b of order) {
    let best = null, bs = -1e9;
    for (const s of slots) {
      if (s.used) continue;
      let v = score(b, s);
      if (b.slot) v -= 0.04 * hyp(Math.cos(s.a) * s.r - Math.cos(b.slot.a) * b.slot.r, Math.sin(s.a) * s.r - Math.sin(b.slot.a) * b.slot.r);
      if (v > bs) { bs = v; best = s; }
    }
    best.used = true;
    b.slot = { r: best.r, a: best.a };
  }
}

// =============================================================
// 蛋：碰到就抬，回窝就放；力气够可以一趟搬好几颗
// =============================================================
function updateEggs(dt, st) {
  const S = G.S, g = S.group, L = S.L;
  // 力气不够就掉蛋（最后捡的先掉）
  while (S.carried.length && carriedWeight() > st.power) {
    const e = S.carried[S.carried.length - 1];
    dropEgg(e, true);
    showBanner(T('msg.dropWeak', { egg: e.name }), 2.2, 'danger');
  }
  for (const e of S.eggs) {
    if (e.warnT > 0) e.warnT -= dt;
    if (e.state === 'idle') {
      e.wobble *= Math.pow(0.05, dt);
      e.lift = Math.max(0, e.lift - dt * 60);
      if (hyp(e.vx, e.vy) > 1) {
        e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= Math.pow(0.03, dt); e.vy *= Math.pow(0.03, dt);
        collide(e, e.r * 0.8);
      }
      if (S.over || e.cool > 0) { if (e.cool > 0) e.cool -= dt; continue; }
      let touch = hyp(g.x - e.x, g.y - e.y) < e.r + 30;
      if (!touch) for (const b of S.bots) if (b.state !== 'dizzy' && Math.abs(b.x - e.x) < e.r + 18 && hyp(b.x - e.x, b.y - e.y) < e.r + 16) { touch = true; break; }
      if (!touch) continue;
      const spare = st.power - carriedWeight();
      if (spare >= e.weight) pickUp(e);
      else if (e.warnT <= 0) {
        e.warnT = 2.6; e.wobble = 1; SFX.deny();
        if (S.carried.length) showBanner(T('msg.noMorePower', { egg: e.name, w: e.weight, spare }), 3);
        else showBanner(T('msg.needPower', { egg: e.name, w: e.weight, power: st.power }), 3);
      }
    } else if (e.state === 'carried') {
      // 蛋跟着抬它的人走：蛋的位置 = 抬蛋的人站位的中心
      const crew = e.crew.filter(b => b.carrySlot);
      let ax = e.tx, ay = e.ty;
      if (crew.length) {
        ax = 0; ay = 0;
        for (const b of crew) { ax += b.x - b.carrySlot[0]; ay += b.y - b.carrySlot[1]; }
        ax /= crew.length; ay /= crew.length;
      }
      const kk = Math.min(1, dt * (crew.length ? 16 : 8));
      e.x += (ax - e.x) * kk; e.y += (ay - e.y) * kk;
      // 顶在头上：抬蛋的都站到蛋下面了才完全举起来
      const ready = crew.length && crew.every(b => hyp(b.x - b.carrySlot[0] - e.x, b.y - b.carrySlot[1] - e.y) < 22);
      if (g.speed > 15) e.stepPhase = (e.stepPhase || 0) + dt * (6 + g.speed / 30);
      const want = ready ? CARRY_LIFT + Math.abs(Math.sin(e.stepPhase || 0)) * 3 : 10;
      e.lift += clamp(want - e.lift, -dt * 120, dt * 120);
      e.wobble = Math.sin((e.stepPhase || 0) * 2) * Math.min(1, g.speed / 100) * 0.25;
      if (hyp(e.x - L.nest.x, e.y - L.nest.y) < L.nest.r - 10) deliverEgg(e);
    }
  }
}

function pickUp(e) {
  const S = G.S;
  e.state = 'carried';
  S.carried.push(e);
  SFX.pickup();
  floatText(e.x, e.y - 60, T('world.heave'), '#f6ead0');
  if (e.type === 'mother') { motherEnrage(); return; }
  if (S.carried.length === 1) hint('carry', T('msg.carry', { egg: e.name }), 4.5);
  else {
    hint('multi', T('msg.multi', { n: S.carried.length }), 4.5);
    floatText(e.x, e.y - 90, T('msg.multiFloat', { n: S.carried.length }), '#ffe28a');
  }
}

function dropEgg(e, toss) {
  const S = G.S;
  const i = S.carried.indexOf(e);
  if (i < 0) return;
  S.carried.splice(i, 1);
  e.state = 'idle'; e.cool = 1.2;
  if (toss) { e.vx = rand(-120, 120); e.vy = rand(-120, 120); }
  e.wobble = 1;
  SFX.drop();
  noiseBurst(e.x, e.y, 10, 450);
  spawnDust(e.x, e.y + 10, 6);
  if (e.type === 'mother' && S.mother) {
    const m = S.mother;
    m.broodTarget = e;
    if (m.mode === 'awake') { m.mode = 'return'; m.attack = null; }
    showBanner(T('msg.motherDrop'), 4, 'danger');
  }
}

function deliverEgg(e) {
  const S = G.S;
  const i = S.carried.indexOf(e);
  if (i < 0 || S.over || S.rescueEnd || S.timeLeft < 0) return;
  S.carried.splice(i, 1);
  e.state = 'hatching';
  S.delivered++;
  floatText(e.x, e.y - 70, T('msg.delivered', { egg: e.name, d: S.delivered, n: S.eggs.length }), '#ffe28a');
  SFX.deliver();
  S.hatchQueue.push(e);
  for (const d of S.dragons) if (d.mode === 'awake' && d.type !== 'mother') d.awakeT = Math.min(d.awakeT, 1.5);
  if (e.type === 'mother' && S.mother) {
    const m = S.mother;
    m.mode = 'return'; m.attack = null; m.enraged = false; m.homeX = m.origX; m.homeY = m.origY;
  }
  if (S.delivered === S.eggs.length) {
    S.rescueEnd = { elapsed: S.timeMax - S.timeLeft, wakes: S.wakes };
    S.parMissed = S.rescueEnd.elapsed > S.par;
    S.group.target = null;
    for (const d of S.dragons) if (d.mode === 'awake') {
      d.mode = 'return'; d.attack = null; d.roarT = 0;
    }
    SFX.setMode('calm'); SFX.setDawn(false);
  }
}

function updateHatching(dt) {
  const S = G.S, L = S.L;
  for (const e of S.hatchQueue) { if (e === (S.hatching && S.hatching.egg)) continue; e.x = lerp(e.x, L.nest.x + 40, dt * 3); e.y = lerp(e.y, L.nest.y - 30, dt * 3); e.lift = Math.max(0, e.lift - dt * 90); }
  if (!S.hatching && S.hatchQueue.length) S.hatching = { egg: S.hatchQueue.shift(), t: 0, cracked: false, spawned: false };
  const h = S.hatching;
  if (!h) return;
  const e = h.egg;
  h.t += dt;
  e.x = lerp(e.x, L.nest.x, Math.min(1, dt * 6)); e.y = lerp(e.y, L.nest.y - 6, Math.min(1, dt * 6));
  e.lift = Math.max(0, e.lift - dt * 90);
  e.wobble = Math.sin(h.t * 30) * Math.min(1, h.t * 1.4) * 0.5;
  const leg = e.rarity === 'legendary';
  if (h.t > 0.85 && !h.cracked) {
    h.cracked = true; S.shake = leg ? 12 : 6;
    SFX.crack(); SFX.fanfare();
    spawnStars(e.x, e.y - 20, leg ? 70 : e.rarity === 'rare' ? 40 : 24, leg ? ['#ffd84a', '#ffe9a8', '#ffb347', '#fff'] : null);
    for (let i = 0; i < 8; i++) addParticle({ type: 'shell', x: e.x, y: e.y - 20, vx: rand(-160, 160), vy: rand(-260, -80), g: 600, life: 1.2, max: 1.2, size: rand(6, 12), color: ({small:'#ffeac2',big:'#ffd167',dragon:'#89eddf',mother:'#ff9275'})[e.type], rot: Math.random() * TAU, vr: rand(-10, 10) });
  }
  if (h.t > 0.95 && !h.spawned) {
    h.spawned = true;
    e.state = 'done';
    const friend = S.bots.find(b => b.data.eggId === e.id);
    if (friend) {
      friend.cheer = 0.4;
      floatText(friend.x, friend.y - 54, botName(friend.data), '#9ff0c0');
      showBanner(T('msg.reunion', { name: botName(friend.data) }), 2.1, 'good');
      return;
    }
    const used = new Set(S.bots.map(b => b.data.name));
    const data = makeRobotData(e.rarity, S, used);
    data.eggId = e.id;
    const nb = makeBot(data, e.x, e.y + 10);
    nb.pop = 0.1;
    nb.cheer=.4;
    S.newFriend=nb;
    for(const b of S.bots)if(b.state==='ok'&&!b.eggRef&&hyp(b.x-e.x,b.y-e.y)<145)b.cheer=.19+.12*Math.sin(b.ph)**2;
    S.bots.push(nb);
    const R = RARITY[data.rarity], P = PERSONALITIES[data.personality];
    floatText(e.x, e.y - 70, botName(data), data.rarity === 'legendary' ? '#ffd84a' : data.rarity === 'rare' ? '#bcd7f2' : '#9ff0c0');
    const msg = T(data.rarity === 'legendary' ? 'msg.hatchLegend' : 'msg.hatchNew', { name: botName(data), pers: P.name, slots: R.slots, rarity: R.name });
    showBanner(msg, 3.2, 'good');
  }
  if (h.t > 2.1) S.hatching = null;
}

// ---------------- 石门 ----------------
function updateGates(dt, power) {
  const S = G.S, g = S.group;
  for (const gt of S.gates) {
    if (gt.open) continue;
    if (gt.warnT > 0) gt.warnT -= dt;
    const [x, y, w, h] = gt.rect;
    const cx = clamp(g.x, x, x + w), cy = clamp(g.y, y, y + h);
    let touching = hyp(g.x - cx, g.y - cy) < 34;
    if (!touching) for (const b of S.bots) if (b.state !== 'dizzy' && hyp(b.x - clamp(b.x, x, x + w), b.y - clamp(b.y, y, y + h)) < 18) { touching = true; break; }
    touching = touching && !S.over;
    if (touching && power >= gt.power) {
      gt.prog += dt / 1.3;
      if (Math.random() < 0.35) spawnDust(cx + rand(-20, 20), cy + rand(-10, 10), 1, 'rgba(150,140,130,0.6)');
      if (gt.prog >= 1) openGate(gt);
    } else {
      gt.prog = Math.max(0, gt.prog - dt * 0.8);
      if (touching && gt.warnT <= 0) {
        gt.warnT = 2.5; SFX.deny();
        showBanner(T('msg.gateNeed', { need: gt.power, power }), 3.2);
      }
    }
    if (hyp(g.x - (x + w / 2), g.y - (y + h / 2)) < 280) hint('gate', T('msg.gateHint', { need: gt.power }), 5);
  }
}
function openGate(gt) {
  const S = G.S;
  gt.open = true;
  NAV.dirty = true;
  const [x, y, w, h] = gt.rect, cx = x + w / 2, cy = y + h / 2;
  S.shake = Math.max(S.shake, 12);
  SFX.gate();
  noiseBurst(cx, cy, 28, 650);
  spawnDust(cx, cy, 26, 'rgba(150,140,130,0.7)');
  gt.rubble = [];
  const r = seeded(Math.round(cx + cy));
  for (let k = 0; k < 9; k++) gt.rubble.push({ x: x + r() * w, y: y + r() * h, s: 6 + r() * 10, rot: r() * TAU });
  floatText(cx, cy - 30, T('world.boom'), '#f6ead0');
  showBanner(T('msg.gateOpen'), 2.5, 'good');
}

// =============================================================
// 龙
// =============================================================
function mouthPos(d) {
  const k = d.scale * 600 / 657;
  return { x: d.x + (d.facing === -1 ? -153 : 153) * k, y: d.y - 46 * k };
}

// scripted = 剧情里必然醒（龙母的蛋被搬走），不算「吵醒龙」
function wakeDragon(d, quiet, scripted) {
  const S = G.S, g = S.group;
  if (S.rescueEnd || S.over || d.mode === 'awake') return;
  d.mode = 'awake'; d.alert = 100; d.awakeT = 7.5; d.roarT = 1.0; d.attack = null; d.fireCD = 0.6;
  NAV.dirty = true;
  d.lastX = g.x; d.lastY = g.y; d.facing = g.x > d.x ? 1 : -1;
  if (!scripted) { S.wakes++; if (!S.over) floatText(d.x, d.y - 120, T('msg.woke', { n: S.wakes }), '#ff9a9a'); }
  S.shake = Math.max(S.shake, 12);
  SFX.roar();
  spawnDust(d.x, d.y + 40, 14, 'rgba(120,100,90,0.6)');
  if (d.type !== 'mother') for (const o of S.dragons) {
    if (o === d || o.mode !== 'sleep') continue;
    const dd = hyp(o.x - d.x, o.y - d.y);
    if (dd < 1000) o.alert = Math.min(99, o.alert + 35 * (1 - dd / 1400));
  }
  if (!quiet) {
    if (!G.seenHints.has('wake')) {
      G.seenHints.add('wake');
      showBanner(T(S.zones.some(z=>z.t==='shadow')?'msg.wakeFirst':'msg.wakeNest'),4,'danger');
    } else showBanner(T('msg.wake'), 2.2, 'danger');
  }
}

function motherEnrage() {
  const S = G.S, m = S.mother;
  if (!m) return;
  m.enraged = true;
  if (m.origX == null) { m.origX = m.homeX; m.origY = m.homeY; }
  if (m.mode !== 'awake') wakeDragon(m, true, true);
  m.roarT = 1.4; m.awakeT = 99;
  showBanner(T('msg.mother'), 6, 'danger');
}

function knockOut(b, srcX, srcY) {
  const S = G.S;
  if (b.state === 'dizzy' || b.invuln > 0) return false;
  b.state = 'dizzy'; b.dizzyT = 0; b.path = null; b.eggRef = null;
  const dx = b.x - srcX, dy = b.y - srcY, d = hyp(dx, dy) || 1;
  b.vx = dx / d * 240; b.vy = dy / d * 240;
  S.knockedTotal++;
  SFX.knock();
  hint('dizzy', T('msg.dizzy'), 5);
  return true;
}

// 护盾：挡掉一整次攻击
function tryShield() {
  const S = G.S, g = S.group;
  if (S.shields <= 0) return false;
  S.shields--; S.shieldFx = 0.7;
  SFX.shield();
  floatText(g.x, g.y - 70, S.shields > 0 ? T('msg.shieldBlock', { n: S.shields }) : T('msg.shieldLast'), '#9fd3ff');
  hint('shield', T('msg.shieldHint'), 4);
  return true;
}

function inCone(px, py, ox, oy, ang, len, half) {
  const dx = px - ox, dy = py - oy, d = hyp(dx, dy);
  if (d > len || d < 1) return d < 1;
  let da = Math.atan2(dy, dx) - ang;
  while (da > Math.PI) da -= TAU;
  while (da < -Math.PI) da += TAU;
  return Math.abs(da) < half + 14 / d;
}
function nearestBot(x, y) {
  let best = null, bd = 1e9;
  for (const b of G.S.bots) { if (b.state === 'dizzy') continue; const d = hyp(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } }
  return { b: best, d: bd };
}

function updateDragons(dt) {
  const S = G.S, g = S.group, L = S.L;
  let maxA = 0, anyAwake = false;
  const motherCarry = S.carried.some(e => e.type === 'mother');
  for (const d of S.dragons) {
    d.zzzT -= dt;
    if (d.drowsy > 0) d.drowsy -= dt;
    const dl = hyp(d.x - g.x, d.y - g.y);

    if (d.mode === 'sleep') {
      if (d.cycle) {
        d.cyc += dt;
        const light = (d.cyc % 7) > 4.6;
        if(light!==d.light)d.zzzT=0;
        d.light=light;
      } else d.light = false;
      const r0 = 140 + 120 * d.scale;
      const f = dl < r0 ? 1 : dl > d.hearR ? 0 : Math.pow(1 - (dl - r0) / (d.hearR - r0), 1.2);
      const sm = d.cycle ? (d.light ? 1.6 : 0.5) : 1;
      const masked = motherCarry && S.mother && S.mother.mode === 'awake' && d !== S.mother ? 0.5 : 1;
      const gain = S.rescueEnd ? 0 : S.emission * f * sm * d.hear * masked;
      d.heard = gain;
      d.alert = clamp(d.alert + (gain - 5) * dt, 0, 100);
      if (d.alert >= 55 && !d.cue55) { d.cue55 = true; SFX.stir(); }
      if (d.alert < 40) d.cue55 = false;
      if (d.alert >= 80 && !d.cue80) { d.cue80 = true; SFX.alarm(); }
      if (d.alert < 65) d.cue80 = false;
      if (d.alert >= 100 && !S.over) wakeDragon(d);
      if (d.zzzT <= 0 && d.mode === 'sleep') {
        d.zzzT = d.light ? 0.9 : 1.6;
        const k = d.scale;
        addParticle({ type: 'zzz', source:d, light:d.light, x: d.x - 120 * k, y: d.y + 20 * k, vx: rand(-30, -10), vy: -28, life: 2.4, max: 2.4, size: (d.light ? 13 : 22) * (0.6 + k * 0.6), color: d.light ? '#ffd166' : '#9fd3ff' });
      }
    } else if (d.mode === 'awake') {
      anyAwake = true;
      if (d.roarT > 0) { d.roarT -= dt; d.facing = g.x > d.x ? 1 : -1; d.moving = false; }
      else {
        const enr = d.type === 'mother' && d.enraged && motherCarry;
        const visible = !S.inNest && dl < 780 && !(S.hidden && dl > 130);
        d.visible = visible;
        const nb = nearestBot(d.x, d.y);
        if (visible) {
          d.awakeT = Math.max(d.awakeT, enr ? 99 : 3.2);
          // 追离它最近的机器人
          if (nb.b) { d.lastX = nb.b.x; d.lastY = nb.b.y; } else { d.lastX = g.x; d.lastY = g.y; }
        }
        if (!enr && d.awakeT > 50) d.awakeT = 4;
        d.awakeT -= dt;
        if (d.fireCD > 0) d.fireCD -= dt;

        if (d.attack) updateAttack(d, dt);
        else {
          const spd = (enr ? 145 : d.speed) * (d.drowsy > 0 ? 0.4 : 1);
          const dx = d.lastX - d.x, dy = d.lastY - d.y, dd = hyp(dx, dy);
          const stop = visible ? (enr ? 70 : 110) : 24;
          d.moving = dd > stop;
          if (d.moving) { d.x += dx / dd * spd * dt; d.y += dy / dd * spd * dt; d.facing = dx > 0 ? 1 : -1; }
          else if (!visible) { d.lastX = clamp(d.x + rand(-160, 160), 100, L.w - 100); d.lastY = clamp(d.y + rand(-120, 120), 100, L.h - 100); }
          if (visible && d.fireCD <= 0 && nb.b) {
            if (enr) {
              if (nb.d < 250) {
                // 预判：拍在大家要走到的地方
                const px = nb.b.x + g.vx * 0.55, py = nb.b.y + g.vy * 0.55;
                const a = Math.atan2(py - d.y, px - d.x), reach = Math.min(hyp(px - d.x, py - d.y), 260);
                d.attack = { kind: 'swipe', t: 0, x: d.x + Math.cos(a) * reach, y: d.y + Math.sin(a) * reach, r: 108 };
                d.facing = nb.b.x > d.x ? 1 : -1; SFX.windup();
              }
            } else if (nb.d < d.fireRange) {
              d.facing = nb.b.x > d.x ? 1 : -1;
              const m = mouthPos(d);
              d.attack = { kind: 'fire', t: 0, ang: Math.atan2(g.y - m.y, g.x - m.x), fired: false };
              SFX.windup();
            }
          }
          // 撞上龙的身体
          if (S.contactCD <= 0 && nb.b && nb.d < d.bodyR * 0.55 + 14) {
            S.contactCD = 1.6;
            if (!tryShield()) {
              const near = S.bots.filter(b => b.state !== 'dizzy').sort((p, q) => hyp(p.x - d.x, p.y - d.y) - hyp(q.x - d.x, q.y - d.y)).slice(0, 2);
              near.forEach(b => knockOut(b, d.x, d.y));
            }
            const ex = g.x - d.x, ey = g.y - d.y, ed = hyp(ex, ey) || 1;
            g.vx = ex / ed * 280; g.vy = ey / ed * 280;
          }
        }
        if (d.awakeT <= 0 && !d.attack) {
          d.mode = 'return';
          if (d.type !== 'mother' || !d.broodTarget) showBanner(T('msg.yawn'), 2.5);
        }
      }
      // 不敢进窝
      const nd = hyp(d.x - L.nest.x, d.y - L.nest.y), minN = L.nest.r + d.bodyR * 0.6 + 30;
      if (nd < minN) { d.x = L.nest.x + (d.x - L.nest.x) / nd * minN; d.y = L.nest.y + (d.y - L.nest.y) / nd * minN; }
      d.x = clamp(d.x, 60, L.w - 60); d.y = clamp(d.y, 60, L.h - 60);
    } else if (d.mode === 'return') {
      d.attack = null;
      if (d.type === 'mother' && d.broodTarget && d.broodTarget.state === 'idle') {
        const e = d.broodTarget;
        d.homeX = clamp(e.x + 150, 200, L.w - 200); d.homeY = clamp(e.y - 110, 200, L.h - 200);
      }
      const dx = d.homeX - d.x, dy = d.homeY - d.y, dd = hyp(dx, dy);
      const spd = d.speed * 0.75;
      if (dd > 8) { d.x += dx / dd * Math.min(dd, spd * dt); d.y += dy / dd * Math.min(dd, spd * dt); d.facing = dx > 0 ? 1 : -1; d.moving = true; }
      else {
        d.mode = 'sleep'; d.alert = d.type === 'mother' ? 60 : 40; d.facing = -1; d.moving = false; d.broodTarget = null;
        NAV.dirty = true;
        d.cue55 = d.alert >= 55; d.cue80 = false;
      }
      if (d.type === 'mother' && motherCarry) { wakeDragon(d, true, true); d.roarT = 0.3; d.awakeT = 99; d.enraged = true; }
    }
    d.bob += dt * (d.moving ? 9 : 2);
    if (d.mode !== 'sleep') maxA = 100;
    else maxA = Math.max(maxA, d.alert);
  }
  S.maxAlert = maxA; S.anyAwake = anyAwake;
}

function updateAttack(d, dt) {
  const S = G.S, g = S.group, a = d.attack;
  a.t += dt;
  d.moving = false;
  if (a.kind === 'fire') {
    if (a.t < 0.65) {
      const m = mouthPos(d);
      const want = Math.atan2(g.y - m.y, g.x - m.x);
      let da = want - a.ang;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      a.ang += clamp(da, -0.9 * dt, 0.9 * dt);
      if (Math.random() < 0.5) addParticle({ type: 'spark', x: m.x + rand(-6, 6), y: m.y + rand(-6, 6), vx: rand(-20, 20), vy: rand(-40, -10), g: 0, life: 0.4, max: 0.4, size: rand(2, 4), color: '#ffb347' });
    } else if (a.t < 1.4) {
      if (!a.fired) { a.fired = true; SFX.fire(); S.shake = Math.max(S.shake, 5); }
      const m = mouthPos(d), len = d.fireRange, half = 0.34;
      for (let i = 0; i < 3; i++) {
        const aa = a.ang + rand(-half, half) * 0.8, s = rand(260, 420);
        addParticle({ type: 'fire', x: m.x, y: m.y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, g: -20, life: len / s, max: len / s, size: rand(10, 20), color: Math.random() < 0.5 ? '#ff8c3a' : '#ffd166' });
      }
      const botsIn = S.bots.filter(b => b.state !== 'dizzy' && b.invuln <= 0 && inCone(b.x, b.y, m.x, m.y, a.ang, len, half));
      if (!a.blocked && botsIn.length && !a.shieldTried) { a.shieldTried = true; a.blocked = tryShield(); }
      if (a.blocked) {
        if (Math.random() < 0.5) addParticle({ type: 'spark', x: g.x + rand(-40, 40), y: g.y - 20 + rand(-20, 20), vx: rand(-60, 60), vy: rand(-60, 0), g: 0, life: 0.4, max: 0.4, size: 4, color: '#9fd3ff' });
      } else {
        a.ko = a.ko || 0;
        for (const b of botsIn) if (a.ko < 3 && knockOut(b, m.x, m.y)) a.ko++;
      }
    } else { d.attack = null; d.fireCD = 2.6; }
  } else if (a.kind === 'swipe') {
    if (a.t >= 0.8 && !a.done) {
      a.done = true;
      SFX.swipe(); S.shake = Math.max(S.shake, 12);
      spawnDust(a.x, a.y, 16, 'rgba(160,130,110,0.7)');
      const hit = S.bots.filter(b => b.state !== 'dizzy' && b.invuln <= 0 && hyp(b.x - a.x, b.y - a.y) < a.r * 0.85)
        .sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y)).slice(0, 2);
      if (hit.length && !tryShield()) hit.forEach(b => knockOut(b, a.x, a.y));
    }
    if (a.t >= 1.15) { d.attack = null; d.fireCD = 2.2; }
  }
}

// ---------------- 蝙蝠 ----------------
function updateBats(dt) {
  const S = G.S, g = S.group;
  const want = S.hidden ? 0 : g.speed < 15 ? 45 : g.mode === 'sneak' ? 58 : 92;
  for (const b of S.bats) {
    b.flap += dt * 14;
    if (b.cd > 0) b.cd -= dt;
    if (b.alarm > 0) b.alarm -= dt;
    b.detR = lerp(b.detR, want, Math.min(1, dt * 5));
    const P = b.path;
    let next = b.seg + b.dir;
    if (b.loop) next = (b.seg + 1) % P.length;
    const tx = P[next][0], ty = P[next][1];
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy);
    const spd = b.speed * (b.cd > 0 ? 1.8 : 1);
    if (d < spd * dt + 1) {
      b.x = tx; b.y = ty; b.seg = next;
      if (!b.loop) { if (b.seg === P.length - 1) b.dir = -1; else if (b.seg === 0) b.dir = 1; }
    } else { b.x += dx / d * spd * dt; b.y += dy / d * spd * dt; }
    // 群里任何一个机器人走进光圈都会被发现
    let seen = false;
    if (b.cd <= 0 && !S.over && b.detR > 1) {
      const ly = b.y + 30, r2 = b.detR * 0.8;
      if (hyp(g.x - b.x, g.y - ly) < b.detR) seen = true;
      else for (const f of S.bots) if (f.state !== 'dizzy' && Math.abs(f.x - b.x) < r2 && hyp(f.x - b.x, f.y - ly) < r2) { seen = true; break; }
    }
    if (seen) {
      b.cd = 6; b.alarm = 1.4;
      SFX.bat();
      noiseBurst(b.x, b.y, 48, 760);
      S.ripples.push({ x: b.x, y: b.y, r: 10, maxR: 300, life: 1, max: 1, bat: true });
      hint('bat', T('msg.bat'), 5.5);
    }
  }
}

// ---------------- 安眠铃：冷却好了、附近有龙开始警觉时自动响 ----------------
function updateBells(dt, st) {
  const S = G.S, g = S.group;
  if (S.bellFx > 0) S.bellFx -= dt;
  if (st.bells <= 0 || S.over) return;
  if (S.bellCD > 0) { S.bellCD -= dt; return; }
  let needed = false;
  for (const d of S.dragons) {
    const dd = hyp(d.x - g.x, d.y - g.y);
    if ((d.mode === 'sleep' && d.alert >= 20 && dd < 650) || (d.mode === 'awake' && dd < 750)) { needed = true; break; }
  }
  if (!needed) return;
  S.bellCD = 20 / st.bells;
  const ringers = S.bots.filter(b => b.state !== 'dizzy' && b.data.parts.includes('bell'));
  const r = ringers[Math.random() * ringers.length | 0] || { x: g.x, y: g.y };
  S.bellFx = 1.6; S.bellX = r.x; S.bellY = r.y;
  SFX.bell();
  floatText(r.x, r.y - 44, T('world.bell'), '#ffe9a8');
  for (let i = 0; i < 8; i++) addParticle({ type: 'note', x: r.x, y: r.y - 30, vx: Math.cos(i / 8 * TAU) * 110, vy: Math.sin(i / 8 * TAU) * 80 - 30, g: 0, life: 1.4, max: 1.4, size: 16, color: i % 2 ? '#ffd84a' : '#9fd3ff' });
  for (const d of S.dragons) {
    const dd = hyp(d.x - g.x, d.y - g.y);
    if (d.mode === 'sleep' && dd < 650) d.alert = Math.max(0, d.alert - 25);
    else if (d.mode === 'awake' && dd < 750) d.drowsy = Math.max(d.drowsy, 4);
  }
  hint('bell', T('msg.bellHint'), 4.5);
}

// ---------------- 结束 ----------------
function finishLevel(success) {
  const S = G.S, L = S.L, i = G.levelIndex;
  if (S.over) return;
  S.over = true;
  const elapsed = S.rescueEnd?.elapsed ?? S.timeMax - Math.max(0, S.timeLeft);
  const wakes = S.rescueEnd?.wakes ?? S.wakes;
  const flags = { clear: success, quiet: success && wakes === 0, fast: success && elapsed <= L.par };
  const stars = (flags.clear ? 1 : 0) + (flags.quiet ? 1 : 0) + (flags.fast ? 1 : 0);
  const prev = G.run.best[i] || 0;
  const bonus = success ? 5 * Math.max(0, stars - prev) : 0;
  const earned = success ? S.coinsGot + bonus : 0;
  const armyBefore = G.run.robots.length;
  if (success) {
    G.run.best[i] = Math.max(prev, stars);
    G.run.bestTime[i] = G.run.bestTime[i] ? Math.min(G.run.bestTime[i], elapsed) : elapsed;
    G.run.coins += earned;
    G.run.level = Math.max(G.run.level, Math.min(i + 1, LEVELS.length));
    G.run.robots = S.bots.map(b => b.data);
    G.run.nextId = S.nextId;
    G.run.wakesTotal += wakes;
  }
  saveGame();
  SFX.setMode(success ? 'win' : 'off'); SFX.setDawn(false);
  if (success) SFX.clear(); else SFX.fail();
  const result = { success, stars, flags, prev, bonus, earned, coinsGot: S.coinsGot, elapsed, wakes,
    delivered: S.delivered, total: S.eggs.length, armyBefore, armyAfter: S.bots.length };
  setTimeout(() => {
    if (G.S !== S || (G.phase !== 'play' && G.phase !== 'paused')) return;
    UI.showResult(result);
  }, success ? 900 : 700);
}
