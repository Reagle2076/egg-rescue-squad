'use strict';
// =============================================================
// 蛋蛋大盗 v4 · 机器人、零件与关卡数据（见 v4_改动文档.md）
// 坐标单位是世界像素；zones 可以是圆 (r) 或矩形 (w,h)
// blocks = 实心石墙 [x,y,w,h]；gates = 需要力气才能推开的石门
// =============================================================

// 文字（名字、说明）都在 text.js 里，这里用 getter 取，方便以后切换语言

// 稀有度：只影响零件格和长相，基础力气都是 1
const RARITY = {
  normal:    { slots: 1, color: '#d9ccb4', get name() { return T('rarity.normal'); } },
  rare:      { slots: 2, color: '#bcd7f2', get name() { return T('rarity.rare'); } },
  legendary: { slots: 3, color: '#ffd166', get name() { return T('rarity.legendary'); } },
};

// 零件：关卡之间在工坊装，可叠加、可拆（拆下回仓库，不退钱）
const PART_ORDER = ['arm', 'pad', 'shield', 'bell'];
const PART_PRICE = { arm: 10, pad: 8, shield: 12, bell: 12 };
const PARTS = {};
for (const p of PART_ORDER) {
  PARTS[p] = {
    price: PART_PRICE[p],
    get name() { return T(`parts.${p}.name`); },
    get short() { return T(`parts.${p}.short`); },
    get desc() { return T(`parts.${p}.desc`); },
  };
}

// 性格：只决定在群里站哪、怎么动，不影响玩法
const PERSONALITY_ORDER = ['timid', 'curious', 'eager', 'sleepy'];
const PERSONALITIES = {};
for (const p of PERSONALITY_ORDER) {
  PERSONALITIES[p] = { get name() { return T(`pers.${p}.name`); }, get desc() { return T(`pers.${p}.desc`); } };
}

// 每颗蛋孵 1 个机器人，蛋的种类决定稀有度
const EGG_TYPES = {
  small:  { img: 'egg_small',  weight: 2, rarity: 'normal',    r: 20, w: 40, h: 55, glow: 'rgba(120,240,255,0.38)', dot: '#bfe9f0' },
  big:    { img: 'egg_big',    weight: 3, rarity: 'rare',      r: 26, w: 54, h: 72, glow: 'rgba(250,210,90,0.45)', dot: '#f2c94c' },
  dragon: { img: 'egg_dragon', weight: 5, rarity: 'legendary', r: 32, w: 64, h: 85, glow: 'rgba(105,240,255,0.55)', dot: '#59e0e8' },
  mother: { img: 'egg_dragon', weight: 8, rarity: 'legendary', r: 38, w: 78, h: 103, glow: 'rgba(255,180,80,0.65)', dot: '#ff9f43' },
};
for (const k in EGG_TYPES) Object.defineProperty(EGG_TYPES[k], 'name', { get() { return T('eggs.' + k); } });

// 可复现的伪随机
function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function cluster(seed, x, y, n, spread, v = 1) {
  const r = seeded(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread;
    out.push([x + Math.cos(a) * d, y + Math.sin(a) * d, v]);
  }
  return out;
}

