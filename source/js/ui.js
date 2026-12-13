'use strict';
// =============================================================
// 救蛋小分队 · 界面与输入
// =============================================================
const $ = id => document.getElementById(id);
const screenEl = $('screen');
const hudEl = $('hud');
const bannerEl = $('banner');
let bannerT = 0;

function showBanner(text, dur = 3, kind = '') {
  const S=G.S;
  if(G.phase==='play'&&S){
    // 警报出现时，先留出反应时间。破壳消息仍可在送达后显示。
    if(kind!=='danger'&&!S.rescueEnd&&bannerT>0&&bannerEl.classList.contains('danger'))return false;
    if(kind===''&&!S.rescueEnd&&S.dragons.some(d=>d.attack&&!d.attack.done))return false;
    if(S.anyAwake||kind==='danger')dur=Math.min(3.2,dur);
  }
  bannerEl.textContent = text;
  bannerEl.classList.remove('yield-space');
  bannerEl.className = 'show ' + kind;
  bannerT = dur;
  return true;
}
function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function starStr(n, total = 3) { return '★'.repeat(n) + '☆'.repeat(Math.max(0, total - n)); }
// 零件只显示在界面槽位中。
function partChip(p, extra = '') { return `<span class="part-chip p-${p} ${extra}" title="${PARTS[p].name}"><img src="${media['part_'+p]}" alt="${T('partChar.' + p)}"></span>`; }
// 浅色卡片上用的稀有度文字颜色
const RAR_INK = { normal: '#7a6a55', rare: '#2f6aa8', legendary: '#b8700a' };
function robotPower(r) { return 1 + r.parts.filter(p => p === 'arm').length; }
function armySummary(robots) {
  const n = { normal: 0, rare: 0, legendary: 0 }, parts = { arm: 0, pad: 0, shield: 0, bell: 0 };
  let power = 0;
  for (const r of robots) { n[r.rarity]++; power += robotPower(r); for (const p of r.parts) parts[p]++; }
  return { count: robots.length, power, n, parts };
}

// 机器人画像：HTML 里放 <canvas data-rid="id">，插入后统一画
function botCanvas(r, size = 56, cls = '') {
  return `<canvas class="bot-cv ${cls}" data-rid="${r.id}" width="${size * 2}" height="${size * 2}" style="width:${size}px;height:${size}px"></canvas>`;
}
function paintBots(root, robots) {
  const byId = new Map(robots.map(r => [String(r.id), r]));
  root.querySelectorAll('canvas[data-rid]').forEach(cv => {
    const r = byId.get(cv.dataset.rid);
    if (!r) return;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    const size = cv.width * 0.6;
    const fake = { data: r, x: cv.width / 2, y: cv.height * 0.88, vx: 0, pop: 1, hopZ: 0, state: 'ok', blink: 0, lookX: 0.3, lookY: 0.2, phase: 0 };
    Render.drawBot(fake, 0, { ctx: c, size });
  });
}

