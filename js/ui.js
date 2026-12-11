'use strict';
// =============================================================
// 蛋蛋大盗 v4 · 界面、输入、主循环
// =============================================================
const $ = id => document.getElementById(id);
const screenEl = $('screen');
const hudEl = $('hud');
const bannerEl = $('banner');
let bannerT = 0;

function showBanner(text, dur = 3, kind = '') {
  bannerEl.textContent = text;
  bannerEl.className = 'show ' + kind;
  bannerT = dur;
}
function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function starStr(n, total = 3) { return '★'.repeat(n) + '☆'.repeat(Math.max(0, total - n)); }
const PART_CHAR = { arm: '臂', pad: '垫', shield: '盾', bell: '铃' };
// 浅色卡片上用的稀有度文字颜色
const RAR_INK = { normal: '#7a6a55', rare: '#2f6aa8', legendary: '#b8700a' };
function partChip(p, extra = '') { return `<span class="part-chip p-${p} ${extra}">${PART_CHAR[p]}</span>`; }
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
    SFX.setMode('calm');
    const sv = loadGame();
    const canCont = sv && sv.run.level > 0 && sv.run.level < LEVELS.length;
    const bots = ['round_coral', 'square_mint', 'droplet_yellow', 'hexagon_blue', 'round_orange']
      .map((b, i) => `<img class="t-bot" style="--i:${i}" src="assets/bot_${b}.png" alt="">`).join('');
    show(`
      <div class="title-wrap">
        <img class="t-dragon" src="assets/dragon_sleeping.png" alt="">
        <div class="t-z">Z<span>z</span><i>z</i></div>
        <div class="title-card">
          <div class="t-kicker">EGG HEIST · v4</div>
          <h1>蛋蛋大盗</h1>
          <p class="t-sub">从两个小机器人开始，趁龙睡着偷蛋回家。<br>每颗蛋孵出一个有名字、有性格的新伙伴，最后凑成十八口的大家庭。</p>
          <div class="t-btns">
            ${canCont ? `<button class="btn primary alt" data-act="cont">继续 · 第 ${sv.run.level + 1} 关</button>` : ''}
            <button class="btn ${canCont ? '' : 'primary'}" data-act="new">${canCont ? '重新开始' : '开始游戏'}</button>
            <button class="btn" data-act="help">玩法说明</button>
          </div>
          <div class="t-meta">5 个龙穴 · 用鼠标玩</div>
        </div>
        <div class="t-squad">${bots}<img class="t-egg" src="assets/egg_big.png" alt=""></div>
      </div>`, 'title');
    screenEl.querySelector('[data-act=new]').onclick = () => {
      SFX.init(); SFX.click();
      if (canCont && !window.confirm('重新开始会清空当前进度（机器人、零件、金币、星星），确定吗？')) return;
      G.run = newRun(); G.seenHints = new Set(); saveGame();
      intro(0);
    };
    const c = screenEl.querySelector('[data-act=cont]');
    if (c) c.onclick = () => {
      SFX.init(); SFX.click();
      G.run = sv.run; G.seenHints = new Set(sv.hints || []);
      shop(G.run.level);
    };
    screenEl.querySelector('[data-act=help]').onclick = () => { SFX.init(); SFX.click(); help(); };
  }

  function controlsHTML() {
    return `
      <div class="keys">
        <div><kbd>点击地面</kbd><span>整群机器人走过去</span></div>
        <div><kbd>按住拖动</kbd><span>一直跟着鼠标走</span></div>
        <div><span class="tier sneak">点得近</span><span>踮脚：慢，几乎没声音</span></div>
        <div><span class="tier walk">点得中等</span><span>正常走</span></div>
        <div><span class="tier dash">点得远</span><span>冲刺：快，很吵，耗体力</span></div>
        <div><kbd>P</kbd><kbd>Esc</kbd><span>暂停</span><kbd>M</kbd><span>静音</span></div>
      </div>`;
  }

  function help() {
    show(`
      <div class="card wide">
        <h2>怎么玩</h2>
        <div class="help-grid">
          <div class="help-col">
            <h3>目标</h3>
            <p>天亮前把每一关所有的蛋搬回<b>窝</b>里。走到蛋旁边大家会自动抬起来，回到窝自动放下。力气够的话，一趟能搬好几颗。</p>
            <p>每关三颗星：<b>过关</b>、<b>一次没吵醒龙</b>、<b>在目标用时内</b>。</p>
            <h3>伙伴</h3>
            <p>每颗蛋孵出一个机器人，跟着你一直到最后：小银蛋孵<b>普通</b>（1 个零件格），金纹蛋孵<b>稀有</b>（2 格），龙纹蛋孵<b>传奇</b>（3 格）。每个机器人力气 1，性格只决定它在队伍里站哪。</p>
          </div>
          <div class="help-col">
            <h3>操作（只用鼠标）</h3>
            ${controlsHTML()}
            <h3>零件（关卡之间在工坊装）</h3>
            <div class="part-legend">${PART_ORDER.map(p => `<div>${partChip(p)}<b>${PARTS[p].name}</b><span>${PARTS[p].desc}</span></div>`).join('')}</div>
          </div>
        </div>
        <div class="btn-row"><button class="btn primary" data-act="back">知道了</button></div>
      </div>`);
    screenEl.querySelector('[data-act=back]').onclick = () => { SFX.click(); title(); };
  }

  function legendRow(type, count) {
    const T = EGG_TYPES[type], R = RARITY[T.rarity];
    return `<div class="egg-row"><img src="assets/${T.img}.png" alt=""><div><b>${T.name} ×${count}</b><span>要 ${T.weight} 点力气 · 孵出<em style="color:${RAR_INK[T.rarity]};font-style:normal;font-weight:900">${R.name}</em>机器人（${R.slots} 个零件格）</span></div></div>`;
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
        <div class="lvl-num">第 ${L.id} 关 / ${LEVELS.length}</div>
        <h2>${L.name} <small>${L.en}</small></h2>
        <p class="flavor">${L.flavor}</p>
        <div class="goal-row">
          <div class="goal"><span class="st">★</span>搬回 ${L.eggs.length} 颗蛋<em>过关</em></div>
          <div class="goal"><span class="st">★</span>不吵醒龙<em>一次都别吵醒</em></div>
          <div class="goal"><span class="st">★</span>${fmtTime(L.par)} 内<em>目标用时</em></div>
          <div class="goal time">⏳ ${fmtTime(L.time)}<em>天亮就失败</em></div>
        </div>
        <div class="army-strip">
          <div class="army-top"><span>出发的伙伴</span><b>×${sum.count}</b><span class="pw">力气 <b>${sum.power}</b></span>
            <span class="pw-note">${sum.power >= weightAll ? '力气够一趟全搬完' : `这关的蛋一共重 ${weightAll}`}</span></div>
          <div class="strip">${G.run.robots.map(r => `<div class="mini-bot-card">${botCanvas(r, 40)}<span>${r.name}</span></div>`).join('')}</div>
        </div>
        <div class="intro-grid">
          <div>
            <h3>这里的蛋</h3>
            <div class="egg-legend">${types.map(t => legendRow(t, L.eggs.filter(e => e[0] === t).length)).join('')}</div>
          </div>
          <div>
            <h3>${i === 0 ? '怎么玩' : '这一关'}</h3>
            <ul class="tips">${L.tips.map(t => `<li><b>${t[0]}</b>${t[1]}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn" data-act="title">回到标题</button>
          <button class="btn primary" data-act="go">出发！<kbd>Enter</kbd></button>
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
    if (L.id === 1) showBanner('点一下地面，机器人们就会走过去。点得近是踮脚，点得远是冲刺。', 5.5);
    else showBanner(`${L.name}：天亮前把 ${L.eggs.length} 颗蛋都搬回窝！`, 3.5);
    refreshStatic();
  }

  // ---------------- 暂停 ----------------
  function pause() {
    if (G.phase !== 'play' || (G.S && G.S.over)) return;
    G.phase = 'paused';
    Input.mouse.down = false; Input.press = null;
    show(`
      <div class="card">
        <h2>暂停</h2>
        ${controlsHTML()}
        <div class="btn-row">
          <button class="btn" data-act="title">回到标题</button>
          <button class="btn" data-act="restart">重开本关</button>
          <button class="btn primary" data-act="resume">继续 <kbd>P</kbd></button>
        </div>
      </div>`, 'dim');
    screenEl.querySelector('[data-act=resume]').onclick = () => { SFX.click(); resume(); };
    screenEl.querySelector('[data-act=restart]').onclick = () => { SFX.click(); startLevel(G.levelIndex); play(); };
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
  }
  function resume() { if (G.phase !== 'paused') return; hide(); G.phase = 'play'; }

  // ---------------- 结算 ----------------
  function showResult(r) {
    const i = G.levelIndex, L = LEVELS[i], last = i === LEVELS.length - 1;
    G.phase = 'result';
    hudEl.classList.add('hidden');
    if (r.success) {
      const labels = [['clear', '过关'], ['quiet', '没吵醒龙'], ['fast', `${fmtTime(L.par)} 内`]];
      const starsHtml = labels.map(([k, txt], n) => `
        <div class="star-box ${r.flags[k] ? 'on' : ''}"><span class="big-star ${r.flags[k] ? 'on' : ''}" style="--d:${0.25 + n * 0.35}s">★</span><em>${txt}</em></div>`).join('');
      const newBots = G.run.robots.slice(r.armyBefore);
      show(`
        <div class="card result">
          <div class="lvl-num">第 ${L.id} 关 · ${L.name}</div>
          <h2>${r.stars === 3 ? '完美！三颗星！' : '蛋都搬回家了！'}</h2>
          <div class="stars">${starsHtml}</div>
          <div class="stats">
            <div><span>用时</span><b>${fmtTime(r.elapsed)}</b><em>目标 ${fmtTime(L.par)}</em></div>
            <div><span>龙醒了</span><b>${r.wakes}</b><em>次</em></div>
            <div><span>捡到金币</span><b>+${r.coinsGot}</b><em>${r.bonus ? `新星奖励 +${r.bonus}` : r.prev ? `之前最好 ${starStr(r.prev)}` : ''}</em></div>
            <div><span>钱包</span><b class="gold">${G.run.coins}</b></div>
          </div>
          ${newBots.length ? `
          <div class="army-grow">
            <span>新伙伴</span>
            <div class="strip">${newBots.map(b => `<div class="mini-bot-card">${botCanvas(b, 48)}<span>${b.name}</span><em style="color:${RARITY[b.rarity].color}">${RARITY[b.rarity].name} · ${PERSONALITIES[b.personality].name}</em></div>`).join('')}</div>
            <em>大家庭现在有 ${r.armyAfter} 个机器人</em>
          </div>` : ''}
          <div class="btn-row">
            <button class="btn" data-act="retry">重玩本关</button>
            <button class="btn primary" data-act="next">${last ? '看结局' : '去工坊 →'}</button>
          </div>
        </div>`, 'dim');
      paintBots(screenEl, G.run.robots);
      setTimeout(() => {
        screenEl.querySelectorAll('.big-star.on').forEach((el, k) => setTimeout(() => SFX.star(k), 250 + k * 350));
      }, 0);
      screenEl.querySelector('[data-act=next]').onclick = () => { SFX.click(); last ? ending() : shop(i + 1); };
    } else {
      show(`
        <div class="card result fail">
          <div class="lvl-num">第 ${L.id} 关 · ${L.name}</div>
          <h2>天亮了……</h2>
          <p class="flavor">龙伸了个懒腰，大家只好溜回家。<br>搬回了 <b>${r.delivered}</b> / ${r.total} 颗蛋。重来时，伙伴和零件都恢复成这一关开始时的样子。</p>
          <p class="fail-tip">${failTip(r)}</p>
          <div class="btn-row">
            <button class="btn" data-act="title">回到标题</button>
            <button class="btn primary" data-act="retry">再试一次 <kbd>Enter</kbd></button>
          </div>
        </div>`, 'dim');
      screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    }
    screenEl.querySelector('[data-act=retry]').onclick = () => { SFX.click(); startLevel(i); play(); };
  }

  function failTip(r) {
    const S = G.S;
    if (r.wakes >= 2) return '小提示：龙醒了就先躲回窝或蘑菇丛，等它回去睡觉再出来。安眠铃能让它们平静得更快。';
    if (S.knockedTotal >= 3) return '小提示：晕倒的伙伴不算力气，让大家走过去碰一下就能救回来。';
    return '小提示：深睡（蓝色大 Z）时可以正常走，只在靠近龙或浅睡时踮脚；力气够的话一趟多搬几颗。';
  }

  // ---------------- 工坊：用金币给机器人装零件 ----------------
  function shop(next) {
    G.phase = 'shop';
    G.S = null;
    hudEl.classList.add('hidden');
    SFX.setMode('calm');
    let sel = 'arm';
    const render = () => {
      const run = G.run, sum = armySummary(run.robots);
      const cards = run.robots.map(r => {
        const R = RARITY[r.rarity];
        const slots = [];
        for (let k = 0; k < R.slots; k++) {
          const p = r.parts[k];
          slots.push(p
            ? `<button class="slot full" data-rid="${r.id}" data-k="${k}" title="点一下拆回仓库">${partChip(p)}<small>${PARTS[p].name}</small></button>`
            : `<button class="slot empty" data-rid="${r.id}" data-k="${k}" title="装上选中的零件">＋</button>`);
        }
        return `
          <div class="bot-card r-${r.rarity}">
            ${botCanvas(r, 58)}
            <div class="bc-body">
              <div class="bc-name"><b>${r.name}</b><span class="rar" style="color:${RAR_INK[r.rarity]}">${R.name}</span></div>
              <div class="bc-meta">${PERSONALITIES[r.personality].name} · 力气 ${robotPower(r)}</div>
              <div class="slots">${slots.join('')}</div>
            </div>
          </div>`;
      }).join('');
      const parts = PART_ORDER.map(p => {
        const P = PARTS[p], inv = run.inventory[p] || 0;
        return `
          <button class="part-card ${sel === p ? 'sel' : ''}" data-part="${p}">
            ${partChip(p, 'big')}
            <div><b>${P.name}</b><span>${P.desc}</span></div>
            <div class="pc-right"><em>🪙 ${P.price}</em>${inv ? `<small>仓库 ×${inv}</small>` : ''}</div>
          </button>`;
      }).join('');
      const L = LEVELS[next];
      show(`
        <div class="card shop">
          <div class="shop-head">
            <div>
              <h2>机器人工坊</h2>
              <p class="flavor">下一站：<b>第 ${next + 1} 关 · ${L.name}</b>（${L.eggs.length} 颗蛋）</p>
            </div>
            <div class="wallet">🪙 <b>${run.coins}</b></div>
          </div>
          <div class="ws-sum">伙伴 <b>${sum.count}</b> · 力气 <b>${sum.power}</b> · 消音垫 ${sum.parts.pad} · 护盾 ${sum.parts.shield} · 安眠铃 ${sum.parts.bell}</div>
          <div class="ws-grid">
            <div class="bot-list">${cards}</div>
            <div class="part-list">
              <h3>① 选一个零件</h3>
              ${parts}
              <p class="ws-help">② 再点机器人身上的「＋」装上。仓库里有就先用仓库的，没有就花金币买。<br>点已经装上的零件，会拆下来放回仓库（不退金币）。</p>
            </div>
          </div>
          <div class="btn-row">
            <button class="btn" data-act="title">回到标题</button>
            <button class="btn primary" data-act="go">出发 → <kbd>Enter</kbd></button>
          </div>
        </div>`, 'dim shop-screen');
      paintBots(screenEl, run.robots);
      screenEl.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { sel = b.dataset.part; SFX.click(); render(); });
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
          else { SFX.deny(); showBanner(`金币不够买${PARTS[sel].name}（要 ${PARTS[sel].price}）`, 2); return; }
          r.parts.push(sel);
        }
        saveGame(); render();
      });
      screenEl.querySelector('[data-act=go]').onclick = () => { SFX.click(); intro(next); };
      screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    };
    render();
  }

  // ---------------- 结局：大家庭合影 ----------------
  function ending() {
    G.phase = 'ending';
    hudEl.classList.add('hidden');
    SFX.setMode('calm');
    const run = G.run;
    const total = run.best.reduce((a, b) => a + b, 0);
    const time = run.bestTime.reduce((a, b) => a + b, 0);
    const order = { legendary: 0, rare: 1, normal: 2 };
    const robots = run.robots.slice().sort((a, b) => order[a.rarity] - order[b.rarity]);
    const msg = total >= 15 ? '传说级大盗！每一关都是三颗星。' : total >= 11 ? '干得漂亮！要不要回去把剩下的星星也拿了？' : '大家平安回家，一个都没少。';
    show(`
      <div class="card ending">
        <h2>大盗凯旋！</h2>
        <p class="flavor">从两个小机器人开始，现在是 ${robots.length} 口的大家庭。</p>
        <div class="family">${robots.map(r => `<div class="fam ${r.rarity}">${botCanvas(r, r.rarity === 'legendary' ? 64 : 50)}<b>${r.name}</b><span>${r.parts.map(p => partChip(p, 'tiny')).join('') || '&nbsp;'}</span></div>`).join('')}</div>
        <div class="stats">
          <div><span>总星数</span><b class="gold">${total} / 15</b></div>
          <div><span>总用时</span><b>${fmtTime(time)}</b><em>各关最好成绩</em></div>
          <div><span>吵醒龙</span><b>${run.wakesTotal}</b><em>次</em></div>
        </div>
        <div class="level-stars">${LEVELS.map((L, k) => `<div><span>${L.name}</span><b>${starStr(run.best[k])}</b></div>`).join('')}</div>
        <p class="flavor">${msg}</p>
        <div class="btn-row">
          <button class="btn" data-act="replay">重玩某一关</button>
          <button class="btn primary" data-act="title">回到标题</button>
        </div>
      </div>`, 'dim');
    paintBots(screenEl, run.robots);
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    screenEl.querySelector('[data-act=replay]').onclick = () => { SFX.click(); levelSelect(); };
    spawnConfettiDom();
  }

  function levelSelect() {
    G.phase = 'select';
    show(`
      <div class="card">
        <h2>选一关重玩</h2>
        <p class="flavor">伙伴和零件都保留。新拿到的星星还有金币奖励。</p>
        <div class="sel-grid">${LEVELS.map((L, k) => `<button class="btn sel" data-l="${k}"><b>${L.id}. ${L.name}</b><span>${starStr(G.run.best[k])}</span></button>`).join('')}</div>
        <div class="btn-row"><button class="btn primary" data-act="back">返回</button></div>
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
    skMode: $('sk-mode'), skShield: $('sk-shield'), skBell: $('sk-bell'), skHide: $('sk-hidden'),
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
  function refreshStatic() { cache.clear(); }

  function hud() {
    const S = G.S;
    if (!S) return;
    const L = S.L, g = S.group, st = S.stats || refreshStats();
    // 警觉
    const a = S.maxAlert;
    set(H.alertFill, 'w', a.toFixed(0) + '%', 'width');
    let tag = '熟睡', tc = 'tag ok';
    if (S.anyAwake) { tag = '醒了!!'; tc = 'tag danger pulse'; }
    else if (a >= 80) { tag = '要醒了!'; tc = 'tag danger'; }
    else if (a >= 55) { tag = '翻身了'; tc = 'tag warn'; }
    else if (a >= 25) { tag = '睡得不稳'; tc = 'tag mid'; }
    set(H.alertTag, 't', tag); set(H.alertTag, 'c', tc, 'class');
    set(H.alertPill, 'c', 'pill' + (S.anyAwake ? ' danger' : a >= 55 ? ' warn' : ''), 'class');
    const e = S.emitSmooth;
    const lv = e < 1 ? 0 : e < 6 ? 1 : e < 14 ? 2 : e < 28 ? 3 : e < 50 ? 4 : 5;
    set(H.noiseLbl, 't', '脚步声：' + ['静悄悄', '很轻', '轻', '有点响', '很吵', '超吵!'][lv]);
    set(H.noiseBars, 'h', [1, 2, 3, 4, 5].map(k => `<i class="${k <= lv ? (lv >= 4 ? 'r' : lv >= 3 ? 'y' : 'g') : ''}"></i>`).join(''), 'html');
    // 时间、蛋、龙醒
    const elapsed = S.timeMax - S.timeLeft;
    set(H.lvl, 't', `第${L.id}关 · ${L.name}`);
    set(H.timer, 't', fmtTime(S.timeLeft));
    set(H.timer, 'c', S.timeLeft < 30 ? 'low' : '', 'class');
    set(H.par, 't', S.parMissed ? '已超过目标用时' : `目标还剩 ${fmtTime(S.par - elapsed)}`);
    set(H.par, 'c', S.parMissed ? 'missed' : '', 'class');
    set(H.timeFill, 'w', (100 * S.timeLeft / S.timeMax).toFixed(1) + '%', 'width');
    set(H.eggs, 't', `${S.delivered}/${S.eggs.length}`);
    set(H.wakes, 't', String(S.wakes));
    const quiet = S.wakes === 0, fast = !S.parMissed;
    set(H.starsGoal, 'h', `<span class="${S.delivered >= S.eggs.length ? 'on' : ''}">★过关</span><span class="${quiet ? 'on' : 'lost'}">★不吵醒龙</span><span class="${fast ? 'on' : 'lost'}">★目标用时</span>`, 'html');
    set(H.coins, 't', String(S.over ? G.run.coins : G.run.coins + S.coinsGot));
    // 军团
    const dz = S.bots.length - st.count;
    const rar = { normal: 0, rare: 0, legendary: 0 };
    for (const b of S.bots) rar[b.data.rarity]++;
    set(H.squadN, 't', '×' + S.bots.length);
    set(H.squadPower, 't', String(st.power));
    set(H.squadRar, 'h', `<span>普通 ${rar.normal}</span>${rar.rare ? `<span class="r">稀有 ${rar.rare}</span>` : ''}${rar.legendary ? `<span class="l">传奇 ${rar.legendary}</span>` : ''}`, 'html');
    set(H.squadDizzy, 't', dz ? `${dz} 个晕倒（不算力气）` : '');
    // 搬运
    const W = carriedWeight();
    let lbl, txt, egg = S.carried[0];
    if (S.carried.length) {
      lbl = `搬运中 · ${S.carried.length} 颗蛋`;
      txt = st.power >= W * 1.5 ? '力气富余，走得快' : '回窝就会放下';
      set(H.carryNum, 't', `重 ${W} / 力气 ${st.power}`);
      set(H.carryFill, 'w', Math.min(100, 100 * W / Math.max(1, st.power)).toFixed(0) + '%', 'width');
      set(H.carryFill, 'c', 'ok', 'class');
    } else {
      let best = null, bd = 1e9;
      for (const x of S.eggs) if (x.state === 'idle') { const d = hyp(x.x - g.x, x.y - g.y); if (d < bd) { bd = d; best = x; } }
      egg = best;
      if (egg) {
        lbl = '最近的蛋 · ' + egg.name;
        txt = st.power >= egg.weight ? `抬得动，孵出${RARITY[egg.rarity].name}` : `还差 ${egg.weight - st.power} 点力气`;
        set(H.carryNum, 't', `要 ${egg.weight} / 力气 ${st.power}`);
        set(H.carryFill, 'w', Math.min(100, 100 * st.power / egg.weight).toFixed(0) + '%', 'width');
        set(H.carryFill, 'c', st.power >= egg.weight ? 'ok' : 'low', 'class');
      } else {
        lbl = '蛋都送到了'; txt = '等它们孵化～';
        set(H.carryNum, 't', ''); set(H.carryFill, 'w', '0%', 'width');
      }
    }
    if (egg) set(H.carryImg, 's', `assets/${EGG_TYPES[egg.type].img}.png`, 'src');
    set(H.carryLbl, 't', lbl); set(H.carryTxt, 't', txt);
    // 状态
    const modeTxt = { idle: '停着', sneak: '踮脚', walk: '走', dash: '冲刺' }[g.mode];
    set(H.skMode, 't', `${modeTxt} · 体力 ${Math.round(100 * g.stamina / g.maxStam)}%`);
    set(H.skMode, 'c', 'skill mode-' + g.mode, 'class');
    set(H.skShield, 'c', 'skill shield' + (st.shields > 0 || S.shields > 0 ? '' : ' gone') + (S.shields > 0 ? '' : ' used'), 'class');
    set(H.skShield, 't', `护盾 ${S.shields}/${st.shields}`);
    set(H.skBell, 'c', 'skill bell' + (st.bells > 0 ? '' : ' gone'), 'class');
    set(H.skBell, 't', S.bellCD > 0 ? `安眠铃 ${Math.ceil(S.bellCD)} 秒` : '安眠铃 就绪');
    set(H.skHide, 'c', 'skill hide' + (S.hidden ? ' on' : ' gone'), 'class');
  }

  return { title, intro, play, pause, resume, showResult, shop, ending, hud, show, hide };
})();

// ---------------- 输入：鼠标为主，键盘只留暂停和静音 ----------------
const CODE_MAP = { KeyP: 'p', KeyM: 'm', Enter: 'enter', NumpadEnter: 'enter', Escape: 'escape' };
function keyOf(e) { return CODE_MAP[e.code] || (e.key || '').toLowerCase(); }

window.addEventListener('keydown', e => {
  SFX.init();
  const k = keyOf(e);
  if (k === 'enter' || k === ' ') e.preventDefault();
  if (e.repeat) return;
  if (k === 'm') { const m = SFX.toggleMute(); $('btn-mute').classList.toggle('off', m); if (G.phase === 'play') showBanner(m ? '已静音' : '声音已打开', 1.2); return; }
  if (G.phase === 'play') {
    if (k === 'p' || k === 'escape') UI.pause();
  } else if (G.phase === 'paused') {
    if (k === 'p' || k === 'escape') UI.resume();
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
  if (G.phase !== 'play' || e.button !== 0) return;
  Input.mouse.down = true; Input.mouse.inside = true;
  Input.mouse.x = e.clientX; Input.mouse.y = e.clientY;
  Input.press = { x: e.clientX, y: e.clientY };
  try { cv.setPointerCapture(e.pointerId); } catch (err) { }
});
cv.addEventListener('pointermove', e => { Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; Input.mouse.inside = true; });
cv.addEventListener('pointerleave', () => { if (!Input.mouse.down) Input.mouse.inside = false; });
window.addEventListener('pointerup', () => { Input.mouse.down = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
$('btn-pause').onclick = () => { SFX.click(); UI.pause(); };
$('btn-mute').onclick = () => { const m = SFX.toggleMute(); $('btn-mute').classList.toggle('off', m); };
$('btn-mute').classList.toggle('off', SFX.muted);

// ---------------- 主循环 ----------------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  if (G.phase === 'play' && G.S) {
    update(dt);
    G.run.playTime += dt;
  }
  try { Render.draw(G.phase === 'play' || G.phase === 'intro' ? dt : 0); }
  catch (err) { console.error(err); }
  if (G.phase === 'play') UI.hud();
  if (bannerT > 0) { bannerT -= dt || 0.016; if (bannerT <= 0) bannerEl.className = ''; }
  requestAnimationFrame(frame);
}

(function boot() {
  const bar = $('load-fill');
  loadImages(p => { if (bar) bar.style.width = (p * 100).toFixed(0) + '%'; }).then(() => {
    $('loading').remove();
    UI.title();
    requestAnimationFrame(frame);
  });
})();

// 调试用（控制台）：EH.go(3) 跳到第 3 关，EH.win() 直接过关，EH.coins(100) 加金币
window.EH = {
  G, win: () => G.S && finishLevel(true), go: n => UI.intro(n - 1), coins: n => { G.run.coins += n; },
};
