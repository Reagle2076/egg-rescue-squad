'use strict';
// =============================================================
// 蛋蛋大盗 · 核心玩法
// =============================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
const rand = (a, b) => a + Math.random() * (b - a);
const WALL_M = 46; // 洞壁厚度

// ---------------- 图片 ----------------
const IMG = {};
const SHAPES = ['round', 'square', 'droplet', 'hexagon'];
const COLORS = ['coral', 'mint', 'yellow', 'blue', 'orange'];

function loadImages(onProgress) {
  const names = ['dragon_awake', 'dragon_sleeping', 'egg_small', 'egg_big', 'egg_dragon'];
  for (const s of SHAPES) for (const c of COLORS) names.push(`bot_${s}_${c}`);
  let done = 0;
  return Promise.all(names.map(n => new Promise(res => {
    const im = new Image();
    im.onload = im.onerror = () => { done++; onProgress && onProgress(done / names.length); res(); };
    im.src = `assets/${n}.png`;
    IMG[n] = im;
  })));
}

// ---------------- 工坊（金币 → 军团）----------------
const WORKSHOP = [
  { id: 'recruit', name: '招募搬运工', to: 'round',   cost: 10, desc: '军团 +1：直接加入一个搬运工' },
  { id: 'square',  name: '改造成大力士', to: 'square',  cost: 6,  from: 'round', desc: '把 1 个搬运工改成大力士（力气 1 → 2）' },
  { id: 'droplet', name: '改造成消音师', to: 'droplet', cost: 6,  from: 'round', desc: '把 1 个搬运工改成消音师（全队更安静）' },
  { id: 'hexagon', name: '改造成盾卫',   to: 'hexagon', cost: 8,  from: 'round', desc: '把 1 个搬运工改成盾卫（多 1 层护盾）' },
];

// ---------------- 全局状态 ----------------
// army = 队长以外所有伙伴的职业，跨关保留
function newRun() {
  return { coins: 0, army: ['round'], best: [0, 0, 0, 0, 0], playTime: 0, level: 0, peakArmy: 2 };
}
const G = { phase: 'loading', levelIndex: 0, run: newRun(), seenHints: new Set(), S: null };

function saveGame() {
  try { localStorage.setItem('eh3_save', JSON.stringify({ v: 2, run: G.run, hints: [...G.seenHints] })); } catch (e) { }
}
function loadGame() {
  try {
    const raw = localStorage.getItem('eh3_save');
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !d.run || typeof d.run.level !== 'number') return null;
    if (!Array.isArray(d.run.army)) d.run.army = ['round']; // 旧存档
    d.run.army = d.run.army.filter(s => ROLES[s]);
    return d;
  } catch (e) { return null; }
}

// 军团统计（team = 当前清醒的机器人，含队长）
function armyStats(shapes) {
  const n = { round: 0, square: 0, droplet: 0, hexagon: 0 };
  for (const s of shapes) n[s]++;
  let power = 0;
  for (const s of shapes) power += ROLES[s].power;
  return {
    n, count: shapes.length, power,
    hush: Math.max(0.5, Math.pow(0.93, n.droplet)),
    lullaby: Math.min(3, Math.ceil(n.droplet / 2)),
    shields: Math.min(6, n.hexagon),
  };
}
function roleColor(shape, idx) {
  const cs = ROLES[shape].colors;
  return cs[idx % cs.length];
}