// time = 时间限制（秒，天亮）；par = 目标用时（秒，★）
const LEVELS = [
  // ------------------------------------------------------------------ 1
  {
    id: 1,
    w: 1500, h: 880, time: 150, par: 75, cycles: false, dragonSpeed: 118,
    nest: { x: 230, y: 440, r: 110 },
    dragons: [{ x: 1120, y: 330, scale: 0.5, hear: 0.85 }],
    eggs: [['small', 690, 600], ['small', 1250, 580]],
    rocks: [[520, 230, 46], [600, 760, 40], [900, 470, 34], [1380, 190, 44], [1260, 790, 36], [420, 650, 28]],
    zones: [{ t: 'moss', x: 560, y: 470, r: 120 }, { t: 'moss', x: 1060, y: 600, r: 80 }],
    walls: [], blocks: [], gates: [], bats: [],
    coins: [...cluster(11, 700, 330, 5, 55), ...cluster(12, 960, 560, 4, 40), ...cluster(13, 1290, 420, 6, 55),
            ...cluster(14, 340, 730, 3, 35), ...cluster(15, 800, 790, 3, 40)],
  },
  // ------------------------------------------------------------------ 2
  {
    id: 2,
    w: 2200, h: 1250, time: 180, par: 105, cycles: false, dragonSpeed: 130,
    nest: { x: 270, y: 1000, r: 115 },
    dragons: [{ x: 1400, y: 520, scale: 0.62, hear: 1 }, { x: 1980, y: 1060, scale: 0.45, hear: 0.9 }],
    eggs: [['small', 1560, 850], ['big', 2040, 160]],
    rocks: [[640, 520, 46], [1150, 990, 44], [1900, 640, 48], [760, 960, 36], [1230, 250, 40], [420, 820, 32], [1700, 1150, 34]],
    blocks: [[1880, 46, 40, 110], [1880, 256, 274, 40]],
    gates: [{ x: 1880, y: 156, w: 40, h: 100, power: 4 }],
    zones: [
      { t: 'gravel', x: 1400, y: 560, r: 340 }, { t: 'gravel', x: 760, y: 690, w: 330, h: 200 },
      { t: 'moss', x: 480, y: 640, r: 105 }, { t: 'moss', x: 560, y: 380, r: 100 }, { t: 'moss', x: 830, y: 230, r: 105 },
      { t: 'moss', x: 1080, y: 170, r: 90 }, { t: 'moss', x: 650, y: 1110, r: 100 }, { t: 'moss', x: 950, y: 1120, r: 100 },
      { t: 'moss', x: 1260, y: 1070, r: 95 }, { t: 'moss', x: 1560, y: 1110, r: 90 },
    ],
    walls: [], bats: [],
    coins: [...cluster(21, 1300, 760, 8, 80), ...cluster(22, 1520, 330, 8, 80), ...cluster(23, 900, 760, 6, 90),
            ...cluster(24, 820, 240, 4, 60), ...cluster(25, 960, 1120, 4, 60), [1420, 830, 5], [1160, 470, 5], [1990, 860, 3],
            [2100, 100, 5], [1980, 210, 5]],
  },
  // ------------------------------------------------------------------ 3
  {
    id: 3,
    w: 2400, h: 1400, time: 210, par: 135, cycles: true, dragonSpeed: 135,
    nest: { x: 240, y: 700, r: 115 },
    dragons: [{ x: 1120, y: 330, scale: 0.55 }, { x: 1960, y: 1010, scale: 0.62 }],
    eggs: [['small', 1000, 580], ['big', 1640, 860], ['dragon', 2200, 1240]],
    rocks: [[520, 320, 44], [560, 1150, 48], [1160, 860, 44], [1560, 540, 40], [2010, 640, 44], [1880, 1300, 34], [2300, 1030, 40], [860, 700, 36]],
    blocks: [[2040, 1080, 120, 40], [2260, 1080, 94, 40], [2040, 1120, 40, 234]],
    gates: [{ x: 2160, y: 1080, w: 100, h: 40, power: 6 }],
    zones: [
      { t: 'shadow', x: 800, y: 330, r: 95 }, { t: 'shadow', x: 900, y: 1060, r: 100 }, { t: 'shadow', x: 1360, y: 700, r: 90 },
      { t: 'shadow', x: 1720, y: 380, r: 85 }, { t: 'shadow', x: 1620, y: 1220, r: 90 }, { t: 'shadow', x: 2180, y: 760, r: 80 },
      { t: 'moss', x: 450, y: 440, r: 90 }, { t: 'moss', x: 470, y: 980, r: 90 },
      { t: 'gravel', x: 1520, y: 770, w: 240, h: 190 },
    ],
    walls: [],
    bats: [
      { path: [[640, 450], [640, 980]], speed: 70 },
      { path: [[1300, 520], [1720, 640], [1360, 900]], speed: 80, loop: true },
      { path: [[1880, 420], [2250, 720]], speed: 75 },
    ],
    coins: [...cluster(31, 800, 330, 4, 60), ...cluster(32, 900, 1060, 5, 70), ...cluster(33, 1360, 700, 4, 60),
            ...cluster(34, 1720, 380, 4, 60), ...cluster(35, 1620, 1220, 4, 60), [1250, 520, 5], [2300, 560, 3],
            [2150, 1300, 5], [2290, 1180, 5]],
  },
  // ------------------------------------------------------------------ 4
  {
    id: 4,
    w: 2600, h: 1500, time: 240, par: 165, cycles: true, dragonSpeed: 135,
    nest: { x: 270, y: 760, r: 115 },
    walls: [[1100, 0, 100, 280], [1100, 380, 100, 640], [1100, 1120, 100, 380], [1200, 720, 650, 80], [1950, 720, 650, 80]],
    blocks: [[46, 1230, 150, 40], [306, 1230, 114, 40], [420, 1230, 40, 224]],
    gates: [{ x: 196, y: 1230, w: 110, h: 40, power: 9 }],
    dragons: [
      { x: 1480, y: 320, scale: 0.5, hear: 1.35, label: 'light' },
      { x: 1820, y: 1190, scale: 0.6 },
      { x: 2320, y: 380, scale: 0.55 },
    ],
    eggs: [['small', 1560, 580], ['small', 2380, 1000], ['big', 2020, 250], ['dragon', 250, 1370]],
    rocks: [[500, 400, 44], [560, 1230, 44], [1450, 930, 44], [2480, 200, 36], [1700, 470, 36], [2470, 1330, 38], [860, 720, 36], [1650, 1050, 36]],
    zones: [
      { t: 'bridge', x: 1100, y: 280, w: 100, h: 100 }, { t: 'bridge', x: 1100, y: 1020, w: 100, h: 100 }, { t: 'bridge', x: 1850, y: 720, w: 100, h: 80 },
      { t: 'gravel', x: 1200, y: 240, w: 150, h: 180 }, { t: 'gravel', x: 1850, y: 800, w: 100, h: 140 },
      { t: 'shadow', x: 1380, y: 1220, r: 85 }, { t: 'shadow', x: 2060, y: 980, r: 90 },
      { t: 'shadow', x: 1790, y: 330, r: 78 }, { t: 'shadow', x: 2200, y: 600, r: 75 }, { t: 'shadow', x: 800, y: 1100, r: 90 },
      { t: 'moss', x: 600, y: 520, r: 100 }, { t: 'moss', x: 640, y: 1000, r: 100 },
    ],
    bats: [
      { path: [[1270, 900], [1270, 1350]], speed: 70 },
      { path: [[1600, 560], [2150, 560]], speed: 80 },
      { path: [[2000, 950], [2450, 1250]], speed: 75 },
    ],
    coins: [...cluster(41, 720, 500, 4, 60), ...cluster(42, 800, 1100, 4, 60), ...cluster(43, 1700, 330, 5, 60),
            ...cluster(44, 1600, 1250, 6, 70), ...cluster(45, 2200, 1100, 5, 70), [1270, 330, 5], [2300, 600, 5],
            [130, 1400, 5], [350, 1420, 5]],
  },
  // ------------------------------------------------------------------ 5
  {
    id: 5,
    w: 2800, h: 1600, time: 300, par: 210, cycles: true, dragonSpeed: 135,
    nest: { x: 290, y: 1320, r: 120 },
    dragons: [
      { x: 2420, y: 380, scale: 0.95, hear: 0.8, hearR: 620, type: 'mother', label: 'mother' },
      { x: 1250, y: 820, scale: 0.55 },
      { x: 1920, y: 1240, scale: 0.55 },
    ],
    eggs: [['small', 650, 600], ['small', 1050, 1380], ['big', 1520, 360], ['big', 1540, 1020], ['mother', 2200, 600]],
    rocks: [[520, 850, 48], [900, 380, 44], [1360, 1440, 40], [1720, 280, 44], [2560, 880, 48], [2450, 1300, 44], [1100, 640, 38], [2050, 1060, 40]],
    blocks: [], gates: [],
    zones: [
      { t: 'gravel', x: 2320, y: 520, r: 250 },
      { t: 'moss', x: 1960, y: 430, r: 85 }, { t: 'moss', x: 600, y: 1100, r: 100 }, { t: 'moss', x: 420, y: 760, r: 90 },
      { t: 'shadow', x: 1950, y: 830, r: 90 }, { t: 'shadow', x: 1560, y: 680, r: 85 }, { t: 'shadow', x: 1150, y: 1120, r: 95 },
      { t: 'shadow', x: 760, y: 1250, r: 90 }, { t: 'shadow', x: 1000, y: 450, r: 85 },
    ],
    walls: [],
    bats: [
      { path: [[820, 700], [1300, 430]], speed: 70 },
      { path: [[1620, 880], [2150, 880]], speed: 85 },
    ],
    coins: [...cluster(51, 1000, 450, 5, 60), ...cluster(52, 760, 1250, 4, 60), ...cluster(53, 1500, 1300, 5, 70),
            ...cluster(54, 1900, 500, 4, 50), ...cluster(55, 1150, 1120, 4, 60), [2350, 720, 5], [2520, 560, 5], [1560, 680, 3]],
  },
];

// 每关的名字、简介、提示从 text.js 取
for (const L of LEVELS) {
  Object.defineProperties(L, {
    name: { get() { return T(`levels.${L.id}.name`); } },
    en: { get() { return T(`levels.${L.id}.en`); } },
    flavor: { get() { return T(`levels.${L.id}.flavor`); } },
    tips: { get() { return T(`levels.${L.id}.tips`); } },
  });
}