const UI = (() => {
  function show(html, cls = '') {
    bannerEl.className = ''; bannerT = 0;
    screenEl.innerHTML = html;
    screenEl.className = 'screen show ' + cls;
  }
  function hide() { screenEl.className = 'screen'; screenEl.innerHTML = ''; }

  // ---------------- 标题 ----------------
  function title() {
    G.phase = 'title';
    G.S = null;
    hudEl.classList.add('hidden');
    SFX.setMode('calm'); SFX.setDawn(false);
    const sv = loadGame();
    const canCont = sv && sv.run.level > 0 && sv.run.level <= LEVELS.length;
    const bots = ['round_coral', 'square_mint', 'droplet_yellow', 'hexagon_blue', 'round_orange']
      .map((b, i) => `<img class="t-bot" style="--i:${i}" src="${media['face_'+b.split('_')[1]]}" alt="">`).join('');
    show(`
      <div class="title-wrap">
        ${languageButton()}
        <img class="t-dragon" src="${media.sleep}" alt="">
        <div class="t-z">Z<span>z</span><i>z</i></div>
        <div class="title-card">
          <div class="t-kicker">${T('game.kicker')}</div>
          <h1>${T('game.name')}</h1>
          <div class="t-en">${T('menu.ribbon')}</div>
          <p class="t-sub">${T('game.sub')}</p>
          <div class="t-btns">
            ${canCont ? `<button class="btn primary alt" data-act="cont">${sv.run.level===LEVELS.length?T('menu.selectLevel'):T('ui.cont', { n: sv.run.level + 1 })}</button>` : ''}
            <button class="btn ${canCont ? '' : 'primary'}" data-act="new">${T(canCont ? 'ui.restart' : 'ui.start')}</button>
            <button class="btn" data-act="help">${T('ui.help')}</button>
          </div>
          <div class="t-meta">${T('game.meta')}</div>
        </div>
        <div class="t-squad">${bots}<img class="t-egg" src="${media.egg}" alt=""></div>
      </div>`, 'title');
    screenEl.querySelector('[data-act=new]').onclick = () => {
      SFX.init(); SFX.click();
      if (canCont && !window.confirm(T('ui.confirmRestart'))) return;
      G.run = newRun(); G.seenHints = new Set(); saveGame();
      intro(0);
    };
    const c = screenEl.querySelector('[data-act=cont]');
    if (c) c.onclick = () => {
      SFX.init(); SFX.click();
      G.run = sv.run; G.seenHints = new Set(sv.hints || []);
      if(G.run.level===LEVELS.length)levelSelect();else shop(G.run.level);
    };
    screenEl.querySelector('[data-act=help]').onclick = () => { SFX.init(); SFX.click(); help(); };
  }

  function controlsHTML() {
    const k = 'ui.keys.';
    return `
      <div class="keys">
        <div><kbd>${T(k + 'click')}</kbd><span>${T(k + 'clickD')}</span></div>
        <div><kbd>${T(k + 'drag')}</kbd><span>${T(k + 'dragD')}</span></div>
        <div><span class="tier sneak">${T(k + 'near')}</span><span>${T(k + 'nearD')}</span></div>
        <div><span class="tier walk">${T(k + 'mid')}</span><span>${T(k + 'midD')}</span></div>
        <div><span class="tier dash">${T(k + 'far')}</span><span>${T(k + 'farD')}</span></div>
        <div><kbd>V</kbd><span>${T('menu.view')}</span><kbd>P</kbd><kbd>Esc</kbd><span>${T(k + 'pause')}</span><kbd>M</kbd><span>${T(k + 'mute')}</span></div>
      </div>`;
  }

  function help() {
    show(`
      <div class="card wide">
        <h2>${T('ui.helpTitle')}</h2>
        <div class="help-grid">
          <div class="help-col">
            <h3>${T('ui.helpGoalH')}</h3>
            <p>${T('ui.helpGoal')}</p>
            <p>${T('ui.helpStars')}</p>
            <h3>${T('ui.helpBotsH')}</h3>
            <p>${T('ui.helpBots')}</p>
          </div>
          <div class="help-col">
            <h3>${T('ui.helpCtrlH')}</h3>
            ${controlsHTML()}
            <h3>${T('ui.helpPartsH')}</h3>
            <div class="part-legend">${PART_ORDER.map(p => `<div>${partChip(p)}<b>${PARTS[p].name}</b><span>${PARTS[p].desc}</span></div>`).join('')}</div>
          </div>
        </div>
        <div class="btn-row"><button class="btn primary" data-act="back">${T('ui.back')}</button></div>
      </div>`);
    screenEl.querySelector('[data-act=back]').onclick = () => { SFX.click(); title(); };
  }

  function legendRow(type, count) {
    const E = EGG_TYPES[type], R = RARITY[E.rarity];
    const rar = `<em style="color:${RAR_INK[E.rarity]};font-style:normal;font-weight:900">${R.name}</em>`;
    return `<div class="egg-row"><img class="egg-${type}" src="${media.egg}" alt=""><div><b>${E.name} ×${count}</b><span>${T('ui.eggRow', { w: E.weight, rarity: rar, slots: R.slots })}</span></div></div>`;
  }

  // ---------------- 关卡介绍 ----------------
  function intro(i) {
    startLevel(i);
    G.phase = 'intro';
    hudEl.classList.add('hidden');
    const L = LEVELS[i];
    const types = [...new Set(L.eggs.map(e => e[0]))];
    const sum = armySummary(G.run.robots);
    const weightAll = L.eggs.reduce((a, e) => a + EGG_TYPES[e[0]].weight, 0);
    show(`
      <div class="card intro">
        <div class="lvl-num">${T('ui.levelNum', { n: L.id, total: LEVELS.length })}</div>
        <h2>${L.name}${LANG === 'zh' ? ` <small>${L.en}</small>` : ''}</h2>
        <p class="flavor">${L.flavor}</p>
        <div class="goal-row">
          <div class="goal"><span class="st">★</span>${T('ui.goalAll', { n: L.eggs.length })}<em>${T('ui.goalAllSub')}</em></div>
          <div class="goal"><span class="st">★</span>${T('ui.goalQuiet')}<em>${T(L.id===5?'menu.motherRule':'ui.goalQuietSub')}</em></div>
          <div class="goal"><span class="st">★</span>${T('ui.goalFast', { t: fmtTime(L.par) })}<em>${T('ui.goalFastSub')}</em></div>
          <div class="goal time">⏳ ${fmtTime(L.time)}<em>${T('ui.goalDawn')}</em></div>
        </div>
        <div class="army-strip">
          <div class="army-top"><span>${T('ui.squad')}</span><b>×${sum.count}</b><span class="pw">${T('ui.power')} <b>${sum.power}</b></span>
            <span class="pw-note">${sum.power >= weightAll ? T('ui.enoughAll') : T('ui.weightAll', { w: weightAll })}</span></div>
          <div class="strip">${G.run.robots.map(r => `<div class="mini-bot-card">${botCanvas(r, 40)}<span>${botName(r)}</span></div>`).join('')}</div>
        </div>
        <div class="intro-grid">
          <div>
            <h3>${T('ui.eggsHere')}</h3>
            <div class="egg-legend">${types.map(tp => legendRow(tp, L.eggs.filter(e => e[0] === tp).length)).join('')}</div>
          </div>
          <div>
            <h3>${T(i === 0 ? 'ui.howTo' : 'ui.thisLevel')}</h3>
            <ul class="tips">${L.tips.map(tp => `<li><b>${tp[0]}</b>${tp[1]}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn" data-act="title">${T('ui.toTitle')}</button>
          <button class="btn primary" data-act="go">${T('ui.go')}<kbd>Enter</kbd></button>
        </div>
      </div>`, 'dim');
    paintBots(screenEl, G.run.robots);
    screenEl.querySelector('[data-act=go]').onclick = () => { SFX.init(); SFX.click(); play(); };
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
  }

  function play() {
    hide();
    G.phase = 'play';
    hudEl.classList.remove('hidden');
    Input.mouse.down = false; Input.press = null;
    const L = G.S.L;
    if (L.id === 1) showBanner(T('msg.startFirst'), 5.5);
    else showBanner(T('msg.start', { level: L.name, n: L.eggs.length }), 3.5);
    refreshStatic();
  }

  // ---------------- 暂停 ----------------
  function pause() {
    if (G.phase !== 'play' || G.S?.over || G.S?.rescueEnd) return;
    G.phase = 'paused';
    Input.mouse.down = false; Input.press = null;
    renderPause();
  }
  function renderPause() {
    show(`
      <div class="card pause-card">
        ${languageButton()}
        <h2>${T('ui.pause')}</h2>
        ${controlsHTML()}
        <div class="btn-row">
          <button class="btn" data-act="title">${T('ui.toTitle')}</button>
          <button class="btn" data-act="restart">${T('ui.restartLevel')}</button>
          <button class="btn primary" data-act="resume">${T('ui.resume')} <kbd>P</kbd></button>
        </div>
      </div>`, 'dim');
    screenEl.querySelector('[data-act=resume]').onclick = () => { SFX.click(); resume(); };
    screenEl.querySelector('[data-act=restart]').onclick = () => { SFX.click(); startLevel(G.levelIndex); play(); };
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
  }
  function resume() { if (G.phase !== 'paused') return; hide(); G.phase = 'play'; }

  function refreshLanguage() {
    refreshStatic();
    if (G.phase === 'title') title();
    else if (G.phase === 'paused') {
      renderPause();
      hud();
    }
  }

  // ---------------- 结算 ----------------
  function showResult(r) {
    const i = G.levelIndex, L = LEVELS[i], last = i === LEVELS.length - 1;
    G.phase = 'result';
    hudEl.classList.add('hidden');
    if (r.success) {
      const labels = [['clear', T('ui.starClear')], ['quiet', T('ui.starQuiet')], ['fast', T('ui.starFast', { t: fmtTime(L.par) })]];
      const starsHtml = labels.map(([k, txt], n) => `
        <div class="star-box ${r.flags[k] ? 'on' : ''}"><span class="big-star ${r.flags[k] ? 'on' : ''}" style="--d:${0.25 + n * 0.35}s">★</span><em>${txt}</em></div>`).join('');
      const newBots = G.run.robots.slice(r.armyBefore);
      show(`
        <div class="card result">
          <div class="lvl-num">${T('ui.levelNum', { n: L.id, total: LEVELS.length })} · ${L.name}</div>
          <h2>${T(r.stars === 3 ? 'ui.resPerfect' : 'ui.resOk')}</h2>
          <div class="stars">${starsHtml}</div>
          <div class="stats">
            <div><span>${T('ui.statTime')}</span><b>${fmtTime(r.elapsed)}</b><em>${T('ui.statTarget', { t: fmtTime(L.par) })}</em></div>
            <div><span>${T('ui.statWakes')}</span><b>${r.wakes}</b><em>${T('ui.statTimes')}</em></div>
            <div><span>${T('ui.statCoins')}</span><b>+${r.coinsGot}</b><em>${r.bonus ? T('ui.statBonus', { b: r.bonus }) : r.prev ? T('ui.statPrev', { s: starStr(r.prev) }) : ''}</em></div>
            <div><span>${T('ui.statWallet')}</span><b class="gold">${G.run.coins}</b></div>
          </div>
          ${newBots.length ? `
          <div class="army-grow">
            <span>${T('ui.newFriends')}</span>
            <div class="strip">${newBots.map(b => `<div class="mini-bot-card">${botCanvas(b, 48)}<span>${botName(b)}</span><em style="color:${RARITY[b.rarity].color}">${RARITY[b.rarity].name} · ${PERSONALITIES[b.personality].name}</em></div>`).join('')}</div>
            <em>${T('ui.familyNow', { n: r.armyAfter })}</em>
          </div>` : ''}
          <div class="btn-row">
            <button class="btn" data-act="retry">${T('ui.retry')}</button>
            <button class="btn primary" data-act="next">${T(last ? 'ui.toEnding' : 'ui.toShop')}</button>
          </div>
        </div>`, 'dim');
      paintBots(screenEl, G.run.robots);
      setTimeout(() => {
        screenEl.querySelectorAll('.big-star.on').forEach((el, k) => setTimeout(() => SFX.star(k), 250 + k * 350));
      }, 0);
      screenEl.querySelector('[data-act=next]').onclick = () => { SFX.click(); last ? reunion() : shop(i + 1); };
    } else {
      show(`
        <div class="card result fail">
          <div class="lvl-num">${T('ui.levelNum', { n: L.id, total: LEVELS.length })} · ${L.name}</div>
          <h2>${T('ui.failTitle')}</h2>
          <p class="flavor">${T('ui.failText', { d: r.delivered, n: r.total })}</p>
          <p class="fail-tip">${failTip(r)}</p>
          <div class="btn-row">
            <button class="btn" data-act="title">${T('ui.toTitle')}</button>
            <button class="btn primary" data-act="retry">${T('ui.tryAgain')} <kbd>Enter</kbd></button>
          </div>
        </div>`, 'dim');
      screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    }
    screenEl.querySelector('[data-act=retry]').onclick = () => { SFX.click(); startLevel(i); play(); };
  }

  function failTip(r) {
    const S = G.S;
    if (r.wakes >= 2) return T('ui.tipWakes');
    if (S.knockedTotal >= 3) return T('ui.tipKnocked');
    return T('ui.tipGeneral');
  }

  // ---------------- 工坊：用金币给机器人装零件 ----------------
  function shop(next) {
    G.phase = 'shop';
    G.S = null;
    hudEl.classList.add('hidden');
    SFX.setMode('calm'); SFX.setDawn(false);
    let sel = 'arm', first = true;
    const L = LEVELS[next];
    const totalWeight = L.eggs.reduce((w, [type]) => w + EGG_TYPES[type].weight, 0);

    // 按全员清醒、再装一件计算。消音按剩余噪音叠乘，铃声间隔由全队共享。
    function effect({power, parts}) {
      if (sel === 'arm') {
        const after = power + 1;
        const benefit = L.gates.some(g => g.power === after) ? T('menu.workshop.openGate')
          : after === totalWeight ? T(L.eggs.length === 2 ? 'menu.workshop.both' : 'menu.workshop.all')
          : after < totalWeight ? T('menu.workshop.need', { n: totalWeight - after }) : T('menu.workshop.faster');
        return T('menu.workshop.strength', { before: power, after, benefit });
      }
      if (sel === 'pad') {
        const noise = n => +(100 * Math.max(.5, .92 ** n)).toFixed(1);
        const before = noise(parts.pad), after = noise(parts.pad + 1);
        if (before === after) return T('menu.workshop.minNoise');
        return T('menu.workshop.noise', { before, after }) + (after === 50 ? T('menu.workshop.cap') : '');
      }
      if (sel === 'shield') return T('menu.workshop.shield', { before: parts.shield, after: parts.shield + 1 });
      const secs = n => +(20 / n).toFixed(1);
      return parts.bell ? T('menu.workshop.cooldown', { before: secs(parts.bell), after: secs(parts.bell + 1) })
        : T('menu.workshop.firstBell');
    }

    function preview(run, sum) {
      const space = run.robots.some(r => r.parts.length < RARITY[r.rarity].slots);
      const stock = run.inventory[sel] || 0, price = PARTS[sel].price;
      const cost = !space ? T('menu.workshop.full') : stock ? T('menu.workshop.free')
        : run.coins < price ? T('menu.workshop.short', { n: price - run.coins }) : T('menu.workshop.price', { n: price });
      const box = screenEl.querySelector('.ws-preview');
      box.querySelector('b').textContent = effect(sum);
      box.querySelector('span').textContent = cost;
      box.classList.toggle('blocked', !space || (!stock && run.coins < price));
    }
    const render = () => {
      // 点按钮后整个面板会重画：记住滚动位置，而且只有第一次打开时才播放弹出动画
      const oldList = first ? null : screenEl.querySelector('.bot-list');
      const keepList = oldList ? oldList.scrollTop : 0, keepPage = first ? 0 : screenEl.scrollTop;
      const run = G.run, sum = armySummary(run.robots);
      const cards = run.robots.map(r => {
        const R = RARITY[r.rarity];
        const slots = [];
        for (let k = 0; k < R.slots; k++) {
          const p = r.parts[k];
          slots.push(p
            ? `<button class="slot full" data-rid="${r.id}" data-k="${k}" title="${T('ui.slotRemove')}">${partChip(p)}<small>${PARTS[p].name}</small></button>`
            : `<button class="slot empty" data-rid="${r.id}" data-k="${k}" title="${T('ui.slotAdd')}">＋</button>`);
        }
        return `
          <div class="bot-card r-${r.rarity}">
            ${botCanvas(r, 58)}
            <div class="bc-body">
              <div class="bc-name"><b>${botName(r)}</b><span class="rar" style="color:${RAR_INK[r.rarity]}">${R.name}</span></div>
              <div class="bc-meta">${T('ui.botMeta', { pers: PERSONALITIES[r.personality].name, power: robotPower(r) })}</div>
              <div class="slots">${slots.join('')}</div>
            </div>
          </div>`;
      }).join('');
      const parts = PART_ORDER.map(p => {
        const P = PARTS[p], inv = run.inventory[p] || 0;
        return `
          <button class="part-card ${sel === p ? 'sel' : ''}" data-part="${p}" aria-pressed="${sel === p}">
            ${partChip(p, 'big')}
            <div><b>${P.name}</b><span>${p === 'bell' ? T('menu.workshop.bell') : P.desc}</span></div>
            <div class="pc-right"><em>🪙 ${P.price}</em>${inv ? `<small>${T('ui.shopDepot', { n: inv })}</small>` : ''}</div>
          </button>`;
      }).join('');
      show(`
        <div class="card shop${sum.count<=5?" small-team":""}${first ? '' : ' still'}">
          <div class="shop-head">
            <div>
              <h2>${T('ui.shopTitle')}</h2>
              <p class="flavor">${T('ui.shopNext', { n: next + 1, name: L.name, eggs: L.eggs.length })}</p>
            </div>
            <div class="wallet">🪙 <b>${run.coins}</b></div>
          </div>
          <div class="ws-sum">${T('ui.shopSum', { count: sum.count, power: sum.power, pad: sum.parts.pad, shield: sum.parts.shield, bell: sum.parts.bell })}</div>
          <div class="ws-grid">
            <div class="ws-team"><h3>${T('menu.workshop.install')}</h3><div class="bot-list">${cards}</div></div>
            <div class="part-list">
              <h3>${T('ui.shopStep1')}</h3>
              ${parts}
              <div class="ws-preview" role="status" aria-atomic="true">
                <b></b><span></span> · ${T('menu.workshop.remove')}
              </div>
            </div>
          </div>
          <div class="btn-row">
            <button class="btn" data-act="title">${T('ui.toTitle')}</button>
            <button class="btn primary" data-act="go">${T('ui.depart')} <kbd>Enter</kbd></button>
          </div>
        </div>`, 'dim shop-screen');
      preview(run, sum);
      if (!first) {
        const list = screenEl.querySelector('.bot-list');
        if (list) list.scrollTop = keepList;
        screenEl.scrollTop = keepPage;
      }
      first = false;
      paintBots(screenEl, run.robots);
      const options = screenEl.querySelectorAll('[data-part]');
      options.forEach(b => b.onclick = () => {
        sel = b.dataset.part; SFX.click();
        bannerT = 0; bannerEl.className = '';
        for (const opt of options) {
          opt.classList.toggle('sel', opt === b);
          opt.setAttribute('aria-pressed', String(opt === b));
        }
        preview(run, sum);
      });
      screenEl.querySelectorAll('.slot').forEach(b => b.onclick = () => {
        const r = run.robots.find(x => String(x.id) === b.dataset.rid);
        if (!r) return;
        const k = +b.dataset.k;
        if (r.parts[k]) {
          const p = r.parts.splice(k, 1)[0];
          run.inventory[p] = (run.inventory[p] || 0) + 1;
          SFX.click();
        } else {
          if (r.parts.length >= RARITY[r.rarity].slots) return;
          if ((run.inventory[sel] || 0) > 0) { run.inventory[sel]--; SFX.buy(); }
          else if (run.coins >= PARTS[sel].price) { run.coins -= PARTS[sel].price; SFX.buy(); }
          else { SFX.deny(); showBanner(T('msg.poor', { part: PARTS[sel].name, price: PARTS[sel].price }), 2); return; }
          r.parts.push(sel);
        }
        saveGame(); render();
      });
      screenEl.querySelector('[data-act=go]').onclick = () => { SFX.click(); intro(next); };
      screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    };
    render();
  }

  // ---------------- 结局：全家团圆 ----------------
  function reunion(){
    G.phase='reunion';
    hudEl.classList.add('hidden');
    SFX.setMode('calm');SFX.setDawn(false);
    const team=G.run.robots;
    show(`<div class="card reunion-card">
      <div class="lvl-num">${T('menu.photo.location', { name: LEVELS[0].name })}</div>
      <h2>${T('menu.photo.title')}</h2>
      <button type="button" class="photo-frame" aria-label="${T('menu.photo.action')}">
        <canvas width="1440" height="762" id="reunion-photo" role="img" aria-label="${T('menu.photo.alt', { n: team.length })}"></canvas>
      </button>
      <p class="flavor">${T('menu.photo.caption', { n: team.length })}</p>
      <div class="btn-row">
        <button class="btn" data-act="again">${T('menu.photo.retake')}</button>
        <button class="btn" data-act="save-photo">${T('menu.photo.save')}</button>
        <button class="btn primary" data-act="score">${T('menu.photo.score')} <kbd>Enter</kbd></button>
      </div>
    </div>`,'dim album');
    const canvas=$('reunion-photo'),draw=Art.familyScene(canvas,team);
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,start=null,clicked=false;
    function playFrame(now){
      if(!canvas.isConnected||G.phase!=='reunion')return;
      if(start===null)start=now;
      const t=motion.matches?4.7:Math.min(4.7,(now-start)/1000);
      draw(t);
      if(!clicked&&t>=4.24){clicked=true;if(!motion.matches)SFX.star(2)}
      if(t<4.7)frame=requestAnimationFrame(playFrame);
    }
    const leave=()=>{cancelAnimationFrame(frame);SFX.click();ending()};
    screenEl.querySelector('.photo-frame').onclick=leave;
    screenEl.querySelector('[data-act=score]').onclick=leave;
    screenEl.querySelector('[data-act=again]').onclick=()=>{
      cancelAnimationFrame(frame);start=null;clicked=false;SFX.click();playFrame(performance.now())
    };
    screenEl.querySelector('[data-act=save-photo]').onclick=()=>{
      cancelAnimationFrame(frame);draw(4.7);SFX.click();
      const link=document.createElement('a');
      link.download=T('menu.photo.file');link.href=canvas.toDataURL('image/png');link.click();
    };
    playFrame(performance.now())
  }
  function ending() {
    G.phase = 'ending';
    hudEl.classList.add('hidden');
    SFX.setMode('calm'); SFX.setDawn(false);
    const run = G.run;
    const total = run.best.reduce((a, b) => a + b, 0);
    const time = run.bestTime.reduce((a, b) => a + b, 0);
    const order = { legendary: 0, rare: 1, normal: 2 };
    const robots = run.robots.slice().sort((a, b) => order[a.rarity] - order[b.rarity]);
    const msg = T(total >= 15 ? 'ui.endMsg3' : total >= 11 ? 'ui.endMsg2' : 'ui.endMsg1');
    show(`
      <div class="card ending">
        <h2>${T('ui.endTitle')}</h2>
        <p class="flavor">${T('ui.endSub', { n: robots.length })}</p>
        <div class="family">${robots.map(r => `<div class="fam ${r.rarity}">${botCanvas(r, r.rarity === 'legendary' ? 64 : 50)}<b>${botName(r)}</b><span>${r.parts.map(p => partChip(p, 'tiny')).join('') || '&nbsp;'}</span></div>`).join('')}</div>
        <div class="stats">
          <div><span>${T('ui.endStars')}</span><b class="gold">${total} / 15</b></div>
          <div><span>${T('ui.endTime')}</span><b>${fmtTime(time)}</b><em>${T('ui.endTimeSub')}</em></div>
          <div><span>${T('ui.endWakes')}</span><b>${run.wakesTotal}</b><em>${T('ui.statTimes')}</em></div>
        </div>
        <div class="level-stars">${LEVELS.map((L, k) => `<div><span>${L.name}</span><b>${starStr(run.best[k])}</b></div>`).join('')}</div>
        <p class="flavor">${msg}</p>
        <div class="btn-row">
          <button class="btn" data-act="photo">${T('menu.photo.view')}</button>
          <button class="btn" data-act="replay">${T('ui.replayOne')}</button>
          <button class="btn primary" data-act="title">${T('ui.toTitle')}</button>
        </div>
      </div>`, 'dim');
    paintBots(screenEl, run.robots);
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    screenEl.querySelector('[data-act=photo]').onclick = () => { SFX.click(); reunion(); };
    screenEl.querySelector('[data-act=replay]').onclick = () => { SFX.click(); levelSelect(); };
    spawnConfettiDom();
  }

  function levelSelect() {
    G.phase = 'select';
    show(`
      <div class="card">
        <h2>${T('ui.selectTitle')}</h2>
        <p class="flavor">${T('ui.selectSub')}</p>
        <div class="sel-grid">${LEVELS.map((L, k) => `<button class="btn sel" data-l="${k}"><b>${L.id}. ${L.name}</b><span>${starStr(G.run.best[k])}</span></button>`).join('')}</div>
        <div class="btn-row"><button class="btn primary" data-act="back">${T('ui.backBtn')}</button></div>
      </div>`, 'dim');
    screenEl.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { SFX.click(); shop(+b.dataset.l); });
    screenEl.querySelector('[data-act=back]').onclick = () => { SFX.click(); ending(); };
  }

  function spawnConfettiDom() {
    const box = document.createElement('div');
    box.className = 'confetti';
    const cols = ['#ffd84a', '#ff7a5c', '#6ee7b7', '#7cc4ff', '#f6ead0'];
    for (let i = 0; i < 70; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%';
      s.style.background = cols[i % cols.length];
      s.style.animationDelay = (Math.random() * 2.5) + 's';
      s.style.animationDuration = (2.5 + Math.random() * 2.5) + 's';
      box.appendChild(s);
    }
    screenEl.appendChild(box);
  }

  // ---------------- HUD ----------------
  const H = {
    alertFill: $('alert-fill'), alertTag: $('alert-tag'), noiseLbl: $('noise-lbl'), noiseBars: $('noise-bars'), alertPill: $('hud-alert'),
    lvl: $('lvl-name'), timer: $('timer'), par: $('par'), timeFill: $('time-fill'), eggs: $('eggs-n'), wakes: $('wakes-n'), starsGoal: $('stars-goal'),
    coins: $('coins'), squadN: $('squad-n'), squadPower: $('squad-power'), squadRar: $('squad-rar'), squadDizzy: $('squad-dizzy'),
    carryImg: $('carry-img'), carryLbl: $('carry-lbl'), carryNum: $('carry-num'), carryFill: $('carry-fill'), carryTxt: $('carry-txt'),
    skMode: $('sk-mode'), skModeTxt: $('sk-mode-txt'), skStam: $('sk-stam'), skStamFill: $('sk-stam-fill'), skShield: $('sk-shield'), skBell: $('sk-bell'), skHide: $('sk-hidden'),
  };
  const cache = new Map();
  function set(el, key, val, prop = 'textContent') {
    const id = el.id + key;
    if (cache.get(id) === val) return;
    cache.set(id, val);
    if (prop === 'html') el.innerHTML = val;
    else if (prop === 'class') el.className = val;
    else if (prop === 'width') el.style.width = val;
    else if (prop === 'src') el.src = val;
    else el.textContent = val;
  }
  // 关卡或语言改变时重新填充。只缓存显示值，计时与警报仍逐帧读取。
  let last = {};
  function refreshStatic() {
    cache.clear();
    last = {};
    invalidateLayout();
  }
  const noiseMarkup = Array.from({length:6}, (_, lv) =>
    [1,2,3,4,5].map(k => `<i class="${k <= lv ? (lv >= 4 ? 'r' : lv >= 3 ? 'y' : 'g') : ''}"></i>`).join(''));

  // 信息牌靠边显示。角色或蛋走进牌子下方时，临时让出地图。
  let guardFrame=0,guardLens=false;
  const edges=['hud-top','hud-skills','hud-squad','hud-carry','hud-alert'].map($);
  const map=$('minimap'), rightRow=$('hud-right').querySelector('.right-row');
  // 边缘面板固定贴边，尺寸不变时可复用边界。计时进度条等内部变化无需重新测量。
  const boundsCache=new Map();
  function invalidateLayout(){
    boundsCache.clear();
    guardFrame=-3;
  }
  window.addEventListener('resize',invalidateLayout);
  const sizes=typeof ResizeObserver==='function' ? new ResizeObserver(entries=>{
    for(const entry of entries)boundsCache.delete(entry.target);
  }) : null;
  if(sizes)for(const el of [...edges,map,rightRow])sizes.observe(el);
  function boundsOf(el){
    if(!sizes)return el.getBoundingClientRect();
    if(!boundsCache.has(el))boundsCache.set(el,el.getBoundingClientRect());
    return boundsCache.get(el);
  }
  function yieldSpace(el,yes){
    if(el.classList.contains('yield-space')!==yes)el.classList.toggle('yield-space',yes);
  }
  function protectTargets(S){
    const full=Render.full();
    if(S.ticks>3&&S.ticks>guardFrame&&S.ticks-guardFrame<3&&guardLens===full)return;
    if(guardLens!==full){
      // 从全图切回时，先解除 display:none 才能取得真实尺寸。
      map.classList.toggle('whole-world',full);
      boundsCache.delete(map);
    }
    guardLens=full;
    guardFrame=S.ticks||0;
    const points=[];
    for(const b of S.bots){
      const p=Render.worldToScreen(b.x,b.y);
      points.push([p.x,p.y-18*Render.scale,21*Render.scale]);
    }
    for(const e of S.eggs)if(e.state!=='done'){
      const p=Render.worldToScreen(e.x,e.y);
      points.push([p.x,p.y-((e.lift||0)+e.r)*Render.scale,(e.r+13)*Render.scale])
    }
    const strike=S.mother?.attack;
    if(strike?.kind==='swipe'){
      const p=Render.worldToScreen(strike.x,strike.y);
      points.push([p.x,p.y,(strike.r+8)*Render.scale]);
    }
    const hit=rect=>points.some(([x,y,r])=>x+r>rect.left&&x-r<rect.right&&y+r>rect.top&&y-r<rect.bottom);
    // 先读完所有位置，再统一改变透明度和位移。入场横幅与震动中的警报使用即时坐标。
    const covers=edges.map(el=>hit(el===H.alertPill&&el.classList.contains('danger')
      ? el.getBoundingClientRect() : boundsOf(el)));
    const bannerCovered=bannerT>0&&hit(bannerEl.getBoundingClientRect());
    let hideMap=false,shift=0;
    if(!full){
      const bounds=boundsOf(map),base=boundsOf(rightRow).bottom+7;
      const cover=hit({left:bounds.left,right:bounds.right,top:base,bottom:base+bounds.height+6});
      if(cover){
        const line=base+bounds.height+18;
        if(line+bounds.height<innerHeight-100&&!hit({left:bounds.left,right:bounds.right,top:line,bottom:line+bounds.height}))shift=line-base;
      }
      hideMap=cover&&!shift;
    }
    if(last.mapShift!==shift||last.mapFull!==full){
      map.style.transform=full?'':'translateY('+shift+'px)';
      last.mapShift=shift;last.mapFull=full;
    }
    yieldSpace(map,hideMap);
    edges.forEach((el,i)=>yieldSpace(el,covers[i]));
    yieldSpace(bannerEl,bannerCovered);
  }

  function hud() {
    const S = G.S;
    if (!S) return;
    protectTargets(S);
    const L = S.L, g = S.group, st = S.stats || refreshStats();
    // 警觉
    const a = S.maxAlert;
    const fill=clamp(a/100,0,1),tone=a>=80?'high':a>=55?'mid':'calm';
    if(last.fill!==fill){H.alertFill.style.transform='scaleX('+fill+')';last.fill=fill}
    if(last.tone!==tone){H.alertFill.dataset.tone=tone;last.tone=tone}
    let tag = 'hud.tagSleep', tc = 'tag ok';
    if (S.anyAwake) { tag = 'hud.tagAwake'; tc = 'tag danger pulse'; }
    else if (a >= 80) { tag = 'hud.tagNear'; tc = 'tag danger'; }
    else if (a >= 55) { tag = 'hud.tagStir'; tc = 'tag warn'; }
    else if (a >= 25) { tag = 'hud.tagUneasy'; tc = 'tag mid'; }
    if(last.tag!==tag){
      set(H.alertTag, 't', T(tag)); set(H.alertTag, 'c', tc, 'class');
      H.alertPill.classList.toggle('danger',!!S.anyAwake);
      H.alertPill.classList.toggle('warn',!S.anyAwake&&a>=55);
      last.tag=tag;
    }
    const e = S.emitSmooth;
    const lv = e < 1 ? 0 : e < 6 ? 1 : e < 14 ? 2 : e < 28 ? 3 : e < 50 ? 4 : 5;
    if(last.noise!==lv){
      set(H.noiseLbl, 't', T('hud.steps', { s: T('hud.stepNames')[lv] }));
      set(H.noiseBars, 'h', noiseMarkup[lv], 'html');
      last.noise=lv;
    }
    // 时间、蛋、龙醒
    const elapsed = S.timeMax - S.timeLeft;
    if(last.level!==L){
      set(H.lvl, 't', T('hud.level', { n: L.id, name: L.name }));
      set(H.skHide, 't', T('hud.hidden'));
      last.level=L;
    }
    const seconds=Math.ceil(S.timeLeft);
    if(last.seconds!==seconds){set(H.timer, 't', fmtTime(seconds));last.seconds=seconds}
    set(H.timer, 'c', S.timeLeft < 30 ? 'low' : '', 'class');
    const parKey=S.rescueEnd?'menu.allHome':S.parMissed?'hud.parMissed':'hud.parLeft';
    const parTime=Math.ceil(S.rescueEnd?.elapsed??(S.parMissed?0:S.par-elapsed));
    if(last.parKey!==parKey||last.parTime!==parTime){
      set(H.par, 't', T(parKey,{t:fmtTime(parTime)}));
      last.parKey=parKey;last.parTime=parTime;
    }
    set(H.par, 'c', S.parMissed ? 'missed' : '', 'class');
    set(H.timeFill, 'w', (100 * S.timeLeft / S.timeMax).toFixed(1) + '%', 'width');
    set(H.eggs, 't', `${S.delivered}/${S.eggs.length}`);
    set(H.wakes, 't', String(S.wakes));
    const quiet = S.wakes === 0, fast = !S.parMissed, clear=S.delivered>=S.eggs.length;
    if(last.clear!==clear||last.quiet!==quiet||last.fast!==fast){
      set(H.starsGoal, 'h', `<span class="${clear ? 'on' : ''}">${T('hud.starClear')}</span><span class="${quiet ? 'on' : 'lost'}">${T('hud.starQuiet')}</span><span class="${fast ? 'on' : 'lost'}">${T('hud.starFast')}</span>`, 'html');
      last.clear=clear;last.quiet=quiet;last.fast=fast;
    }
    set(H.coins, 't', String(S.over ? G.run.coins : G.run.coins + S.coinsGot));
    // 伙伴
    const dz = S.bots.length - st.count;
    if(last.botCount!==S.bots.length){
      const rar = { normal: 0, rare: 0, legendary: 0 };
      for (const b of S.bots) rar[b.data.rarity]++;
      set(H.squadN, 't', '×' + S.bots.length);
      set(H.squadRar, 'h', `<span>${T('hud.rarNormal', { n: rar.normal })}</span>${rar.rare ? `<span class="r">${T('hud.rarRare', { n: rar.rare })}</span>` : ''}${rar.legendary ? `<span class="l">${T('hud.rarLegend', { n: rar.legendary })}</span>` : ''}`, 'html');
      last.botCount=S.bots.length;
    }
    set(H.squadPower, 't', String(st.power));
    if(last.dizzy!==dz){
      set(H.squadDizzy, 't', dz ? T('hud.dizzy', { n: dz }) : '');
      last.dizzy=dz;
    }
    updateCarry(S,st.power);
    // 状态
    const stamP = Math.round(100 * g.stamina / g.maxStam);
    if(last.stamina!==stamP||last.mode!==g.mode){
      set(H.skModeTxt, 't', T('hud.modeLine', { mode: T('hud.mode.' + g.mode), p: stamP }));
      set(H.skMode, 'c', 'skill mode-' + g.mode, 'class');
      set(H.skStamFill, 'w', stamP + '%', 'width');
      last.stamina=stamP;last.mode=g.mode;
    }
    // 警告阈值取实际值，不受显示百分比的四舍五入影响。
    set(H.skStam, 'c', 'stam-mini' + (g.stamina < 0.3 ? ' low' : ''), 'class');
    if(last.shields!==S.shields||last.maxShields!==st.shields){
      set(H.skShield, 'c', 'skill shield' + (st.shields > 0 || S.shields > 0 ? '' : ' gone') + (S.shields > 0 ? '' : ' used'), 'class');
      set(H.skShield, 't', T('hud.shield', { n: S.shields, max: st.shields }));
      last.shields=S.shields;last.maxShields=st.shields;
    }
    const bellSeconds=Math.max(0,Math.ceil(S.bellCD));
    if(last.bellSeconds!==bellSeconds||last.bells!==st.bells){
      set(H.skBell, 'c', 'skill bell' + (st.bells > 0 ? '' : ' gone'), 'class');
      set(H.skBell, 't', bellSeconds ? T('hud.bellCd', { s: bellSeconds }) : T('hud.bellReady'));
      last.bellSeconds=bellSeconds;last.bells=st.bells;
    }
    set(H.skHide, 'c', 'skill hide' + (S.hidden ? ' on' : ' gone'), 'class');
  }

  function updateCarry(S,power){
    // 每帧检查最近的蛋，避免先筛选再排序，也不为同一个提示重复排版。
    const g=S.group, W=carriedWeight(), count=S.carried.length;
    let nearby=null, nearest=count?360:Infinity;
    for (const e of S.eggs) if(e.state==='idle'){
      const dist=hyp(g.x-e.x,g.y-e.y);
      if(dist<nearest){nearest=dist;nearby=e}
    }
    const egg=count?S.carried[0]:nearby;
    if(last.egg===egg&&last.nearby===nearby&&last.weight===W&&last.carryCount===count&&last.power===power)return;
    last.egg=egg;last.nearby=nearby;last.weight=W;last.carryCount=count;last.power=power;
    let lbl, txt;
    if (S.carried.length) {
      lbl = T('hud.carrying', { n: S.carried.length });
      const spare=power-W;
      txt=nearby?T(spare >= nearby.weight ? 'menu.carryMore' : 'menu.needMore', { egg: nearby.name, n: nearby.weight - spare })
        :T(power >= W * 1.5 ? 'hud.carryFast' : 'hud.carryHome');
      set(H.carryNum, 't', T('hud.carryNum', { w: W, p: power }));
      set(H.carryFill, 'w', Math.min(100, 100 * W / Math.max(1, power)).toFixed(0) + '%', 'width');
      set(H.carryFill, 'c', 'ok', 'class');
    } else if (egg) {
      lbl = T('hud.nearest', { egg: egg.name });
      txt = power >= egg.weight ? T('hud.canLift', { rarity: RARITY[egg.rarity].name }) : T('hud.short', { n: egg.weight - power });
      set(H.carryNum, 't', T('hud.needNum', { w: egg.weight, p: power }));
      set(H.carryFill, 'w', Math.min(100, 100 * power / egg.weight).toFixed(0) + '%', 'width');
      set(H.carryFill, 'c', power >= egg.weight ? 'ok' : 'low', 'class');
    } else {
      lbl = T('hud.allDone'); txt = T('hud.waitHatch');
      set(H.carryNum, 't', ''); set(H.carryFill, 'w', '0%', 'width');
    }
    if(egg)set(H.carryImg,'c','egg-'+egg.type,'class');
    set(H.carryLbl, 't', lbl); set(H.carryTxt, 't', txt);
  }

  return { title, intro, play, pause, resume, showResult, shop, ending, reunion, hud, show, hide, refreshLanguage };
})();

// ---------------- 输入：鼠标为主，键盘只留暂停和静音 ----------------
const CODE_MAP = { KeyP: 'p', KeyM: 'm', Enter: 'enter', NumpadEnter: 'enter', Escape: 'escape' };
function keyOf(e) { return CODE_MAP[e.code] || (e.key || '').toLowerCase(); }

window.addEventListener('keydown', e => {
  SFX.init();
  const k = keyOf(e);
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(k==='enter'||k===' ')e.preventDefault();
  if(e.repeat)return;
  if(G.phase==='reunion'&&(k===' '||k==='escape'||k==='enter')){
    const action=k==='enter'&&document.activeElement?.closest('.reunion-card .btn')||document.querySelector('[data-act=score]');
    action?.click();return
  }
  if(k==='v'){Render.switchLens();return}
  if (k === 'm') { const m = SFX.toggleMute(); $('btn-mute').classList.toggle('off', m); if (G.phase === 'play') showBanner(T(m ? 'msg.muted' : 'msg.unmuted'), 1.2); return; }
  if (G.phase === 'play') {
    if (k==='p'||k==='escape'||k===' ') UI.pause();
  } else if (G.phase === 'paused') {
    if (k==='p'||k==='escape'||k===' ') UI.resume();
  } else if (k === 'enter') {
    const b = document.querySelector('#screen .primary');
    if (b) b.click();
  }
});
window.addEventListener('blur', () => { Input.mouse.down = false; if (G.phase === 'play') UI.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.phase === 'play') UI.pause(); });

const cv = $('game');
cv.addEventListener('pointerdown', e => {
  SFX.init();
  if (!e.isPrimary || G.phase !== 'play' || e.button !== 0) return;
  Input.mouse.down = true; Input.mouse.inside = true;
  Input.mouse.x = e.clientX; Input.mouse.y = e.clientY;
  Input.press = { x: e.clientX, y: e.clientY };
  try { cv.setPointerCapture(e.pointerId); } catch (err) { }
});
cv.addEventListener('pointermove', e => { if(!e.isPrimary)return; Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; Input.mouse.inside = true; });
cv.addEventListener('pointerleave', () => { if (!Input.mouse.down) Input.mouse.inside = false; });
function release(e){
  if(e.isPrimary===false)return;
  Input.mouse.down=false;
  if(e.pointerType==='touch')Input.mouse.inside=false;
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,release);
$('btn-lens').onclick=Render.switchLens;
$('minimap').addEventListener('pointerdown',e=>{
 if(G.phase!=='play'||e.button!==0||!e.isPrimary)return;
 const m=e.currentTarget,r=m.getBoundingClientRect();
 const x=(e.clientX-r.left-m.clientLeft)/m.clientWidth;
 const y=(e.clientY-r.top-m.clientTop)/m.clientHeight;
 Input.press=Render.worldToScreen(x*G.S.L.w,y*G.S.L.h);
 Input.mouse.down=Input.mouse.inside=false
});
cv.addEventListener('contextmenu', e => e.preventDefault());
$('btn-pause').onclick = () => { SFX.click(); UI.pause(); };
$('btn-mute').onclick = () => { const m = SFX.toggleMute(); $('btn-mute').classList.toggle('off', m); };
$('btn-mute').classList.toggle('off', SFX.muted);

// ---------------- 主循环 ----------------