const Input = { keys: {}, mouse: { down: false, x: 0, y: 0 }, sneakToggle: false };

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
// ---------------- 实体工厂 ----------------
function makeBot(x, y, shape, idx) {
  return {
    x, y, vx: 0, vy: 0, shape, color: roleColor(shape, idx), idx,
    state: 'follow', dizzyT: 0, invuln: 0, phase: Math.random() * TAU,
    blinkT: rand(1, 4), blink: 0, lookX: 1, lookY: 0, pop: 1, hopZ: 0, hop: null, farT: 0,
  };
}
function makeDragon(def, L) {
  const scale = def.scale || 0.55;
  return {
    x: def.x, y: def.y, homeX: def.x, homeY: def.y, scale,
    hear: def.hear || 1, hearR: def.hearR || 540, type: def.type || 'normal', label: def.label || '',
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
  // 军团不够保底人数时，援军补上搬运工
  const army = G.run.army.filter(s => ROLES[s]);
  let reinforce = 0;
  while (army.length + 1 < L.floor) { army.push('round'); reinforce++; }
  const maxStam = 2.2;
  const S = {
    L, t: 0, timeLeft: L.time, timeMax: L.time,
    score: 0, coinsGot: 0, over: false, endDelay: null, targetHit: false,
    leader: Object.assign(makeBot(L.nest.x + 46, L.nest.y + 6, 'round', 0), { stun: 0, invuln: 0, stamina: maxStam, maxStam, dirX: 1, dirY: 0, dashing: false }),
    bots: [], eggs: [], dragons: [], bats: [], coins: [], particles: [], ripples: [], texts: [],
    zones: L.zones, carry: null, hatching: null, hatchQueue: [],
    emission: 0, emitSmooth: 0, moveMode: 'walk', hidden: false, inNest: true, zinfo: null,
    shake: 0, stepT: 0, lullabyUses: 0, lullabyMax: 0, lullabyFx: 0,
    shields: 0, shieldFx: 0, stats: null,
    gates: (L.gates || []).map(g => ({ rect: [g.x, g.y, g.w, g.h], power: g.power, open: false, prog: 0, warnT: 0 })),
    trail: [], trailNeed: 600, armyStart: army.length + 1, reinforce,
    maxAlert: 0, anyAwake: false, warnTick: 11, mother: null, baby: null, knockedTotal: 0, hitsTaken: 0,
    cam: { x: L.nest.x, y: L.nest.y }, nextSkin: 1,
  };
  G.S = S;
  for (const shape of army) S.bots.push(makeBot(L.nest.x, L.nest.y, shape, S.nextSkin++));
  // 队伍在窝里盘成一圈（像贪吃蛇）
  const N = L.nest, a0 = Math.atan2(S.leader.y - N.y, S.leader.x - N.x), M = 160;
  for (let k = 0; k <= M; k++) {
    const t = k / M, a = a0 - (1 - t) * TAU * 2.2, r = 18 + t * 30;
    S.trail.push({ x: N.x + Math.cos(a) * r * (1 + (1 - t) * 0.6), y: N.y + Math.sin(a) * r * 0.88 * (1 + (1 - t) * 0.6) });
  }
  S.trail.push({ x: S.leader.x, y: S.leader.y });
  const st = refreshStats();
  S.lullabyMax = S.lullabyUses = st.lullaby;
  S.shields = st.shields;
  for (const [type, x, y, hatch] of L.eggs) {
    const T = EGG_TYPES[type];
    S.eggs.push(Object.assign({ type, x, y, homeX: x, homeY: y, vx: 0, vy: 0, state: 'idle', wobble: 0, warnT: 0, lift: 0 }, {
      name: T.name, weight: T.weight, pts: T.pts, hatch: hatch || T.hatch, r: T.r,
    }));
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
  Render.prepareLevel(S);
  // 开局把伙伴直接摆到队形位置
  updateFollowers(0, 175);
  for (const b of S.bots) { const t = b.target; if (t) { b.x = t[0]; b.y = t[1]; collide(b, 13); } }
  SFX.setMode('calm');
}

// 当前清醒的机器人（含队长）的统计
function refreshStats() {
  const S = G.S;
  const team = ['round'];
  for (const b of S.bots) if (b.state !== 'dizzy') team.push(b.shape);
  S.stats = armyStats(team);
  return S.stats;
}
function squadCount() { return G.S.stats ? G.S.stats.count : 1; }
function squadPower() { return G.S.stats ? G.S.stats.power : 1; }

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
function floatText(x, y, text, color = '#ffe28a') {
  G.S.texts.push({ x, y, text, color, life: 1.3 });
}

// ---------------- 提示 ----------------
function hint(key, text, dur = 4.5) {
  if (G.seenHints.has(key)) return;
  G.seenHints.add(key);
  showBanner(text, dur);
}

// ---------------- 噪音爆发（蝙蝠、掉蛋等）----------------
function noiseBurst(x, y, amt, radius) {
  for (const d of G.S.dragons) {
    if (d.mode !== 'sleep') continue;
    const dd = hyp(d.x - x, d.y - y);
    if (dd > radius) continue;
    d.alert = Math.min(100, d.alert + amt * (1 - 0.6 * dd / radius) * d.hear);
  }
}

// ---------------- 主更新 ----------------
function update(dt) {
  const S = G.S, L = S.L, Ld = S.leader;
  S.t += dt;
  if (!S.over) S.timeLeft -= dt;
  S.shake = Math.max(0, S.shake - dt * 30);
  if (S.lullabyFx > 0) S.lullabyFx -= dt;

  // ---- 输入 ----
  let ix = 0, iy = 0;
  const K = Input.keys;
  if (K.w || K.arrowup) iy -= 1;
  if (K.s || K.arrowdown) iy += 1;
  if (K.a || K.arrowleft) ix -= 1;
  if (K.d || K.arrowright) ix += 1;
  if (!ix && !iy && Input.mouse.down) {
    const w = Render.screenToWorld(Input.mouse.x, Input.mouse.y);
    const dx = w.x - Ld.x, dy = w.y - Ld.y;
    if (hyp(dx, dy) > 16) { ix = dx; iy = dy; }
  }
  const il = hyp(ix, iy);
  if (il > 0) { ix /= il; iy /= il; }
  if (Ld.stun > 0 || S.over) { ix = 0; iy = 0; Ld.stun -= dt; }
  if (Ld.invuln > 0) Ld.invuln -= dt;

  const st = refreshStats();
  const power = st.power;
  const sneaking = !!(K.shift || Input.sneakToggle);
  const wantDash = !!K[' '] && !sneaking && il > 0;
  const dashing = wantDash && Ld.stamina > 0.05;
  if (dashing) { Ld.stamina = Math.max(0, Ld.stamina - dt); if (!Ld.dashing) SFX.dash(); Ld.regenWait = 0.5; }
  else { if (Ld.regenWait > 0) Ld.regenWait -= dt; else Ld.stamina = Math.min(Ld.maxStam, Ld.stamina + dt * 0.45); }
  Ld.dashing = dashing;
  S.moveMode = sneaking ? 'sneak' : dashing ? 'dash' : 'walk';

  let spd = 175;
  const modeK = sneaking ? 0.45 : dashing ? 1.65 : 1;
  spd *= modeK;
  if (S.carry) {
    // 力气比蛋重越多，搬得越快
    const ratio = S.carry.weight / power;
    const pen = 0.5 * Math.min(ratio, 1) + (ratio > 1 ? 0.25 * (ratio - 1) : 0);
    spd *= clamp(1 - pen, 0.3, 1);
  }
  S.modeSpeed = spd;
  const k = Math.min(1, dt * 11);
  Ld.vx += (ix * spd - Ld.vx) * k;
  Ld.vy += (iy * spd - Ld.vy) * k;
  Ld.x += Ld.vx * dt; Ld.y += Ld.vy * dt;
  collide(Ld, 15);
  const sp = hyp(Ld.vx, Ld.vy);
  if (sp > 20) { Ld.dirX = Ld.vx / sp; Ld.dirY = Ld.vy / sp; Ld.lookX = Ld.dirX; Ld.lookY = Ld.dirY; }
  animBot(Ld, dt, sp);

  // ---- 区域 ----
  const zi = zoneInfo(Ld.x, Ld.y);
  S.zinfo = zi;
  S.hidden = zi.hidden;
  S.inNest = hyp(Ld.x - L.nest.x, Ld.y - L.nest.y) < L.nest.r;
  if (zi.hidden) hint('hide', '躲进蘑菇丛：这里噪音很小，醒着的龙也看不见你。');
  if (zi.gravel && sp > 20) hint('gravel', '脚下是金币地毯，叮当响，噪音翻倍！踮脚走或者绕开。');
  if (zi.bridge && sp > 20) hint('bridge', '木桥嘎吱嘎吱……过桥时最好踮脚。');

  // ---- 噪音 ----
  let base = 0;
  if (sp > 12) base = (sneaking ? 6 : dashing ? 55 : 24) * clamp(sp / Math.max(1, spd), 0.3, 1.1);
  let carryM = 1;
  if (S.carry) carryM = 1 + 0.7 * Math.min(1.5, S.carry.weight / power);
  S.emission = base * carryM * zi.m * st.hush;
  S.emitSmooth = lerp(S.emitSmooth, S.emission, Math.min(1, dt * 6));

  // 脚步声 + 声波
  if (sp > 20) {
    S.stepT -= dt * (sp / 60);
    if (S.stepT <= 0) {
      S.stepT = 1;
      SFX.step(sneaking ? 'sneak' : dashing ? 'dash' : zi.gravel ? 'gravel' : zi.bridge ? 'bridge' : 'walk');
      if (S.emission > 3) S.ripples.push({ x: Ld.x, y: Ld.y + 4, r: 6, maxR: clamp(18 + S.emission * 3.2, 24, 340), life: 0.9, max: 0.9 });
      if (dashing) spawnDust(Ld.x, Ld.y + 6, 2);
    }
  }

  // ---- 跟随者 ----
  updateFollowers(dt, spd);

  // ---- 蛋 ----
  updateEggs(dt, power, sneaking);
  updateHatching(dt);

  // ---- 石门 ----
  updateGates(dt, power);

  // ---- 护盾：回窝补满 ----
  if (S.shieldFx > 0) S.shieldFx -= dt;
  if (S.inNest && S.shields < st.shields) {
    S.shields = st.shields;
    floatText(Ld.x, Ld.y - 54, `护盾补满 ×${S.shields}`, '#9fd3ff');
  }

  // ---- 金币 ----
  for (const c of S.coins) {
    if (c.taken) continue;
    c.spin += dt * 3;
    const dl = hyp(c.x - Ld.x, c.y - Ld.y);
    if (dl < 80) { const pull = (1 - dl / 80) * 340 * dt; c.x += (Ld.x - c.x) / dl * pull; c.y += (Ld.y - c.y) / dl * pull; }
    let got = dl < 26;
    if (!got) for (const b of S.bots) if (b.state !== 'dizzy' && hyp(b.x - c.x, b.y - c.y) < 20) { got = true; break; }
    if (got) {
      c.taken = true; S.coinsGot += c.v;
      SFX.coin(); floatText(c.x, c.y - 12, '+' + c.v, '#ffd84a');
      noiseBurst(c.x, c.y, 2.5 * Math.sqrt(c.v), 380);
      for (let i = 0; i < 4; i++) addParticle({ type: 'spark', x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-90, -20), g: 200, life: 0.5, max: 0.5, size: 3, color: '#ffe28a' });
    }
  }

  // ---- 龙 ----
  updateDragons(dt);

  // ---- 蝙蝠 ----
  updateBats(dt, sneaking, sp);

  // ---- 救回晕倒的伙伴 ----
  for (const b of S.bots) {
    if (b.state !== 'dizzy') continue;
    b.dizzyT += dt;
    b.vx *= Math.pow(0.02, dt); b.vy *= Math.pow(0.02, dt);
    b.x += b.vx * dt; b.y += b.vy * dt;
    collide(b, 13);
    const inNest = hyp(b.x - L.nest.x, b.y - L.nest.y) < L.nest.r;
    if (b.dizzyT > 0.7 && (hyp(b.x - Ld.x, b.y - Ld.y) < 38 || inNest)) {
      b.state = 'follow'; b.invuln = 1.2; b.pop = 0.6;
      SFX.rescue(); floatText(b.x, b.y - 30, '救回！', '#9ff0c0');
    } else if (b.dizzyT > 8) {
      // 自己醒过来，一路蹦回队伍
      b.state = 'follow'; b.invuln = 1.5; b.farT = 0;
      b.hop = { fx: b.x, fy: b.y, t: 0, dur: clamp(hyp(b.x - Ld.x, b.y - Ld.y) / 500, 0.5, 1.4) };
      floatText(b.x, b.y - 30, '我醒啦！', '#9ff0c0');
    }
  }

  // ---- 粒子 ----
  for (const p of S.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt;
    if (p.type === 'zzz') { p.vx *= 0.99; }
  }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const r of S.ripples) { r.life -= dt; r.r = lerp(r.r, r.maxR, Math.min(1, dt * 4)); }
  S.ripples = S.ripples.filter(r => r.life > 0);
  for (const t of S.texts) { t.life -= dt; t.y -= dt * 34; }
  S.texts = S.texts.filter(t => t.life > 0);

  // ---- 宝宝龙（终章）----
  if (S.baby) {
    const bb = S.baby;
    const tx = Ld.x - Ld.dirX * 50, ty = Ld.y - Ld.dirY * 40 - 10;
    bb.x = lerp(bb.x, tx, Math.min(1, dt * 3)); bb.y = lerp(bb.y, ty, Math.min(1, dt * 3));
    bb.t += dt;
  }

  // ---- 提示 ----
  if (S.maxAlert > 30 && !sneaking) hint('sneak', '龙听到动静了！按住 Shift（或按 C 切换）踮脚走，几乎没有声音。', 5);
  if (L.cycles) {
    for (const d of S.dragons) if (d.mode === 'sleep' && d.light && hyp(d.x - Ld.x, d.y - Ld.y) < d.hearR) {
      hint('light', '注意！这条龙的 Z 变成了黄色小字——它在浅睡，最容易被吵醒。等它变回蓝色大 Z 再动。', 5.5);
      break;
    }
  }
  if (S.timeLeft < 30 && !S.warned30 && !S.over) { S.warned30 = true; showBanner('天快亮了！还剩 30 秒', 3, 'danger'); }
  if (S.timeLeft < S.warnTick - 1 && S.timeLeft > 0 && !S.over) { S.warnTick = Math.ceil(S.timeLeft); if (S.warnTick <= 10) SFX.tick(); }

  // ---- 结束判定 ----
  if (!S.over) {
    if (!S.targetHit && S.score >= L.targets[0]) {
      S.targetHit = true; SFX.goal();
      const more = S.eggs.some(e => e.state === 'idle' || e.state === 'carried');
      if (more) showBanner('达到目标！回窝按 Enter 收工，或者继续搬蛋拿更多星星。', 5, 'good');
    }
    const left = S.eggs.some(e => e.state !== 'done');
    if (!left && !S.hatching && !S.hatchQueue.length) {
      if (S.endDelay == null) S.endDelay = S.mother ? 3.2 : 1.6;
      S.endDelay -= dt;
      if (S.endDelay <= 0) finishLevel(true);
    } else if (S.timeLeft <= 0) {
      S.timeLeft = 0;
      finishLevel(S.score >= L.targets[0]);
    }
  }

  // ---- 音乐 ----
  SFX.setMode(S.anyAwake ? 'chase' : S.maxAlert >= 55 ? 'tense' : 'calm');
}

