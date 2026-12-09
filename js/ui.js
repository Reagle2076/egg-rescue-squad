'use strict';
// =============================================================
// 蛋蛋大盗 · 界面、输入、主循环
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
function botImg(shape, k = 1, cls = 'mini-bot') { return `<img class="${cls}" src="assets/bot_${shape}_${roleColor(shape, k)}.png" alt="">`; }
function roleEffect(s, st) {
  if (s === 'round') return '力气 1';
  if (s === 'square') return '力气 2';
  if (s === 'droplet') return st.n.droplet ? `噪音 -${Math.round((1 - st.hush) * 100)}% · 摇篮曲 ×${st.lullaby}` : '全队更安静 · 给摇篮曲';
  return st.n.hexagon ? `护盾 ×${st.shields}` : '护盾挡龙火';
}
// 军团面板：shapes 不含队长
function armyHTML(shapes, title = '你的军团') {
  const st = armyStats(['round', ...shapes]);
  return `
    <div class="army">
      <div class="army-top"><span>${title}</span><b>×${st.count}</b><span class="pw">力气 <b>${st.power}</b></span></div>
      <div class="army-roles">${ROLE_ORDER.map(s => `
        <div class="role ${st.n[s] ? '' : 'none'}" title="${ROLES[s].desc}">
          ${botImg(s, 1, 'role-img')}
          <div><b>${ROLES[s].name} ×${st.n[s]}</b><small>${roleEffect(s, st)}</small></div>
        </div>`).join('')}
      </div>
    </div>`;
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
    const bots = ['round_coral', 'square_mint', 'droplet_yellow', 'hexagon_blue', 'round_orange', 'droplet_mint', 'square_blue']
      .map((b, i) => `<img class="t-bot" style="--i:${i}" src="assets/bot_${b}.png" alt="">`).join('');
    show(`
      <div class="title-wrap">
        <img class="t-dragon" src="assets/dragon_sleeping.png" alt="">
        <div class="t-z">Z<span>z</span><i>z</i></div>
        <div class="title-card">
          <div class="t-kicker">EGG HEIST · 机器人小队的龙穴夜行</div>
          <h1>蛋蛋大盗</h1>
          <p class="t-sub">从 2 个小机器人开始，趁龙睡着偷蛋回家。<br>每颗蛋都会孵出新伙伴，一路滚成浩浩荡荡的机器人大军！</p>
          <div class="t-btns">
            ${canCont ? `<button class="btn primary alt" data-act="cont">继续 · 第 ${sv.run.level + 1} 关</button>` : ''}
            <button class="btn ${canCont ? '' : 'primary'}" data-act="new">${canCont ? '重新开始' : '开始游戏'}</button>
            <button class="btn" data-act="help">玩法说明</button>
          </div>
          <div class="t-meta">5 个龙穴 · 约 10–15 分钟 · 建议用键盘</div>
        </div>
        <div class="t-squad">${bots}<img class="t-egg" src="assets/egg_big.png" alt=""></div>
      </div>`, 'title');
    screenEl.querySelector('[data-act=new]').onclick = () => {
      SFX.init(); SFX.click();
      if (canCont && !window.confirm('重新开始会清空当前进度（金币、升级、星星），确定吗？')) return;
      G.run = newRun(); G.seenHints = new Set(); saveGame();
      intro(0);
    };
    const c = screenEl.querySelector('[data-act=cont]');
    if (c) c.onclick = () => {
      SFX.init(); SFX.click();
      G.run = Object.assign(newRun(), sv.run); G.seenHints = new Set(sv.hints || []);
      shop(G.run.level);
    };
    screenEl.querySelector('[data-act=help]').onclick = () => { SFX.init(); SFX.click(); help(); };
  }

  function controlsHTML() {
    return `
      <div class="keys">
        <div><kbd>W A S D</kbd><kbd>方向键</kbd><span>移动（也可以按住鼠标左键）</span></div>
        <div><kbd>Shift</kbd><kbd>C</kbd><span>踮脚走（按住 Shift，或按 C 切换）</span></div>
        <div><kbd>空格</kbd><span>冲刺：很快但很吵，耗体力</span></div>
        <div><kbd>E</kbd><span>放下手里的蛋</span></div>
        <div><kbd>Q</kbd><span>摇篮曲（每 2 个消音师给 1 次）</span></div>
        <div><kbd>Enter</kbd><span>达到目标后，在窝里提前收工</span></div>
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
            <p>每个龙穴都有时间限制（天亮之前）。把蛋搬回<b>窝</b>里换分数，达到目标分就过关；全部偷光拿 ★★★。</p>
            <h3>养大你的军团</h3>
            <p>你从 2 个机器人开始。每颗蛋都会孵出新伙伴，<b>伙伴会一直跟着你到下一关</b>——最后会是一支浩浩荡荡的大军。军团的<b>力气</b>够了，才搬得动大蛋、推得开石门。</p>
            <div class="egg-legend">
              ${ROLE_ORDER.map(s => `<div class="egg-row">${botImg(s, 1, 'role-img')}<div><b>${ROLES[s].name} · ${ROLES[s].tag}</b><span>${ROLES[s].desc}</span></div></div>`).join('')}
            </div>
          </div>
          <div class="help-col">
            <h3>别吵醒龙</h3>
            <p>你走路会发出声音，离龙越近、搬的蛋越重、地面越吵，龙的<b>警觉条</b>涨得越快。踮脚几乎没声音。</p>
            <p>龙醒了会追你、喷火。被火烧到会掉蛋、伙伴会晕倒（碰一下就能救回）。逃回窝里最安全。</p>
            <h3>操作</h3>
            ${controlsHTML()}
          </div>
        </div>
        <div class="btn-row"><button class="btn primary" data-act="back">知道了</button></div>
      </div>`);
    screenEl.querySelector('[data-act=back]').onclick = () => { SFX.click(); title(); };
  }

  function legendRow(type, count) {
    const T = EGG_TYPES[type];
    return `<div class="egg-row"><img src="assets/${T.img}.png" alt=""><div><b>${T.name}${count ? ` ×${count}` : ''}</b><span>需 ${T.weight} 力气 · ${T.pts} 分${T.hatch.length ? ` · 孵出 ${T.hatch.length} 个伙伴` : ' · 孵出……？'}</span></div></div>`;
  }

  // ---------------- 关卡介绍 ----------------
  function intro(i) {
    startLevel(i);
    G.phase = 'intro';
    hudEl.classList.add('hidden');
    const L = LEVELS[i];
    const S = G.S;
    const total = L.eggs.reduce((a, e) => a + EGG_TYPES[e[0]].pts, 0);
    const types = [...new Set(L.eggs.map(e => e[0]))];
    const hatchTotal = L.eggs.reduce((a, e) => a + (e[3] || EGG_TYPES[e[0]].hatch).length, 0);
    const shapes = S.bots.map(b => b.shape);
    show(`
      <div class="card intro">
        <div class="lvl-num">第 ${L.id} 关 / ${LEVELS.length}</div>
        <h2>${L.name} <small>${L.en}</small></h2>
        <p class="flavor">${L.flavor}</p>
        <div class="goal-row">
          <div class="goal"><span class="st">★</span>${L.targets[0]} 分<em>过关</em></div>
          <div class="goal"><span class="st">★★</span>${L.targets[1]} 分</div>
          <div class="goal"><span class="st">★★★</span>全部 ${total} 分</div>
          <div class="goal time">⏳ ${fmtTime(S.timeMax)}<em>全偷光可 +${hatchTotal} 伙伴</em></div>
        </div>
        ${armyHTML(shapes, '出征军团')}
        ${S.reinforce ? `<p class="reinforce">援军赶到：保底补上 ${S.reinforce} 个搬运工（这关至少要 ${L.floor} 人）</p>` : ''}
        <div class="intro-grid">
          <div>
            <h3>这里的蛋</h3>
            <div class="egg-legend">${types.map(t => legendRow(t, L.eggs.filter(e => e[0] === t).length)).join('')}</div>
          </div>
          <div>
            <h3>${i === 0 ? '基本操作' : '本关新东西'}</h3>
            <ul class="tips">${L.tips.map(t => `<li><b>${t[0]}</b>${t[1]}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn" data-act="title">回到标题</button>
          <button class="btn primary" data-act="go">出发！<kbd>Enter</kbd></button>
        </div>
      </div>`, 'dim');
    screenEl.querySelector('[data-act=go]').onclick = () => { SFX.init(); SFX.click(); play(); };
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
  }

  function play() {
    hide();
    G.phase = 'play';
    hudEl.classList.remove('hidden');
    Input.keys = {};
    const L = G.S.L;
    if (L.id === 1) showBanner('把蛋搬回左边的窝！先去拿最近的小银蛋。', 5);
    else showBanner(`${L.name}：军团 ${squadCount()} 人出征！天亮前拿到 ${L.targets[0]} 分。`, 3.5);
    refreshStatic();
  }

  // ---------------- 暂停 ----------------
  function pause() {
    if (G.phase !== 'play' || (G.S && G.S.over)) return;
    G.phase = 'paused';
    Input.keys = {}; Input.mouse.down = false;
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
    bannerEl.className = ''; bannerT = 0;
    hudEl.classList.add('hidden');
    if (r.success) {
      const starsHtml = [0, 1, 2].map(k => `<span class="big-star ${k < r.stars ? 'on' : ''}" style="--d:${0.25 + k * 0.35}s">★</span>`).join('');
      show(`
        <div class="card result">
          <div class="lvl-num">第 ${L.id} 关 · ${L.name}</div>
          <h2>${r.stars === 3 ? '一颗不剩，全偷光了！' : '洗劫成功！'}</h2>
          <div class="stars">${starsHtml}</div>
          <div class="army-grow">
            <span>军团</span><b>${r.armyBefore}</b><i>→</i><b class="big">${r.armyAfter}</b>
            <em>${r.armyAfter > r.armyBefore ? `+${r.armyAfter - r.armyBefore} 个新伙伴，下一关继续跟着你` : '下一关继续跟着你'}</em>
          </div>
          <div class="stats">
            <div><span>蛋分</span><b>${r.score}</b><em>目标 ${L.targets[0]} / ${L.targets[1]}</em></div>
            <div><span>捡到金币</span><b>+${r.coinsGot}</b></div>
            <div><span>新星奖励</span><b>+${r.bonus}</b><em>${r.prev ? `之前最好 ${starStr(r.prev)}` : '每颗新星 +5'}</em></div>
            <div><span>钱包</span><b class="gold">${G.run.coins}</b></div>
          </div>
          <div class="btn-row">
            <button class="btn" data-act="retry">重玩本关</button>
            <button class="btn primary" data-act="next">${last ? '看结局' : '去工坊 →'}</button>
          </div>
        </div>`, 'dim');
      setTimeout(() => {
        screenEl.querySelectorAll('.big-star.on').forEach((el, k) => setTimeout(() => SFX.star(k), 250 + k * 350));
      }, 0);
      screenEl.querySelector('[data-act=next]').onclick = () => { SFX.click(); last ? ending() : shop(i + 1); };
    } else {
      show(`
        <div class="card result fail">
          <div class="lvl-num">第 ${L.id} 关 · ${L.name}</div>
          <h2>天亮了……</h2>
          <p class="flavor">龙伸了个懒腰，小队只好空着手溜回家。<br>拿到 <b>${r.score}</b> 分，过关需要 <b>${L.targets[0]}</b> 分。<br>别担心：再试一次时，军团会恢复成这一关开始时的样子。</p>
          <p class="fail-tip">${failTip()}</p>
          <div class="btn-row">
            <button class="btn" data-act="title">回到标题</button>
            <button class="btn primary" data-act="retry">再试一次 <kbd>Enter</kbd></button>
          </div>
        </div>`, 'dim');
      screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    }
    screenEl.querySelector('[data-act=retry]').onclick = () => { SFX.click(); startLevel(i); play(); };
  }

  function failTip() {
    const S = G.S;
    if (S.hitsTaken >= 3) return '小提示：龙醒了就先躲回窝或蘑菇丛，等它回去睡觉再出来。';
    if (S.knockedTotal >= 3) return '小提示：晕倒的伙伴走过去碰一下就能救回来，人手越多搬得越快。';
    return '小提示：深睡（蓝色大 Z）时可以正常走，只在靠近龙或浅睡时踮脚，能省下很多时间。';
  }

  // ---------------- 工坊 ----------------
  function shop(next) {
    G.phase = 'shop';
    G.S = null;
    hudEl.classList.add('hidden');
    SFX.setMode('calm');
    const render = () => {
      const army = G.run.army;
      const porters = army.filter(s => s === 'round').length;
      const cards = WORKSHOP.map(w => {
        const noPorter = w.from && porters === 0, poor = G.run.coins < w.cost, ok = !noPorter && !poor;
        const icon = w.from
          ? `${botImg('round', 1, 'ws-from')}<i>→</i>${botImg(w.to, 1, 'ws-to')}`
          : `<i>+</i>${botImg('round', 2, 'ws-to')}`;
        return `
          <div class="up-card ${ok ? '' : 'off'}">
            <div class="up-icon ws">${icon}</div>
            <div class="up-body">
              <b>${w.name}</b>
              <p>${w.desc}${noPorter ? '<br><em>没有可改造的搬运工了</em>' : ''}</p>
            </div>
            <button class="btn buy ${ok ? '' : 'poor'}" data-ws="${w.id}" ${ok ? '' : 'disabled'}>🪙 ${w.cost}</button>
          </div>`;
      }).join('');
      const L = LEVELS[next], willReinforce = Math.max(0, L.floor - (army.length + 1));
      show(`
        <div class="card shop">
          <div class="shop-head">
            <div>
              <h2>机器人工坊</h2>
              <p class="flavor">用偷来的金币扩充和改造军团。下一站：<b>第 ${next + 1} 关 · ${L.name}</b></p>
            </div>
            <div class="wallet">🪙 <b>${G.run.coins}</b></div>
          </div>
          ${armyHTML(army)}
          ${willReinforce ? `<p class="reinforce">下一关至少要 ${L.floor} 人，出发时会有 ${willReinforce} 个搬运工援军补上。</p>` : ''}
          <div class="up-grid">${cards}</div>
          <div class="btn-row">
            <button class="btn" data-act="title">回到标题</button>
            <button class="btn primary" data-act="go">出发 → <kbd>Enter</kbd></button>
          </div>
        </div>`, 'dim shop-screen');
      screenEl.querySelectorAll('[data-ws]').forEach(b => b.onclick = () => {
        const w = WORKSHOP.find(x => x.id === b.dataset.ws);
        if (!w || G.run.coins < w.cost) { SFX.deny(); return; }
        if (w.from) {
          const idx = G.run.army.lastIndexOf(w.from);
          if (idx < 0) { SFX.deny(); return; }
          G.run.army[idx] = w.to;
        } else G.run.army.push(w.to);
        G.run.coins -= w.cost;
        SFX.buy(); saveGame(); render();
      });
      screenEl.querySelector('[data-act=go]').onclick = () => { SFX.click(); intro(next); };
      screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    };
    render();
  }

  // ---------------- 结局 ----------------
  function ending() {
    G.phase = 'ending';
    hudEl.classList.add('hidden');
    SFX.setMode('calm');
    const total = G.run.best.reduce((a, b) => a + b, 0);
    const msg = total >= 15 ? '传说级大盗！每一个龙穴都被你搬空了。' : total >= 11 ? '干得漂亮！要不要回去把剩下的星星也拿了？' : '小队平安回家，还多了一位特别的家人。';
    show(`
      <div class="card ending">
        <div class="end-art">
          <img class="e-baby" src="assets/dragon_awake.png" alt="">
          <img class="e-bot b1" src="assets/bot_round_coral.png" alt="">
          <img class="e-bot b2" src="assets/bot_hexagon_mint.png" alt="">
          <img class="e-bot b3" src="assets/bot_droplet_yellow.png" alt="">
        </div>
        <h2>大盗凯旋！</h2>
        <p class="flavor">龙母之蛋孵出了一只小龙。它不怕机器人，反而跟着你的军团摇摇摆摆地回了家。</p>
        <div class="stats">
          <div><span>最终军团</span><b class="gold">×${G.run.army.length + 1}</b><em>从 2 个开始</em></div>
          <div><span>总星数</span><b class="gold">${total} / 15</b></div>
          <div><span>游戏时长</span><b>${fmtTime(G.run.playTime)}</b></div>
          <div><span>剩余金币</span><b>${G.run.coins}</b></div>
        </div>
        <div class="level-stars">${LEVELS.map((L, k) => `<div><span>${L.name}</span><b>${starStr(G.run.best[k])}</b></div>`).join('')}</div>
        <p class="flavor">${msg}</p>
        <div class="btn-row">
          <button class="btn" data-act="replay">重玩某一关</button>
          <button class="btn primary" data-act="title">回到标题</button>
        </div>
      </div>`, 'dim');
    screenEl.querySelector('[data-act=title]').onclick = () => { SFX.click(); title(); };
    screenEl.querySelector('[data-act=replay]').onclick = () => { SFX.click(); levelSelect(); };
    spawnConfettiDom();
  }

  function levelSelect() {
    G.phase = 'select';
    show(`
      <div class="card">
        <h2>选一关重玩</h2>
        <p class="flavor">升级会保留。新拿到的星星还有金币奖励。</p>
        <div class="sel-grid">${LEVELS.map((L, k) => `<button class="btn sel" data-l="${k}"><b>${L.id}. ${L.name}</b><span>${starStr(G.run.best[k])}</span></button>`).join('')}</div>
        <div class="btn-row"><button class="btn primary" data-act="back">返回</button></div>
      </div>`, 'dim');
    screenEl.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { SFX.click(); intro(+b.dataset.l); });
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
    alertFill: $('alert-fill'), alertTag: $('alert-tag'), noiseLbl: $('noise-lbl'), noiseBars: $('noise-bars'),
    lvl: $('lvl-name'), timer: $('timer'), score: $('score'), timeFill: $('time-fill'), starsGoal: $('stars-goal'),
    coins: $('coins'), squadN: $('squad-n'), squadDizzy: $('squad-dizzy'), squadPower: $('squad-power'), squadRoles: $('squad-roles'),
    carryImg: $('carry-img'), carryLbl: $('carry-lbl'), carryNum: $('carry-num'), carryFill: $('carry-fill'), carryTxt: $('carry-txt'),
    skSneak: $('sk-sneak'), skLull: $('sk-lullaby'), skShield: $('sk-shield'), skHide: $('sk-hidden'), skDash: $('sk-dash'), alertPill: $('hud-alert'),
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
    const L = S.L;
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
    const names = ['静悄悄', '很轻', '轻', '有点响', '很吵', '超吵!'];
    set(H.noiseLbl, 't', '脚步声：' + names[lv]);
    set(H.noiseBars, 'h', [1, 2, 3, 4, 5].map(k => `<i class="${k <= lv ? (lv >= 4 ? 'r' : lv >= 3 ? 'y' : 'g') : ''}"></i>`).join(''), 'html');
    // 时间与分数
    set(H.lvl, 't', `第${L.id}关 · ${L.name}`);
    set(H.timer, 't', fmtTime(S.timeLeft));
    set(H.timer, 'c', S.timeLeft < 30 ? 'low' : '', 'class');
    set(H.timeFill, 'w', (100 * S.timeLeft / S.timeMax).toFixed(1) + '%', 'width');
    set(H.score, 't', `${S.score} 分`);
    const st = S.score >= L.targets[0] ? (S.eggs.every(x => x.state === 'done' || x.state === 'hatching') ? 3 : S.score >= L.targets[1] ? 2 : 1) : 0;
    set(H.starsGoal, 'h', `<span class="${st >= 1 ? 'on' : ''}">★${L.targets[0]}</span><span class="${st >= 2 ? 'on' : ''}">★★${L.targets[1]}</span><span class="${st >= 3 ? 'on' : ''}">★★★全部</span>`, 'html');
    set(H.coins, 't', String(S.over ? G.run.coins : G.run.coins + S.coinsGot));
    // 军团
    const ss = S.stats || refreshStats();
    const sq = ss.count, pw = ss.power, dz = S.bots.length + 1 - sq;
    set(H.squadN, 't', '×' + sq);
    set(H.squadPower, 't', String(pw));
    set(H.squadDizzy, 't', dz ? `${dz} 个晕倒` : '');
    set(H.squadRoles, 'h', ROLE_ORDER.filter(s => ss.n[s]).map(s => `<span class="rc">${botImg(s)}${ss.n[s]}</span>`).join(''), 'html');
    // 蛋
    let egg = S.carry, lbl, txt;
    if (egg) { lbl = '搬运中 · ' + egg.name; txt = pw >= egg.weight ? (pw >= egg.weight * 1.5 ? '力气富余，搬得飞快' : '搬得动') : '力气不够，好吃力！'; }
    else {
      let best = null, bd = 1e9;
      for (const x of S.eggs) if (x.state === 'idle') { const d = hyp(x.x - S.leader.x, x.y - S.leader.y); if (d < bd) { bd = d; best = x; } }
      egg = best;
      if (egg) { lbl = '最近的蛋 · ' + egg.name; txt = pw >= egg.weight ? '搬得动' : `还差 ${egg.weight - pw} 点力气`; }
      else { lbl = '蛋都搬完了'; txt = '等它们孵化～'; }
    }
    if (egg) set(H.carryImg, 's', `assets/${EGG_TYPES[egg.type].img}.png`, 'src');
    set(H.carryLbl, 't', lbl); set(H.carryTxt, 't', txt);
    if (egg) {
      set(H.carryNum, 't', `${pw} / ${egg.weight}`);
      set(H.carryFill, 'w', Math.min(100, 100 * pw / egg.weight).toFixed(0) + '%', 'width');
      set(H.carryFill, 'c', pw >= egg.weight ? 'ok' : 'low', 'class');
    } else { set(H.carryNum, 't', ''); set(H.carryFill, 'w', '0%', 'width'); }
    // 技能
    set(H.skSneak, 'c', 'skill' + ((Input.sneakToggle || Input.keys.shift) ? ' on' : ''), 'class');
    set(H.skDash, 'c', 'skill' + (S.leader.dashing ? ' on' : '') + (S.leader.stamina < 0.3 ? ' empty' : ''), 'class');
    set(H.skLull, 'c', 'skill' + (S.lullabyMax > 0 ? '' : ' gone') + (S.lullabyUses > 0 ? '' : ' used'), 'class');
    set(H.skLull, 't', `Q 摇篮曲 ×${S.lullabyUses}`);
    set(H.skShield, 'c', 'skill shield' + (ss.shields > 0 || S.shields > 0 ? '' : ' gone') + (S.shields > 0 ? '' : ' used'), 'class');
    set(H.skShield, 't', `🛡 护盾 ${S.shields}/${ss.shields}`);
    set(H.skHide, 'c', 'skill hide' + (S.hidden ? ' on' : ' gone'), 'class');
  }

  return { title, intro, play, pause, resume, showResult, shop, ending, hud, show, hide };
})();

// ---------------- 输入 ----------------
const CODE_MAP = {
  KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyE: 'e', KeyQ: 'q', KeyC: 'c', KeyP: 'p', KeyM: 'm',
  Space: ' ', ShiftLeft: 'shift', ShiftRight: 'shift', Enter: 'enter', NumpadEnter: 'enter', Escape: 'escape',
  ArrowUp: 'arrowup', ArrowDown: 'arrowdown', ArrowLeft: 'arrowleft', ArrowRight: 'arrowright',
};
function keyOf(e) { return CODE_MAP[e.code] || (e.key || '').toLowerCase(); }

window.addEventListener('keydown', e => {
  SFX.init();
  const k = keyOf(e);
  if (k === ' ' || k.startsWith('arrow') || k === 'enter') e.preventDefault();
  Input.keys[k] = true;
  if (e.repeat) return;
  if (k === 'm') { const m = SFX.toggleMute(); $('btn-mute').classList.toggle('off', m); if (G.phase === 'play') showBanner(m ? '已静音' : '声音已打开', 1.2); return; }
  if (G.phase === 'play') {
    if (k === 'e') { if (G.S.carry) { dropEgg(false); if (!(G.S.mother && G.S.mother.broodTarget)) showBanner('放下了蛋（再走过去就能搬起来）', 1.6); } }
    else if (k === 'q') useLullaby();
    else if (k === 'c') { Input.sneakToggle = !Input.sneakToggle; showBanner(Input.sneakToggle ? '踮脚模式：开（再按 C 关闭）' : '踮脚模式：关', 1.4); }
    else if (k === 'enter') tryFinishEarly();
    else if (k === 'p' || k === 'escape') UI.pause();
  } else if (G.phase === 'paused') {
    if (k === 'p' || k === 'escape') UI.resume();
  } else if (k === 'enter') {
    const b = document.querySelector('#screen .primary');
    if (b) b.click();
  }
});
window.addEventListener('keyup', e => { Input.keys[keyOf(e)] = false; if (e.key === 'Shift') Input.keys.shift = false; });
window.addEventListener('blur', () => { Input.keys = {}; Input.mouse.down = false; if (G.phase === 'play') UI.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.phase === 'play') UI.pause(); });

const cv = $('game');
cv.addEventListener('pointerdown', e => { SFX.init(); if (G.phase === 'play' && e.button === 0) { Input.mouse.down = true; Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; } });
window.addEventListener('pointermove', e => { Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; });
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

// ---------------- 启动 ----------------
(function boot() {
  const bar = $('load-fill');
  loadImages(p => { if (bar) bar.style.width = (p * 100).toFixed(0) + '%'; }).then(() => {
    $('loading').remove();
    UI.title();
    requestAnimationFrame(frame);
  });
})();

// 调试用（控制台）：EH.win() 直接过关，EH.go(n) 跳到第 n 关
window.EH = {
  G, win: () => G.S && finishLevel(true), go: n => UI.intro(n - 1),
  coins: n => { G.run.coins += n; },
};
