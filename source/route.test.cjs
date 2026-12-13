'use strict';
// node route.test.cjs  用 64 组随机数种子检查第一关的抬蛋、孵化和三星流程。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const project = __dirname;
const clicks = [[16,690,600],[151,300,465],[545,852,539],[665,1250,580],[842,760,681],[897,994,634],[972,720,620],[1092,330,455],[1195,279,455]];
const noop = () => {};
const env = vm.createContext({
  clicks,
  SFX: new Proxy({}, {get: () => noop}),
  Render: {prepareLevel: noop, screenToWorld: (x, y) => ({x, y})},
  showBanner: noop, bannerT: 0,
  // 游戏在结算前有 900 ms 的展示延迟。测试只检查最终分数。
  setTimeout: fn => fn(),
  UI: {showResult: result => {env.result = result;}},
});
for (const name of ['text', 'levels', 'game']) {
  const file = path.join(project, 'js', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), env, {filename: file});
}
const play = vm.runInContext(`(seed) => {
  Math.random = seeded(seed);
  G.run = newRun();
  Object.assign(G.run.robots[0], {shape:'round', color:'coral', personality:'curious'});
  Object.assign(G.run.robots[1], {shape:'square', color:'mint', personality:'timid'});
  G.phase = 'play';
  G.seenHints.clear();
  startLevel(0);
  const S = G.S;
  const spawn = [S.group.x, S.group.y];
  let step = 0, peak = 0, peakFrame = 0, prevCount = 2, prevDeliveries = 0;
  let previousState = '', count = 0, prevCracked = false;
  const events = {};
  for (let frame = 0; frame < 60 * 40 && !S.over; frame++) {
    if (clicks[step]?.[0] === frame) {
      const [,x,y] = clicks[step++];
      Input.press = {x, y};
    }
    update(1 / 60);
    count++;
    if (S.maxAlert > peak) {peak = S.maxAlert; peakFrame = frame;}
    const current = S.carried[0];
    const state = current?.homeX;
    if (state && previousState !== state) events['picked' + state] = frame;
    if (current && current.lift >= 27) events['lifted' + state] ??= frame;
    if (state === 1250 && S.zinfo.moss) events.moss ??= frame;
    if (S.maxAlert >= 55) events.stir ??= frame;
    if (S.delivered > prevDeliveries) events['delivered' + S.delivered] = frame;
    if (S.hatching?.cracked && !prevCracked) events['cracked' + S.delivered] = frame;
    if (S.bots.length > prevCount) events['team' + S.bots.length] = frame;
    previousState = state;
    prevDeliveries = S.delivered;
    prevCracked = !!S.hatching?.cracked;
    prevCount = S.bots.length;
  }
  return {spawn, step, events, count, peak, peakFrame, knocks:S.knockedTotal, bots:S.bots.length, coins:S.coinsGot};
}`, env);

const windows = {};
let peakAll = 0;
for (let seed = 1; seed <= 64; seed++) {
  env.result = null;
  const report = play(seed);
  assert.equal(report.spawn.join(','), '230,440');
  assert.equal(report.step, clicks.length);
  assert.equal(report.knocks, 0);
  assert.equal(report.bots, 4);
  assert.ok(report.peak < 100);
  assert.ok(env.result?.success, '未完成关卡，seed=' + seed);
  assert.equal(env.result.delivered, 2);
  assert.equal(env.result.wakes, 0);
  assert.equal(env.result.stars, 3);
  assert.ok(Math.abs(env.result.elapsed - (report.events.delivered2 + 1) / 60) < 1e-6,
    '成绩须锁定在最后一颗蛋送达的那一帧');
  assert.ok(report.events.team4 > report.events.delivered2 && report.count > report.events.team4);
  peakAll = Math.max(peakAll, report.peak);
  for (const [key, frame] of Object.entries({...report.events, peakFrame:report.peakFrame, finished:report.count - 1})) {
    const range = windows[key] ||= [frame, frame];
    range[0] = Math.min(range[0], frame);
    range[1] = Math.max(range[1], frame);
  }
  if (seed === 1) console.log({report, result:env.result});
}
console.log({passed:64, peakAll, windows});