function animBot(b, dt, sp) {
  b.phase += dt * (sp > 15 ? 6 + sp / 30 : 2);
  b.hopZ = sp > 15 ? Math.abs(Math.sin(b.phase)) * 4 : 0;
  if (b.pop < 1) b.pop = Math.min(1, b.pop + dt * 2.5);
  b.blinkT -= dt;
  if (b.blinkT <= 0) { b.blink = 0.14; b.blinkT = rand(2, 5); }
  if (b.blink > 0) b.blink -= dt;
}

function slotOffset(i, base) {
  let ring = 0, cap = 6, idx = i;
  while (idx >= cap) { idx -= cap; ring++; cap = 6 + ring * 6; }
  const r = base + ring * 25;
  const a = idx / cap * TAU + ring * 0.5 + 0.3;
  return [Math.cos(a) * r, Math.sin(a) * r * 0.8];
}

// ---------------- 队形：沿着队长走过的路排成纵队（像贪吃蛇）----------------
const ROW_GAP = 19, COL_GAP = 17;
function trailPoints(S) {
  const Ld = S.leader, tr = S.trail;
  const pts = [{ x: Ld.x, y: Ld.y, d: 0 }];
  let acc = 0, px = Ld.x, py = Ld.y;
  for (let k = tr.length - 1; k >= 0; k--) {
    const p = tr[k], seg = hyp(p.x - px, p.y - py);
    if (seg < 0.5) continue;
    acc += seg; pts.push({ x: p.x, y: p.y, d: acc }); px = p.x; py = p.y;
  }
  return pts;
}
// 路上距离队长 d 的点，以及指向队长的方向 (nx, ny)
function along(pts, d) {
  if (pts.length < 2) return { x: pts[0].x, y: pts[0].y, nx: G.S.leader.dirX, ny: G.S.leader.dirY };
  let lo = 1, hi = pts.length - 1;
  if (d >= pts[hi].d) {
    const a = pts[hi - 1], b = pts[hi], dx = a.x - b.x, dy = a.y - b.y, l = hyp(dx, dy) || 1;
    return { x: b.x, y: b.y, nx: dx / l, ny: dy / l };
  }
  while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m].d < d) lo = m + 1; else hi = m; }
  const a = pts[lo - 1], b = pts[lo], t = (d - a.d) / ((b.d - a.d) || 1);
  const dx = a.x - b.x, dy = a.y - b.y, l = hyp(dx, dy) || 1;
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), nx: dx / l, ny: dy / l };
}
function ringsFor(n) { let rings = 0, cap = 6; while (n > 0) { n -= cap; rings++; cap += 6; } return rings; }

