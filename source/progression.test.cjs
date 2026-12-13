'use strict';
// node progression.test.cjs  检查计时边界、重玩、读档，以及仅靠移动输入的五关连续救援。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dt = 1 / 60;
const noop = () => {};
let result = null;
const storage = new Map(), messages = [];
const env = vm.createContext({
  SFX: new Proxy({}, {get: () => noop}),
  Render: {prepareLevel: noop, screenToWorld: (x, y) => ({x, y})},
  localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)},
  showBanner: s => messages.push(s), bannerT: 0,
  setTimeout: fn => fn(),
  UI: {showResult: r => { result = r; }},
});
for (const name of ['text', 'levels', 'game']) {
  const file = path.join(__dirname, 'js', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), env, {filename: file});
}
const {G, Input, update, startLevel, pickUp, wakeDragon, loadGame, saveGame, makeRobotData} =
  vm.runInContext('({G, Input, update, startLevel, pickUp, wakeDragon, loadGame, saveGame, makeRobotData})', env);
function fresh() {
  vm.runInContext('Math.random = seeded(1); G.run = newRun(); G.seenHints.clear()', env);
  G.phase = 'play';
}
function start(i) {
  result = null;
  messages.length = 0;
  startLevel(i);
  return G.S;
}
function advance(frames) {
  for (let n = 0; n < frames && !G.S.over; n++) update(dt);
}

// 边界夹具。两颗蛋在同一帧进窝，第二颗要排队；第一帧不直接改送达计数或过关状态。
function bothAtNest(elapsed, wakes = 0) {
  const S = start(0);
  S.timeLeft = S.timeMax - elapsed + dt;
  S.wakes = wakes;
  for (const e of S.eggs) {
    e.x = S.group.x; e.y = S.group.y;
    pickUp(e);
  }
  advance(1);
  if (!S.over) {
    assert.equal(S.delivered, 2);
    assert.ok(S.hatching && S.hatchQueue.length === 1);
    assert.ok(S.rescueEnd);
    const left = S.timeLeft;
    wakeDragon(S.dragons[0], true, false);
    advance(180);
    assert.equal(S.timeLeft, left);
    assert.equal(S.wakes, wakes);
    assert.equal(result, null, '必须等待排队的伙伴出现');
    advance(300);
  }
  return result;
}
for (const [time, stars] of [[75-dt,3], [75,3], [75+dt,2], [150-dt,2], [150,2], [150+dt,0]]) {
  fresh();
  for (const r of G.run.robots) r.parts.push('arm');
  const r = bothAtNest(time);
  assert.equal(r.stars, stars, '目标时刻 ' + time);
  assert.equal(r.success, !!stars);
  assert.equal(r.delivered, stars ? 2 : 0);
  assert.ok(Math.abs(r.elapsed - Math.min(150, time)) < 1e-6);
  assert.equal(loadGame().run.robots.length, stars ? 4 : 2);
}
// 不足一帧也不能补走一个完整步长。
assert.equal(bothAtNest(150 + dt / 2).success, false);
assert.equal(bothAtNest(50, 1).stars, 2);
const roster = JSON.stringify(G.run.robots);
G.run = loadGame().run;
assert.equal(bothAtNest(49).bonus, 5);
assert.ok(messages.some(s => s.includes(G.run.robots[2].name)));
assert.equal(bothAtNest(48).bonus, 0);
assert.equal(JSON.stringify(G.run.robots), roster);
assert.equal(G.run.bestTime[0], 48);

// 从新档按顺序进行。模拟桌面全图点击，第三列为按下时步态（1 踮脚，2 走，省略即点目标）。
// 数字单独出现时为原地等待的秒数。通关期间不增减队员、不改地图、不购买零件。
const routes = [
  [],
  [[800,1120],[1450,1080],[1560,850,2],[1450,1080,2],[800,1120],[270,1000],1,
   [500,460],[850,180],[1620,140],[1820,210,1],[2020,205,1],[2040,160,1],[1800,200,1],[1570,140,1],[830,180],[480,470],[270,1000]],
  [[640,610,2],[1000,580,1],[640,610,1],[240,700],1,
   [620,610,2],[1370,690,1],[1640,860,1],[1370,690,1],[620,610,1],[240,700],2,
   [620,610,2],[1370,690,1],[1830,570,1],[2120,540,2],[2250,780,1],[2210,1240,1],[2210,730,1],
   [2170,540,1],[1690,615,2],[1370,690,1],[620,610,1],[240,700]],
  [[250,1370],[250,760],2,[1000,1070],[1380,1070,1],[1470,830,1],[1890,870,1],[1898,625,1],
   [2020,250,1],[2110,570,1],[1560,580,1],[1895,635,1],[1900,900,1],[2380,1000,1],[1900,900,1],
   [1550,840,1],[1310,860,1],[1300,1070,1],[950,1070,1],[270,760]],
  [[430,730],[650,600],[900,480,2],[1240,425,1],[1520,360,1],[1640,600,1],[1540,1020,1],[1050,1380,1],[290,1320],10,
   [760,1250],[920,900,2],[975,555,1],[1290,475,1],[1900,460,1],[2200,600,1],
   [1750,700],[1380,610],[1070,500,2],[860,850,2],[780,1160,2],[290,1320]],
];
const first = [[16,690,600],[151,300,465],[545,852,539],[665,1250,580],[842,760,681],[897,994,634],
  [972,720,620],[1092,330,455],[1195,279,455]];
fresh();
for (let i = 0; i < routes.length; i++) {
  const S = start(i), g = S.group;
  if (i === 0) {
    let last = 0;
    for (const [frame,x,y] of first) {
      advance(frame-last); last = frame;
      Input.press = {x, y};
    }
  }
  for (const row of routes[i]) {
    if (typeof row === 'number') { advance(row*60); continue; }
    const [x,y,tier] = row;
    Input.press = {x, y};
    if (tier) {
      const k = (tier === 1 ? 75 : 250) / Math.hypot(x-g.x, y-g.y);
      Input.press = {x: g.x+(x-g.x)*k, y: g.y+(y-g.y)*k};
      Object.assign(Input.mouse, {down: true, x, y});
    }
    for (let t = 0; t < 1300 && !S.over; t++) {
      update(dt);
      if (Math.hypot(x-g.x,y-g.y)<17) break;
    }
    Input.mouse.down = false;
  }
  advance(720);
  assert.ok(result?.success, '未完成第 ' + (i+1) + ' 关，送达 ' + S.delivered);
  assert.equal(result.delivered, S.eggs.length);
  assert.equal(result.stars, 3, '第 ' + (i+1) + ' 关');
  G.run = loadGame().run;
  assert.equal(G.run.robots.length, [4,6,9,13,18][i]);
  assert.equal(new Set(G.run.robots.slice(2).map(r => r.eggId)).size, G.run.robots.length - 2);
  console.log('第', i+1, '关', result.elapsed.toFixed(2), '秒', result.stars, '星', G.run.robots.length, '人');
}

// 模拟旧档，保留已经重复救回的成员、名字和装备，再次过关不再增员。
for (const bot of G.run.robots) delete bot.eggId;
const extra = makeRobotData('normal', G.run);
extra.parts.push('shield');
G.run.robots.push(extra);
saveGame();
G.run = loadGame().run;
assert.equal(new Set(G.run.robots.map(r => r.eggId).filter(Boolean)).size, 16);
const old = JSON.stringify(G.run.robots);
assert.equal(bothAtNest(60).armyAfter, 19);
assert.equal(JSON.stringify(loadGame().run.robots), old);
console.log('计时、孵化队列、重玩补星、连续通关、旧档回归测试通过。');

