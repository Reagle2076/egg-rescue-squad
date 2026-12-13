'use strict';
// node language.test.cjs — compare both complete dictionaries and exercise a live save.
const fs = require('node:fs'), path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const storage = new Map(), noop = () => {};
const env = vm.createContext({
  localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)},
  document: {addEventListener:noop, getElementById:()=>({}), querySelectorAll:()=>[], documentElement:{}},
  Render: {prepareLevel:noop, refreshLanguage:noop}, UI: {refreshLanguage:noop},
  SFX: new Proxy({}, {get:()=>noop}),
});
const run = code => vm.runInContext(code, env);
for (const name of ['text','english','menu-text','language','levels','game']) {
  const file = path.join(__dirname,'js',name+'.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), env, {filename:file});
}
let count = 0;
const vars = s => [...new Set([...s.matchAll(/\{(\w+)(?:\|[^}]+)?\}/g)].map(m=>m[1]))].sort();
function compare(zh,en,k='') {
  if(typeof zh !== 'string') {
    assert.equal(Array.isArray(zh),Array.isArray(en),k);
    assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort(),k);
    for(const key in zh) compare(zh[key],en[key],k?k+'.'+key:key);
    return;
  }
  assert.equal(typeof en,'string',k);
  assert.ok(en.trim(),k);
  assert.doesNotMatch(en,/\p{Script=Han}/u,k);
  assert.deepEqual(vars(zh),vars(en),k);
  for(const n of [0,1,2]) {
    const args = Object.fromEntries(vars(zh).map(v=>[v,n]));
    assert.doesNotMatch(run('T('+JSON.stringify(k)+','+JSON.stringify(args)+')'),/[{}]/,k);
  }
  count++;
}
assert.equal(run('LANG'),'en');
compare(run('TEXT.zh'),run('TEXT.en'));
assert.equal(run("T('hud.carrying',{n:1})"),'Carrying 1 egg');
assert.equal(run("T('hud.carrying',{n:2})"),'Carrying 2 eggs');
assert.equal(run("new Set(TEXT.en.names).size"),run("TEXT.zh.names.length"));
assert.equal(run("TEXT.zh.names.every((name,i)=>botName({name})===TEXT.en.names[i])"),true);
assert.equal(run("botName({name:'小41'})"),'Bot 41');
run(`changeLanguage('zh');
  G.run.robots[0].name='豆豆';
  G.run.robots[0].parts=['bell'];
  G.run.coins=37;
  G.run.level=1;
  G.run.best[0]=3;
  saveGame();
  G.run=loadGame().run;
  startLevel(4);
  G.phase='paused';
  const original=G.S;
  const before=JSON.stringify(G.run);
  const oldEgg=G.S.eggs[4], oldDragon=G.S.mother;
`);
const save = storage.get('eh4_paper_adventure_1');
assert.ok(save);
assert.equal(run('preferredLanguage()'),'zh');
assert.equal(run('oldEgg.name'),'龙母抱着的龙纹蛋');
assert.equal(run('oldDragon.label'),'龙母');
run("changeLanguage('en')");
assert.equal(run('preferredLanguage()'),'en');
assert.equal(run("botName(G.run.robots[0])"),'Bean');
assert.equal(run('oldEgg.name'),'Mother’s Egg');
assert.equal(run('oldDragon.label'),'Dragon Mother');
assert.equal(run('document.title'),'Egg Rescue Squad');
assert.equal(run('document.documentElement.lang'),'en');
run("changeLanguage('zh')");
assert.equal(run('botName(G.run.robots[0])'),'豆豆');
assert.equal(run('G.S===original && before===JSON.stringify(G.run)'),true);
assert.equal(storage.get('eh4_paper_adventure_1'),save);
assert.equal(run('document.documentElement.lang'),'zh-CN');
console.log(count+' paired strings, plurals, names, live labels, saved progress and language preference passed.');