function updateFollowers(dt, leaderSpd) {
  const S = G.S, Ld = S.leader, tr = S.trail;
  // 记录队长走过的路
  const last = tr[tr.length - 1];
  if (!last || hyp(Ld.x - last.x, Ld.y - last.y) > 6) tr.push({ x: Ld.x, y: Ld.y });
  // 只保留够用的长度
  let acc = 0, px = Ld.x, py = Ld.y, cutAt = 0;
  for (let k = tr.length - 1; k >= 0; k--) {
    acc += hyp(tr[k].x - px, tr[k].y - py); px = tr[k].x; py = tr[k].y;
    if (acc > S.trailNeed + 80) { cutAt = k; break; }
  }
  if (cutAt > 0) tr.splice(0, cutAt);

  const pts = trailPoints(S);
  const act = S.bots.filter(b => b.state !== 'dizzy');
  let dBase = 30, rest = act;
  if (S.carry) {
    // 抬蛋小组围着蛋，优先派大力士
    const e = S.carry, eggD = 22 + e.r;
    const p = along(pts, eggD);
    e.tx = p.x; e.ty = p.y;
    const sorted = act.slice().sort((a, b) => ROLES[b.shape].power - ROLES[a.shape].power);
    let need = e.weight - 1;
    const crew = [];
    for (const b of sorted) { if (need <= 0) break; crew.push(b); need -= ROLES[b.shape].power; }
    const crewSet = new Set(crew);
    crew.forEach((b, i) => { const [ox, oy] = slotOffset(i, e.r + 14); b.target = [e.x + ox, e.y + oy]; });
    dBase = eggD + e.r + 14 + ringsFor(crew.length) * 25;
    rest = act.filter(b => !crewSet.has(b));
  }
  const n = rest.length, cols = n < 12 ? 1 : n < 30 ? 2 : n < 50 ? 3 : 4;
  rest.forEach((b, j) => {
    const r = j / cols | 0, c = j % cols;
    const p = along(pts, dBase + r * ROW_GAP);
    const lat = (c - (cols - 1) / 2) * COL_GAP;
    b.target = [p.x - p.ny * lat, p.y + p.nx * lat];
  });
  S.trailNeed = dBase + Math.ceil(n / Math.max(1, cols)) * ROW_GAP + 40;

  const maxSp = Math.max(230, leaderSpd * 1.5);
  for (const b of act) {
    if (b.invuln > 0) b.invuln -= dt;
    const tx = b.target[0], ty = b.target[1];
    if (b.hop) {
      const h = b.hop; h.t += dt / h.dur;
      const t = Math.min(1, h.t);
      b.x = lerp(h.fx, tx, t); b.y = lerp(h.fy, ty, t); b.hopZ = Math.sin(t * Math.PI) * 70;
      if (t >= 1) { b.hop = null; b.farT = 0; collide(b, 13); }
      continue;
    }
    if (dt <= 0) continue;
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy);
    const want = Math.min(maxSp, d * 6);
    const vx = d > 0.5 ? dx / d * want : 0, vy = d > 0.5 ? dy / d * want : 0;
    const k = Math.min(1, dt * 10);
    b.vx += (vx - b.vx) * k; b.vy += (vy - b.vy) * k;
    b.x += b.vx * dt; b.y += b.vy * dt;
    // 分离（只推开很近的，队伍才挤得紧）
    for (const o of act) {
      if (o === b) continue;
      const ex = b.x - o.x, ey = b.y - o.y;
      if (ex > 18 || ex < -18 || ey > 18 || ey < -18) continue;
      const ed = hyp(ex, ey);
      if (ed < 18 && ed > 0.01) { const p = (18 - ed) * 0.5; b.x += ex / ed * p; b.y += ey / ed * p; }
    }
    const lx = b.x - Ld.x, ly = b.y - Ld.y, ld = hyp(lx, ly);
    if (ld < 22 && ld > 0.01) { const p = 22 - ld; b.x += lx / ld * p; b.y += ly / ld * p; }
    collide(b, 13);
    const sp = hyp(b.vx, b.vy);
    if (sp > 20) { b.lookX = b.vx / sp; b.lookY = b.vy / sp; }
    animBot(b, dt, sp);
    // 卡住离队太远就蹦回去
    if (d > 240) { b.farT += dt; if (b.farT > 1.0) b.hop = { fx: b.x, fy: b.y, t: 0, dur: clamp(d / 600, 0.45, 1.1) }; }
    else b.farT = 0;
  }
}

// ---------------- 蛋 ----------------
function updateEggs(dt, power, sneaking) {
  const S = G.S, Ld = S.leader, L = S.L;
  for (const e of S.eggs) {
    if (e.warnT > 0) e.warnT -= dt;
    if (e.state === 'idle') {
      e.wobble *= Math.pow(0.05, dt);
      e.lift = Math.max(0, e.lift - dt * 60);
      if (hyp(e.vx, e.vy) > 1) {
        e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= Math.pow(0.03, dt); e.vy *= Math.pow(0.03, dt);
        collide(e, e.r * 0.8);
      }
      if (!S.carry && Ld.stun <= 0 && !S.over && hyp(Ld.x - e.x, Ld.y - e.y) < e.r + 24) {
        if (power >= e.weight) {
          e.state = 'carried'; S.carry = e; e.tx = e.ty = null;
          SFX.pickup();
          if (e.type === 'mother') motherEnrage();
          else hint('carry', `搬起了${e.name}！蛋越重越吵——踮脚把它送回窝里。力气比蛋重越多，搬得越快。`, 4);
        } else if (e.warnT <= 0) {
          e.warnT = 2.2; e.wobble = 1; SFX.deny();
          showBanner(`${e.name}需要 ${e.weight} 点力气才搬得动（你现在 ${power}）。先去偷小一点的蛋壮大军团！`, 3);
        }
      }
    } else if (e.state === 'carried') {
      const tx = e.tx != null ? e.tx : Ld.x - Ld.dirX * 30, ty = e.ty != null ? e.ty : Ld.y - Ld.dirY * 22;
      const k = Math.min(1, dt * 10);
      e.x += (tx - e.x) * k; e.y += (ty - e.y) * k;
      e.lift = Math.min(12, e.lift + dt * 60);
      const sp = hyp(Ld.vx, Ld.vy);
      e.wobble = Math.sin(S.t * (sneaking ? 6 : 12)) * Math.min(1, sp / 100) * 0.6;
      if (power < e.weight) hint('heavy', '力气不够，搬得好吃力！碰一下晕倒的伙伴把它救回来。', 3.5);
      if (hyp(e.x - L.nest.x, e.y - L.nest.y) < L.nest.r - 12) deliverEgg(e);
    }
  }
}

function dropEgg(toss) {
  const S = G.S, e = S.carry;
  if (!e) return;
  e.state = 'idle'; S.carry = null;
  if (toss) { e.vx = rand(-120, 120); e.vy = rand(-120, 120); }
  e.wobble = 1;
  SFX.drop();
  noiseBurst(e.x, e.y, 10, 450);
  spawnDust(e.x, e.y + 10, 6);
  if (e.type === 'mother' && S.mother) {
    const m = S.mother;
    m.broodTarget = e;
    if (m.mode === 'awake') { m.mode = 'return'; m.attack = null; }
    showBanner('蛋掉了！龙母过去守着它了……等她睡熟再溜回来。', 4, 'danger');
  }
}

function deliverEgg(e) {
  const S = G.S;
  S.carry = null;
  e.state = 'hatching';
  S.score += e.pts;
  floatText(e.x, e.y - 50, `+${e.pts} 分`, '#ffe28a');
  SFX.pop();
  S.hatchQueue.push(e);
  // 窝是安全区：追来的龙失去兴趣
  for (const d of S.dragons) if (d.mode === 'awake' && !(d.type === 'mother')) d.awakeT = Math.min(d.awakeT, 1.5);
  if (e.type === 'mother' && S.mother) {
    const m = S.mother;
    m.mode = 'return'; m.attack = null; m.enraged = false; m.homeX = m.origX; m.homeY = m.origY;
  }
}

function updateHatching(dt) {
  const S = G.S, L = S.L;
  for (const e of S.hatchQueue) { if (e === (S.hatching && S.hatching.egg)) continue; e.x = lerp(e.x, L.nest.x + 40, dt * 3); e.y = lerp(e.y, L.nest.y - 30, dt * 3); }
  if (!S.hatching && S.hatchQueue.length) {
    const egg = S.hatchQueue.shift();
    S.hatching = { egg, t: 0, cracked: false, spawned: false };
  }
  const h = S.hatching;
  if (!h) return;
  const e = h.egg;
  h.t += dt;
  e.x = lerp(e.x, L.nest.x, Math.min(1, dt * 6)); e.y = lerp(e.y, L.nest.y - 6, Math.min(1, dt * 6));
  e.wobble = Math.sin(h.t * 30) * Math.min(1, h.t * 1.4) * 0.5;
  const big = e.type === 'mother';
  if (h.t > 0.85 && !h.cracked) {
    h.cracked = true; S.shake = big ? 14 : 6;
    SFX.crack(); SFX.fanfare();
    spawnStars(e.x, e.y - 20, big ? 90 : e.type === 'dragon' ? 50 : 26);
    for (let i = 0; i < 8; i++) addParticle({ type: 'shell', x: e.x, y: e.y - 20, vx: rand(-160, 160), vy: rand(-260, -80), g: 600, life: 1.2, max: 1.2, size: rand(6, 12), color: e.type === 'small' ? '#d6dde2' : '#e9c45a', rot: Math.random() * TAU, vr: rand(-10, 10) });
  }
  if (h.t > 0.95 && !h.spawned) {
    h.spawned = true;
    e.state = 'done';
    if (big) {
      S.baby = { x: e.x, y: e.y, t: 0 };
      showBanner('小龙破壳啦！它把你们的小队当成了家人。', 6, 'good');
    } else {
      const roles = e.hatch, n = roles.length;
      roles.forEach((shape, r) => {
        const nb = makeBot(e.x + (r - (n - 1) / 2) * 26, e.y + 10, shape, S.nextSkin++);
        nb.pop = 0.1;
        S.bots.push(nb);
      });
      const st = refreshStats();
      // 新的消音师会带来摇篮曲次数
      const lulAll = armyStats(['round', ...S.bots.map(b => b.shape)]).lullaby;
      if (lulAll > S.lullabyMax) { S.lullabyUses += lulAll - S.lullabyMax; S.lullabyMax = lulAll; }
      S.shields = Math.max(S.shields, st.shields);
      floatText(e.x, e.y - 70, `+${n} 伙伴！`, '#9ff0c0');
      // 第一次孵出某个职业时介绍它
      const intro = {
        square: '新职业：大力士！力气 2，一个顶两个——搬重蛋、推石门都靠它。',
        droplet: '新职业：消音师！全队脚步更轻；每 2 个消音师给 1 次摇篮曲（按 Q）。',
        hexagon: '新职业：盾卫！每个盾卫提供 1 层护盾，替全队挡一次龙火，回窝补满。',
      };
      const newRole = roles.find(s => intro[s] && !G.seenHints.has('role_' + s));
      if (newRole) hint('role_' + newRole, intro[newRole], 6);
      else if (!G.seenHints.has('hatch')) hint('hatch', `孵出新伙伴！军团 ${st.count} 个 · 力气 ${st.power}。孵出的伙伴会一直跟着你到下一关。`, 5);
      else if (S.eggs.some(x => x.state !== 'done')) {
        const names = [...new Set(roles)].map(s => ROLES[s].name).join('、');
        showBanner(`孵出 ${names}！军团 ${st.count} 个 · 力气 ${st.power}`, 2.4, 'good');
      }
    }
  }
  if (h.t > 2.1) S.hatching = null;
}

// ---------------- 龙 ----------------
function mouthPos(d) {
  const k = d.scale * 600 / 657;
  return { x: d.x + (d.facing === -1 ? -153 : 153) * k, y: d.y - 46 * k };
}

function wakeDragon(d, quiet) {
  const S = G.S, Ld = S.leader;
  if (d.mode === 'awake') return;
  d.mode = 'awake'; d.alert = 100; d.awakeT = 7.5; d.roarT = 1.0; d.attack = null; d.fireCD = 0.6;
  d.lastX = Ld.x; d.lastY = Ld.y; d.facing = Ld.x > d.x ? 1 : -1;
  S.shake = Math.max(S.shake, 12);
  SFX.roar();
  spawnDust(d.x, d.y + 40, 14, 'rgba(120,100,90,0.6)');
  if (d.type !== 'mother') for (const o of S.dragons) {
    if (o === d || o.mode !== 'sleep') continue;
    const dd = hyp(o.x - d.x, o.y - d.y);
    if (dd < 1000) o.alert = Math.min(99, o.alert + 35 * (1 - dd / 1400));
  }
  if (!quiet) {
    const lul = S.lullabyUses > 0 ? '（按 Q 放摇篮曲！）' : '';
    if (!G.seenHints.has('wake')) {
      G.seenHints.add('wake');
      showBanner('龙醒了！快逃回窝里——龙不敢进窝。搬着蛋跑不快，必要时按 E 扔下蛋。' + lul, 6, 'danger');
    } else showBanner('龙醒了！' + lul, 2.5, 'danger');
  }
}

function motherEnrage() {
  const S = G.S, m = S.mother;
  if (!m) return;
  m.enraged = true;
  if (m.origX == null) { m.origX = m.homeX; m.origY = m.homeY; }
  if (m.mode !== 'awake') wakeDragon(m, true);
  m.roarT = 1.4; m.awakeT = 99;
  showBanner('龙母醒了！！把蛋搬回窝！她舍不得喷火，但会拍地——看到红圈就冲刺（空格）躲开！', 6, 'danger');
}

function hitLeader(srcX, srcY, dropIt) {
  const S = G.S, Ld = S.leader;
  if (Ld.invuln > 0) return false;
  Ld.stun = 0.9; Ld.invuln = 2.0; S.hitsTaken++;
  const dx = Ld.x - srcX, dy = Ld.y - srcY, d = hyp(dx, dy) || 1;
  Ld.vx = dx / d * 280; Ld.vy = dy / d * 280;
  if (dropIt && S.carry) dropEgg(true);
  S.shake = Math.max(S.shake, 10);
  SFX.knock();
  for (let i = 0; i < 5; i++) addParticle({ type: 'star', x: Ld.x, y: Ld.y - 30, vx: rand(-80, 80), vy: rand(-120, -40), g: 200, life: 0.7, max: 0.7, size: 6, color: '#ffd84a', rot: 0, vr: 6 });
  return true;
}

function knockOut(b, srcX, srcY) {
  const S = G.S;
  if (b.state === 'dizzy' || b.invuln > 0) return false;
  b.state = 'dizzy'; b.dizzyT = 0; b.hop = null;
  const dx = b.x - srcX, dy = b.y - srcY, d = hyp(dx, dy) || 1;
  b.vx = dx / d * 240; b.vy = dy / d * 240;
  S.knockedTotal++;
  SFX.knock();
  hint('dizzy', '伙伴被打晕了！走过去碰一下就能马上救回来，不管它的话 8 秒后才会自己醒。', 4.5);
  return true;
}

// 盾卫的护盾：挡掉一整次攻击
function tryShield() {
  const S = G.S, Ld = S.leader;
  if (S.shields <= 0) return false;
  S.shields--; S.shieldFx = 0.7;
  Ld.invuln = Math.max(Ld.invuln, 1.2);
  SFX.shield();
  floatText(Ld.x, Ld.y - 56, S.shields > 0 ? `护盾挡住了！还剩 ${S.shields}` : '护盾挡住了！护盾用完了', '#9fd3ff');
  hint('shield', '盾卫的护盾挡住了这一击！回窝会把护盾补满。', 4);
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

function updateDragons(dt) {
  const S = G.S, Ld = S.leader, L = S.L;
  let maxA = 0, anyAwake = false;
  const motherCarry = S.carry && S.carry.type === 'mother';
  for (const d of S.dragons) {
    d.zzzT -= dt;
    if (d.drowsy > 0) d.drowsy -= dt;
    const dl = hyp(d.x - Ld.x, d.y - Ld.y);

    if (d.mode === 'sleep') {
      if (d.cycle) { d.cyc += dt; d.light = (d.cyc % 7) > 4.6; } else d.light = false;
      const r0 = 140 + 120 * d.scale;
      const f = dl < r0 ? 1 : dl > d.hearR ? 0 : Math.pow(1 - (dl - r0) / (d.hearR - r0), 1.2);
      const sm = d.cycle ? (d.light ? 1.6 : 0.5) : 1;
      // 龙母追击时，她的吼声盖过了脚步声
      const masked = motherCarry && S.mother && S.mother.mode === 'awake' && d !== S.mother ? 0.5 : 1;
      const gain = S.over ? 0 : S.emission * f * sm * d.hear * masked;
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
        addParticle({ type: 'zzz', x: d.x - 120 * k, y: d.y + 20 * k, vx: rand(-30, -10), vy: -28, life: 2.4, max: 2.4, size: (d.light ? 13 : 22) * (0.6 + k * 0.6), color: d.light ? '#ffd166' : '#9fd3ff' });
      }
    } else if (d.mode === 'awake') {
      anyAwake = true;
      if (d.roarT > 0) { d.roarT -= dt; d.facing = Ld.x > d.x ? 1 : -1; d.moving = false; }
      else {
        const enr = d.type === 'mother' && d.enraged && motherCarry;
        const visible = !S.inNest && dl < 780 && !(S.hidden && dl > 130);
        d.visible = visible;
        if (visible) { d.lastX = Ld.x; d.lastY = Ld.y; d.awakeT = Math.max(d.awakeT, enr ? 99 : 3.2); }
        if (visible && enr) {
          // 龙母追最近的伙伴（尾巴）
          let td = dl;
          for (const b of S.bots) { if (b.state === 'dizzy') continue; const bd = hyp(b.x - d.x, b.y - d.y); if (bd < td) { td = bd; d.lastX = b.x; d.lastY = b.y; } }
        }
        if (!enr && d.awakeT > 50) d.awakeT = 4;
        d.awakeT -= dt;
        if (d.fireCD > 0) d.fireCD -= dt;

        if (d.attack) updateAttack(d, dt);
        else {
          // 移动
          const spd = (enr ? 110 : d.speed) * (d.drowsy > 0 ? 0.4 : 1);
          const dx = d.lastX - d.x, dy = d.lastY - d.y, dd = hyp(dx, dy);
          const stop = visible ? (enr ? 70 : 110) : 24;
          d.moving = dd > stop;
          if (d.moving) { d.x += dx / dd * spd * dt; d.y += dy / dd * spd * dt; d.facing = dx > 0 ? 1 : -1; }
          else if (!visible) { // 嗅一嗅
            d.lastX = clamp(d.x + rand(-160, 160), 100, L.w - 100); d.lastY = clamp(d.y + rand(-120, 120), 100, L.h - 100);
          }
          // 开始攻击
          if (visible && d.fireCD <= 0) {
            if (enr) {
              // 龙母拍的是离她最近的那个——通常是队伍的尾巴
              let tgt = Ld, td = dl;
              for (const b of S.bots) { if (b.state === 'dizzy') continue; const bd = hyp(b.x - d.x, b.y - d.y); if (bd < td) { td = bd; tgt = b; } }
              if (td < 250) {
                const a = Math.atan2(tgt.y - d.y, tgt.x - d.x), reach = Math.min(td, tgt === Ld ? 175 : 225);
                d.attack = { kind: 'swipe', t: 0, x: d.x + Math.cos(a) * reach, y: d.y + Math.sin(a) * reach, r: 108 };
                d.facing = tgt.x > d.x ? 1 : -1; SFX.windup();
                if (tgt !== Ld) hint('tail', '龙母在拍队伍的尾巴！军团越长尾巴越危险——被拍晕的伙伴 8 秒后会自己跳回来。', 4.5);
              }
            } else if (dl < d.fireRange) {
              d.facing = Ld.x > d.x ? 1 : -1;
              const m = mouthPos(d);
              d.attack = { kind: 'fire', t: 0, ang: Math.atan2(Ld.y - m.y, Ld.x - m.x), fired: false };
              SFX.windup();
            }
          }
          // 身体碰撞
          if (dl < d.bodyR * 0.55 + 16 && Ld.invuln <= 0) {
            if (tryShield()) {
              const dx2 = Ld.x - d.x, dy2 = Ld.y - d.y, dd2 = hyp(dx2, dy2) || 1;
              Ld.vx = dx2 / dd2 * 300; Ld.vy = dy2 / dd2 * 300;
            } else if (hitLeader(d.x, d.y, !enr)) {
              let n = 0;
              for (const b of [...S.bots].sort((p, q) => hyp(p.x - d.x, p.y - d.y) - hyp(q.x - d.x, q.y - d.y))) { if (n >= 1) break; if (knockOut(b, d.x, d.y)) n++; }
            }
          }
        }
        if (d.awakeT <= 0 && !d.attack) {
          d.mode = 'return';
          if (d.type !== 'mother' || !d.broodTarget) showBanner('龙打了个哈欠，慢吞吞地回去睡了……', 2.5);
        }
      }
      // 不敢进窝
      const nd = hyp(d.x - L.nest.x, d.y - L.nest.y), minN = L.nest.r + d.bodyR * 0.6 + 30;
      if (nd < minN) { d.x = L.nest.x + (d.x - L.nest.x) / nd * minN; d.y = L.nest.y + (d.y - L.nest.y) / nd * minN; }
      d.x = clamp(d.x, 60, L.w - 60); d.y = clamp(d.y, 60, L.h - 60);
    } else if (d.mode === 'return') {
      d.attack = null;
      // 龙母会去守着掉在地上的蛋
      if (d.type === 'mother' && d.broodTarget && d.broodTarget.state === 'idle') {
        const e = d.broodTarget;
        d.homeX = clamp(e.x + 150, 200, L.w - 200); d.homeY = clamp(e.y - 110, 200, L.h - 200);
      }
      const dx = d.homeX - d.x, dy = d.homeY - d.y, dd = hyp(dx, dy);
      const spd = d.speed * 0.75;
      if (dd > 8) { d.x += dx / dd * Math.min(dd, spd * dt); d.y += dy / dd * Math.min(dd, spd * dt); d.facing = dx > 0 ? 1 : -1; d.moving = true; }
      else {
        d.mode = 'sleep'; d.alert = d.type === 'mother' ? 60 : 40; d.facing = -1; d.moving = false; d.broodTarget = null;
        d.cue55 = d.alert >= 55; d.cue80 = false;
      }
      // 回去的路上又被吵到
      if (d.type === 'mother' && motherCarry) { wakeDragon(d, true); d.roarT = 0.3; d.awakeT = 99; d.enraged = true; }
    }
    d.bob += dt * (d.moving ? 9 : 2);
    if (d.mode !== 'sleep') maxA = 100;
    else maxA = Math.max(maxA, d.alert);
  }
  S.maxAlert = maxA; S.anyAwake = anyAwake;
}

function updateAttack(d, dt) {
  const S = G.S, Ld = S.leader, a = d.attack;
  a.t += dt;
  d.moving = false;
  if (a.kind === 'fire') {
    if (a.t < 0.65) {
      // 瞄准（慢慢转向，可以侧身躲开）
      const m = mouthPos(d);
      const want = Math.atan2(Ld.y - m.y, Ld.x - m.x);
      let da = want - a.ang;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      a.ang += clamp(da, -0.9 * dt, 0.9 * dt);
      if (Math.random() < 0.5) addParticle({ type: 'spark', x: m.x + rand(-6, 6), y: m.y + rand(-6, 6), vx: rand(-20, 20), vy: rand(-40, -10), g: 0, life: 0.4, max: 0.4, size: rand(2, 4), color: '#ffb347' });
    } else if (a.t < 1.4) {
      if (!a.fired) { a.fired = true; SFX.fire(); S.shake = Math.max(S.shake, 5); }
      const m = mouthPos(d);
      const len = d.fireRange, half = 0.34;
      for (let i = 0; i < 3; i++) {
        const aa = a.ang + rand(-half, half) * 0.8, s = rand(260, 420);
        addParticle({ type: 'fire', x: m.x, y: m.y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, g: -20, life: len / s, max: len / s, size: rand(10, 20), color: Math.random() < 0.5 ? '#ff8c3a' : '#ffd166' });
      }
      const leaderIn = Ld.invuln <= 0 && inCone(Ld.x, Ld.y, m.x, m.y, a.ang, len, half);
      const botsIn = S.bots.filter(b => b.state !== 'dizzy' && b.invuln <= 0 && inCone(b.x, b.y, m.x, m.y, a.ang, len, half));
      if (!a.blocked && (leaderIn || botsIn.length) && !a.shieldTried) { a.shieldTried = true; a.blocked = tryShield(); }
      if (a.blocked) {
        if (Math.random() < 0.5) addParticle({ type: 'spark', x: Ld.x + rand(-30, 30), y: Ld.y - 20 + rand(-20, 20), vx: rand(-60, 60), vy: rand(-60, 0), g: 0, life: 0.4, max: 0.4, size: 4, color: '#9fd3ff' });
      } else {
        if (leaderIn) hitLeader(m.x, m.y, true);
        a.ko = a.ko || 0;
        for (const b of botsIn) if (a.ko < 3 && knockOut(b, m.x, m.y)) a.ko++;
      }
    } else { d.attack = null; d.fireCD = 2.6; }
  } else if (a.kind === 'swipe') {
    if (a.t >= 0.8 && !a.done) {
      a.done = true;
      SFX.swipe(); S.shake = Math.max(S.shake, 12);
      spawnDust(a.x, a.y, 16, 'rgba(160,130,110,0.7)');
      const leaderIn = Ld.invuln <= 0 && hyp(Ld.x - a.x, Ld.y - a.y) < a.r;
      const hit = S.bots.filter(b => b.state !== 'dizzy' && hyp(b.x - a.x, b.y - a.y) < a.r * 0.85)
        .sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y)).slice(0, 2);
      if ((leaderIn || hit.length) && tryShield()) { /* 护盾挡住 */ }
      else {
        if (leaderIn) hitLeader(a.x, a.y, true);
        hit.forEach(b => knockOut(b, a.x, a.y));
      }
    }
    if (a.t >= 1.15) { d.attack = null; d.fireCD = 2.2; }
  }
}

// ---------------- 蝙蝠 ----------------
function updateBats(dt, sneaking, sp) {
  const S = G.S, Ld = S.leader;
  const want = S.hidden ? 0 : sp < 15 ? 45 : sneaking ? 58 : 92;
  for (const b of S.bats) {
    b.flap += dt * 14;
    if (b.cd > 0) b.cd -= dt;
    if (b.alarm > 0) b.alarm -= dt;
    b.detR = lerp(b.detR, want, Math.min(1, dt * 5));
    // 沿路线飞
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
    b.faceX = dx >= 0 ? 1 : -1;
    // 发现：队长，或者队伍里任何一个伙伴走进光圈（尾巴也算）
    let seen = b.cd <= 0 && !S.over && hyp(Ld.x - b.x, Ld.y - (b.y + 30)) < b.detR;
    if (!seen && b.cd <= 0 && !S.over && b.detR > 1) {
      const r2 = b.detR * 0.75;
      for (const f of S.bots) if (f.state !== 'dizzy' && Math.abs(f.x - b.x) < r2 && hyp(f.x - b.x, f.y - (b.y + 30)) < r2) { seen = true; break; }
    }
    if (seen) {
      b.cd = 6; b.alarm = 1.4;
      SFX.bat();
      noiseBurst(b.x, b.y, 48, 760);
      S.ripples.push({ x: b.x, y: b.y, r: 10, maxR: 300, life: 1, max: 1, bat: true });
      if (!G.seenHints.has('bat')) hint('bat', '蝙蝠尖叫了！附近的龙被吵得快醒了。别碰蝙蝠脚下的光圈——踮脚时光圈会变小。', 5.5);
    }
  }
}

// ---------------- 石门 ----------------
function updateGates(dt, power) {
  const S = G.S, Ld = S.leader;
  for (const g of S.gates) {
    if (g.open) continue;
    if (g.warnT > 0) g.warnT -= dt;
    const [x, y, w, h] = g.rect;
    const cx = clamp(Ld.x, x, x + w), cy = clamp(Ld.y, y, y + h);
    const touching = hyp(Ld.x - cx, Ld.y - cy) < 27 && Ld.stun <= 0 && !S.over;
    if (touching && power >= g.power) {
      g.prog += dt / 1.3;
      if (Math.random() < 0.35) spawnDust(cx + rand(-20, 20), cy + rand(-10, 10), 1, 'rgba(150,140,130,0.6)');
      if (g.prog >= 1) openGate(g);
    } else {
      g.prog = Math.max(0, g.prog - dt * 0.8);
      if (touching && g.warnT <= 0) {
        g.warnT = 2.5; SFX.deny();
        showBanner(`这扇石门需要 ${g.power} 点力气（你现在 ${power}）。先去别处偷蛋，壮大军团再回来！`, 3.2);
      }
    }
    if (!G.seenHints.has('gate') && hyp(Ld.x - (x + w / 2), Ld.y - (y + h / 2)) < 260) {
      hint('gate', `石门！军团力气达到 ${g.power} 就能推开——顶着它别松手。推门会有点吵。`, 5);
    }
  }
}
function openGate(g) {
  const S = G.S;
  g.open = true;
  const [x, y, w, h] = g.rect, cx = x + w / 2, cy = y + h / 2;
  S.shake = Math.max(S.shake, 12);
  SFX.gate();
  noiseBurst(cx, cy, 28, 650);
  spawnDust(cx, cy, 26, 'rgba(150,140,130,0.7)');
  g.rubble = [];
  const r = seeded(Math.round(cx + cy));
  for (let k = 0; k < 9; k++) g.rubble.push({ x: x + r() * w, y: y + r() * h, s: 6 + r() * 10, rot: r() * TAU });
  floatText(cx, cy - 30, '轰隆！', '#f6ead0');
  showBanner('军团推开了石门！', 2.5, 'good');
}

// ---------------- 技能 ----------------
function useLullaby() {
  const S = G.S;
  if (!S || S.over) return;
  if (S.lullabyUses <= 0) {
    showBanner(S.lullabyMax > 0 ? '这一关的摇篮曲用完了' : '还没有消音师——孵出或改造消音师才能放摇篮曲', 2.2);
    return;
  }
  S.lullabyUses--;
  S.lullabyFx = 2.2;
  SFX.lullaby();
  for (const d of S.dragons) {
    if (d.mode === 'sleep') d.alert = Math.max(0, d.alert - 60);
    else if (d.mode === 'awake') {
      if (d.type === 'mother' && d.enraged && S.carry && S.carry.type === 'mother') d.drowsy = 5;
      else { d.mode = 'return'; d.attack = null; }
    }
  }
  for (let i = 0; i < 14; i++) addParticle({ type: 'note', x: S.leader.x, y: S.leader.y - 20, vx: Math.cos(i / 14 * TAU) * 160, vy: Math.sin(i / 14 * TAU) * 120 - 30, g: 0, life: 1.6, max: 1.6, size: 18, color: i % 2 ? '#ffd84a' : '#9fd3ff' });
  showBanner('♪ 摇篮曲飘过洞穴……龙们又犯困了', 3, 'good');
}

function tryFinishEarly() {
  const S = G.S;
  if (!S || S.over) return;
  if (S.inNest && S.score >= S.L.targets[0]) finishLevel(true);
  else if (S.score >= S.L.targets[0]) showBanner('回到窝里才能按 Enter 收工', 2);
}

function finishLevel(success) {
  const S = G.S, L = S.L, i = G.levelIndex;
  if (S.over) return;
  S.over = true;
  const all = S.eggs.every(e => e.state === 'done' || e.state === 'hatching');
  let stars = 0;
  if (success) stars = all ? 3 : S.score >= L.targets[1] ? 2 : 1;
  const prev = G.run.best[i] || 0;
  const bonus = success ? 5 * Math.max(0, stars - prev) : 0;
  const earned = success ? S.coinsGot + bonus : 0;
  // 军团：本关所有伙伴（晕倒的也带回家）+ 还没孵完的蛋
  const pending = [...S.hatchQueue];
  if (S.hatching && !S.hatching.spawned) pending.push(S.hatching.egg);
  const armyAfter = [...S.bots.map(b => b.shape), ...pending.flatMap(e => e.hatch)];
  const armyBefore = S.armyStart;
  if (success) {
    G.run.best[i] = Math.max(prev, stars);
    G.run.coins += earned;
    G.run.level = Math.max(G.run.level, Math.min(i + 1, LEVELS.length));
    G.run.army = armyAfter;
    G.run.peakArmy = Math.max(G.run.peakArmy || 0, armyAfter.length + 1);
  }
  saveGame();
  SFX.setMode(success ? 'win' : 'off');
  if (success) SFX.clear(); else SFX.fail();
  setTimeout(() => {
    if (G.S !== S || (G.phase !== 'play' && G.phase !== 'paused')) return; // 已经离开这一关
    UI.showResult({ success, stars, prev, bonus, earned, coinsGot: S.coinsGot, score: S.score, all, time: S.timeLeft, armyBefore, armyAfter: armyAfter.length + 1 });
  }, success ? 900 : 700);
}
