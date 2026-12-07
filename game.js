/* ============================================================================
   EGG HEIST: FIVE CHAMBERS — Main Simulation, AI, Stealth & Progression Engine
   ============================================================================ */
(() => {
  const Audio = window.EggAudio;
  const Ink = window.EggInk;
  const Lvl = window.EggLevels;

  const SAVE_KEY = 'egg_heist_five_chambers_v1';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // =========================================================================
  // 1. PERSISTENT CAMPAIGN DATA & SAVE/LOAD
  // =========================================================================
  let saveData = loadSave();

  function defaultSave() {
    return {
      unlockedChapter: 0,
      completedOnce: false,
      bestRank: null,
      activeRun: null
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return { ...defaultSave(), ...parsed };
    } catch {
      return defaultSave();
    }
  }

  function writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  // Campaign state across chapters
  let campaign = {
    chapterIdx: 0,
    squadSpecs: [],       // [{ shape, colorHex, name, seed }]
    relics: [],           // ['plush_slippers', ...]
    campChoices: [],      // ['feather_chime', ...]
    totalTime: 0,
    eggsHatched: 0,
    awakenings: 0,
    rescues: 0,
    chapterStartSnapshot: null
  };

  function makeInitialSquad(shapes) {
    return shapes.map((shape, i) => ({
      shape,
      colorHex: Lvl.PALETTE[i % Lvl.PALETTE.length],
      name: Lvl.BOT_NAMES[i % Lvl.BOT_NAMES.length],
      seed: 100 + i * 37
    }));
  }

  function cloneSnapshot() {
    return {
      chapterIdx: campaign.chapterIdx,
      squadSpecs: campaign.squadSpecs.map(s => ({ ...s })),
      relics: [...campaign.relics],
      campChoices: [...campaign.campChoices],
      totalTime: campaign.totalTime,
      eggsHatched: campaign.eggsHatched,
      awakenings: campaign.awakenings,
      rescues: campaign.rescues
    };
  }

  function persistActiveRun() {
    saveData.activeRun = cloneSnapshot();
    writeSave();
  }

  function hasRelic(id) { return campaign.relics.includes(id); }
  function hasCamp(id)  { return campaign.campChoices.includes(id); }

  // =========================================================================
  // 2. GEOMETRY HELPERS
  // =========================================================================
  function easeInOutCubic(t) {
    t = Math.max(0, Math.min(1, t));
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function pointInPoly(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  function pointInEllipse(px, py, e) {
    const dx = px - e.x, dy = py - e.y;
    const rot = -(e.rot || 0);
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const lx = dx * cr - dy * sr;
    const ly = dx * sr + dy * cr;
    return (lx * lx) / (e.rx * e.rx) + (ly * ly) / (e.ry * e.ry) <= 1.0;
  }

  function segCircleHit(ax, ay, bx, by, cx, cy, r) {
    const abx = bx - ax, aby = by - ay;
    const len2 = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, ((cx - ax) * abx + (cy - ay) * aby) / len2));
    const px = ax + abx * t, py = ay + aby * t;
    return Math.hypot(cx - px, cy - py) < r;
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function keepInsideCavern(ent, innerPoly) {
    if (pointInPoly(ent.x, ent.y, innerPoly)) return;
    let bestD2 = Infinity, bx = ent.x, by = ent.y;
    for (let i = 0; i < innerPoly.length; i++) {
      const a = innerPoly[i], b = innerPoly[(i + 1) % innerPoly.length];
      const abx = b[0] - a[0], aby = b[1] - a[1];
      const len2 = abx * abx + aby * aby || 1;
      const t = Math.max(0, Math.min(1, ((ent.x - a[0]) * abx + (ent.y - a[1]) * aby) / len2));
      const px = a[0] + abx * t, py = a[1] + aby * t;
      const d2 = (ent.x - px) ** 2 + (ent.y - py) ** 2;
      if (d2 < bestD2) { bestD2 = d2; bx = px; by = py; }
    }
    ent.x = bx;
    ent.y = by;
  }

  function pushOutOfBoulders(ent, boulders, extraR = 18) {
    for (const b of boulders) {
      const dx = ent.x - b.x, dy = ent.y - b.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const minD = b.r + extraR;
      if (d < minD) {
        ent.x = b.x + (dx / d) * minD;
        ent.y = b.y + (dy / d) * minD;
      }
    }
  }

  // =========================================================================
  // 3. LIVE CHAPTER STATE & BUILDER
  // =========================================================================
  let state = null;
  let bgCanvas = null;
  let paperPattern = null;
  let lastView = { scale: 1, ox: 0, oy: 0 };
  let appMode = 'title'; // 'title' | 'playing' | 'modal' | 'victory'
  let bannerTimer = 0;
  let goalTimer = 0;

  const keys = {};
  const mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };

  function spawnBotFromSpec(spec, x, y, idx) {
    return {
      x, y, vx: 0, vy: 0,
      shape: spec.shape,
      colorHex: spec.colorHex,
      name: spec.name,
      seed: spec.seed || (100 + idx * 37),
      phase: Math.random() * Math.PI * 2,
      blinkTimer: 1.2 + Math.random() * 3.0,
      blinking: 0,
      lookX: 1, lookY: 0,
      popScale: 1, hopZ: 0,
      dizzy: false,
      rescueProg: 0
    };
  }

  function getConsciousBots() {
    return state ? state.bots.filter(b => !b.dizzy) : [];
  }

  function getDizzyBots() {
    return state ? state.bots.filter(b => b.dizzy) : [];
  }

  function getLiftPower() {
    let lift = 0;
    for (const b of getConsciousBots()) {
      lift += (Lvl.BOT_ROLES[b.shape] ? Lvl.BOT_ROLES[b.shape].lift : 1);
    }
    if (hasCamp('gear_cart')) lift += 2;
    return lift;
  }

  function getMaxShields() {
    let hexCount = 0;
    for (const b of getConsciousBots()) if (b.shape === 'hexagon') hexCount++;
    return Math.min(3, hexCount) + (hasCamp('aegis_core') ? 1 : 0);
  }

  function getRoundCount() {
    return getConsciousBots().filter(b => b.shape === 'round').length;
  }

  function getDropletCount() {
    return getConsciousBots().filter(b => b.shape === 'droplet').length;
  }

  function getLullabyCooldownMax() {
    const drops = getDropletCount();
    let cd = Math.max(5.5, 14.0 - drops * 1.4);
    if (hasCamp('feather_chime')) cd *= 0.6;
    return cd;
  }

  function getLullabyPower() {
    const drops = getDropletCount();
    let p = 26 + drops * 5;
    if (hasCamp('feather_chime')) p = Math.max(42, p + 12);
    return p;
  }

  function loadChapter(idx, opts = {}) {
    const { playIntro = true, saveSnapshot = true } = opts;
    const level = Lvl.CHAPTERS[idx];
    campaign.chapterIdx = idx;
    if (idx > saveData.unlockedChapter) {
      saveData.unlockedChapter = idx;
      writeSave();
    }
    if (saveSnapshot) {
      campaign.chapterStartSnapshot = cloneSnapshot();
      persistActiveRun();
    }

    bgCanvas = Ink.bakeChapterBackdrop(level);

    const innerLeaderPoly = Ink.stepPolygon(level.cavernFloor, -28);
    const innerBotPoly = Ink.stepPolygon(level.cavernFloor, -20);

    const bots = campaign.squadSpecs.map((spec, i) => {
      const a = (i / Math.max(1, campaign.squadSpecs.length)) * Math.PI * 2;
      const rad = 26 + (i % 3) * 14;
      return spawnBotFromSpec(spec, level.homeCenter.x + Math.cos(a) * rad, level.homeCenter.y + Math.sin(a) * rad, i);
    });

    const dragons = level.dragons.map(d => ({
      ...d,
      homeX: d.x,
      homeY: d.y,
      mode: 'sleeping', // 'sleeping' | 'stirring' | 'awake' | 'returning'
      facing: -1,
      angle: Math.PI,
      awakeTimer: 0,
      zzzTimer: 0.4 + Math.random() * 0.5,
      flameTimer: 0,
      earTwitchTimer: 0,
      lullabySlowTimer: 0,
      bonkedTimer: 0,
      breathTimer: d.phaseOff || 0,
      breathPhase: 'exhale',
      lastBreathPhase: 'exhale'
    }));

    const whelps = (level.whelps || []).map(w => ({
      ...w,
      x: w.waypoints[0][0],
      y: w.waypoints[0][1],
      wpIdx: 1 % w.waypoints.length,
      angle: 0,
      alertTimer: 0,
      alertCooldown: 0
    }));

    const eggs = level.eggs.map(e => ({
      ...e,
      carried: false,
      hatched: false,
      wobble: 0,
      warnTimer: 0
    }));

    const coinPiles = (level.coinPiles || []).map(cp => ({
      ...cp,
      clinkTimer: 0,
      clinkCooldown: 0
    }));

    const vents = (level.vents || []).map(v => ({
      ...v,
      state: 'quiet',
      phaseProg: 0,
      hitCooldown: 0
    }));

    const startKey = level.introKeys[0];
    state = {
      level,
      innerLeaderPoly,
      innerBotPoly,
      time: 0,
      chapterTime: 0,
      chapterEggsHatched: 0,
      chapterAwakenings: 0,
      chapterRelicFound: null,
      intro: {
        active: playIntro,
        t: 0,
        skipping: false,
        skipStart: null,
        skipT: 0
      },
      cam: {
        x: playIntro ? startKey[1] : 720,
        y: playIntro ? startKey[2] : 410,
        zoom: playIntro ? startKey[3] : 1.0
      },
      leader: { x: level.homeCenter.x + 28, y: level.homeCenter.y, vx: 0, vy: 0 },
      bots,
      eggs,
      dragons,
      whelps,
      coinPiles,
      vents,
      carriedEgg: null,
      noise: 0,
      restlessness: 0,
      firstNoiseTriggered: false,
      noiseFlashTimer: 0,
      stamina: 100,
      staminaExhausted: false,
      lullabyCd: 0,
      shields: 0,
      inShadowCover: false,
      hiddenBoulder: null,
      rippleTimer: 0,
      ripples: [],
      particles: [],
      floatTexts: [],
      flames: [],
      hatching: null,
      shake: 0,
      invuln: 0,
      finaleEscape: false,
      finaleWinSeq: null,
      doorSealed: false,
      babyDragon: null
    };
    state.shields = getMaxShields();

    // Reset HUD chrome
    document.getElementById('hud-noise').classList.remove('first-flash');
    document.getElementById('ear-badge').classList.remove('flash');
    document.getElementById('dragon-crest').classList.remove('twitch');
    document.getElementById('banner').classList.remove('show');
    document.getElementById('goal-line').classList.remove('show');
    bannerTimer = 0;
    goalTimer = 0;
    lastEggIconId = null;

    setIntroChrome(playIntro);
    if (!playIntro && appMode === 'playing') {
      showGoalLine(level.hintLine, 5.2);
    }
    drawHudSquadIcon();
    updateHUD();
    refreshPopovers();
  }

  function evalIntroCamera(level, t) {
    const keysArr = level.introKeys;
    const dur = keysArr[keysArr.length - 1][0];
    if (t >= dur) return { x: 720, y: 410, zoom: 1.0 };
    for (let i = 0; i < keysArr.length - 1; i++) {
      const a = keysArr[i], b = keysArr[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const u = easeInOutCubic((t - a[0]) / Math.max(0.001, b[0] - a[0]));
        return { x: lerp(a[1], b[1], u), y: lerp(a[2], b[2], u), zoom: lerp(a[3], b[3], u) };
      }
    }
    return { x: 720, y: 410, zoom: 1.0 };
  }

  function skipIntroSmoothly() {
    if (!state || !state.intro.active || state.intro.skipping) return;
    state.intro.skipping = true;
    state.intro.skipStart = evalIntroCamera(state.level, state.intro.t);
    state.intro.skipT = 0;
  }

  // =========================================================================
  // 4. UI NOTIFICATIONS, POPOVERS & MODALS
  // =========================================================================
  function setIntroChrome(inIntro) {
    const showBars = inIntro && appMode === 'playing';
    document.getElementById('lb-top').classList.toggle('hidden-top', !showBars);
    document.getElementById('lb-bot').classList.toggle('hidden-bot', !showBars);
    document.getElementById('hud-layer').classList.toggle('visible', appMode === 'playing' && !inIntro);
  }

  function showGoalLine(text, dur = 5.0) {
    const el = document.getElementById('goal-line');
    el.textContent = text;
    el.classList.add('show');
    goalTimer = dur;
  }

  function showBanner(msg, tone = 'normal', dur = 2.8) {
    const el = document.getElementById('banner');
    el.textContent = msg;
    el.classList.remove('danger', 'good');
    if (tone === 'danger') el.classList.add('danger');
    if (tone === 'good') el.classList.add('good');
    el.classList.add('show');
    bannerTimer = dur;
  }

  function addFloatText(x, y, text, color = '#FFF8E8') {
    state.floatTexts.push({ x, y, text, color, life: 0, maxLife: 1.25 });
  }

  function closeAllModals() {
    for (const id of ['title-overlay', 'clear-modal', 'camp-modal', 'fail-modal', 'victory-modal']) {
      document.getElementById(id).classList.remove('open');
    }
  }

  function closePopovers() {
    document.getElementById('roster-panel').classList.remove('open');
    document.getElementById('chapter-panel').classList.remove('open');
    document.getElementById('btn-roster').classList.remove('active');
    document.getElementById('btn-chapters').classList.remove('active');
  }

  function refreshPopovers() {
    if (!state) return;
    // Roster panel
    const counts = { round: 0, square: 0, droplet: 0, hexagon: 0 };
    for (const b of state.bots) counts[b.shape] = (counts[b.shape] || 0) + 1;
    document.getElementById('roster-summary').textContent = `${state.bots.length} 只 · 搬运力 ${getLiftPower()}`;
    const rolesEl = document.getElementById('roster-roles');
    rolesEl.innerHTML = '';
    for (const key of ['round', 'square', 'droplet', 'hexagon']) {
      const r = Lvl.BOT_ROLES[key];
      const div = document.createElement('div');
      div.className = 'role-card';
      div.innerHTML = `<b><span>${r.icon} ${r.name}</span><span>×${counts[key]}</span></b><span>${r.desc}</span>`;
      rolesEl.appendChild(div);
    }

    const relEl = document.getElementById('roster-relics');
    relEl.innerHTML = '';
    const items = [];
    for (const rid of campaign.relics) {
      const r = Lvl.RELICS[rid];
      if (r) items.push({ icon: r.icon, name: r.name, desc: r.desc });
    }
    for (const cid of campaign.campChoices) {
      for (const ch of Object.values(Lvl.CAMP_CHOICES)) {
        const opt = ch.options.find(o => o.id === cid);
        if (opt) items.push({ icon: opt.icon, name: opt.name + ' (营地)', desc: opt.desc });
      }
    }
    if (items.length === 0) {
      relEl.innerHTML = '<div style="color:#6F5E6A;font-size:12px">尚未拾取秘宝蛋——洞窟深处的红金星蛋里藏着永久强化！</div>';
    } else {
      for (const it of items) {
        const d = document.createElement('div');
        d.className = 'relic-item';
        d.innerHTML = `<span class="ri-ico">${it.icon}</span><div><b>${it.name}</b><small>${it.desc}</small></div>`;
        relEl.appendChild(d);
      }
    }

    // Chapter panel
    document.getElementById('chapter-progress').textContent = `${Math.min(5, saveData.unlockedChapter + 1)}/5`;
    const listEl = document.getElementById('chapter-list');
    listEl.innerHTML = '';
    Lvl.CHAPTERS.forEach((ch, idx) => {
      const unlocked = idx <= saveData.unlockedChapter;
      const btn = document.createElement('button');
      btn.className = 'chapter-btn' + (idx === campaign.chapterIdx ? ' current' : '');
      btn.disabled = !unlocked;
      btn.innerHTML = `<div><b>${unlocked ? ch.title : '🔒 ' + ch.title}</b><small>${ch.mechanicBadge}</small></div><span>${idx === campaign.chapterIdx ? '当前' : (unlocked ? '进入' : '未解锁')}</span>`;
      btn.onclick = () => {
        Audio.init(); Audio.playUiClick();
        closePopovers();
        jumpToChapter(idx);
      };
      listEl.appendChild(btn);
    });
  }

  function updateTitleButtons() {
    const btnCont = document.getElementById('btn-continue');
    const btnCh = document.getElementById('btn-title-chapters');
    if (saveData.activeRun && saveData.activeRun.chapterIdx > 0) {
      btnCont.style.display = 'inline-block';
      btnCont.textContent = `继续第 ${saveData.activeRun.chapterIdx + 1} 夜冒险`;
    } else {
      btnCont.style.display = 'none';
    }
    btnCh.style.display = saveData.unlockedChapter > 0 ? 'inline-block' : 'none';
  }

  function startNewCampaign() {
    Audio.init(); Audio.playUiClick();
    closeAllModals();
    closePopovers();
    campaign = {
      chapterIdx: 0,
      squadSpecs: makeInitialSquad(Lvl.CHAPTERS[0].baselineSquad),
      relics: [],
      campChoices: [],
      totalTime: 0,
      eggsHatched: 0,
      awakenings: 0,
      rescues: 0,
      chapterStartSnapshot: null
    };
    appMode = 'playing';
    loadChapter(0, { playIntro: true, saveSnapshot: true });
  }

  function continueSavedCampaign() {
    if (!saveData.activeRun) { startNewCampaign(); return; }
    Audio.init(); Audio.playUiClick();
    closeAllModals();
    closePopovers();
    const r = saveData.activeRun;
    campaign = {
      chapterIdx: r.chapterIdx,
      squadSpecs: r.squadSpecs.map(s => ({ ...s })),
      relics: [...r.relics],
      campChoices: [...r.campChoices],
      totalTime: r.totalTime || 0,
      eggsHatched: r.eggsHatched || 0,
      awakenings: r.awakenings || 0,
      rescues: r.rescues || 0,
      chapterStartSnapshot: null
    };
    appMode = 'playing';
    loadChapter(campaign.chapterIdx, { playIntro: true, saveSnapshot: true });
  }

  function jumpToChapter(idx) {
    closeAllModals();
    const ch = Lvl.CHAPTERS[idx];
    // Give clean baseline squad if jumping to a different chapter
    campaign.chapterIdx = idx;
    campaign.squadSpecs = makeInitialSquad(ch.baselineSquad);
    // Grant fair baseline camp choice if jumping past Ch.2 / Ch.4
    campaign.campChoices = [];
    if (idx >= 2) campaign.campChoices.push('feather_chime');
    if (idx >= 4) campaign.campChoices.push('wind_emblem');
    campaign.relics = [];
    if (idx >= 2) campaign.relics.push('plush_slippers');
    if (idx >= 4) campaign.relics.push('silent_pads');
    appMode = 'playing';
    loadChapter(idx, { playIntro: true, saveSnapshot: true });
  }

  function retryCurrentChapter() {
    Audio.init(); Audio.playUiClick();
    closeAllModals();
    closePopovers();
    if (campaign.chapterStartSnapshot) {
      const snap = campaign.chapterStartSnapshot;
      campaign.squadSpecs = snap.squadSpecs.map(s => ({ ...s }));
      campaign.relics = [...snap.relics];
      campaign.campChoices = [...snap.campChoices];
      campaign.totalTime = snap.totalTime;
      campaign.eggsHatched = snap.eggsHatched;
      campaign.awakenings = snap.awakenings;
      campaign.rescues = snap.rescues;
    }
    appMode = 'playing';
    loadChapter(campaign.chapterIdx, { playIntro: false, saveSnapshot: false });
    showBanner('重新潜入本夜！保留进入本夜时的全部同伴与秘宝', 'normal', 2.4);
  }

  function openChapterClearModal() {
    appMode = 'modal';
    setIntroChrome(false);
    document.getElementById('hud-layer').classList.remove('visible');
    const level = state.level;
    const bossEgg = state.eggs.find(e => e.isBoss);
    document.getElementById('clear-kicker').textContent = `${level.title} · 通关达成！`;
    document.getElementById('clear-title').textContent = `成功搬走「${bossEgg.name}」！`;

    const relicText = state.chapterRelicFound
      ? `✨ 额外收获秘宝【${Lvl.RELICS[state.chapterRelicFound].name}】！`
      : '（本夜洞窟深处还藏着一颗可选秘宝蛋，下次可以挑战顺手带走！）';
    document.getElementById('clear-sub').textContent =
      `全员安全躲回安全屋，新孵化的同伴已加入你的软糖小队！${relicText}`;

    const mm = Math.floor(state.chapterTime / 60);
    const ss = String(Math.floor(state.chapterTime % 60)).padStart(2, '0');
    document.getElementById('clear-stats').innerHTML = `
      <div class="stat-box"><b>${mm}:${ss}</b><span>本夜用时</span></div>
      <div class="stat-box"><b>×${campaign.squadSpecs.length}</b><span>当前小队</span></div>
      <div class="stat-box"><b>${getLiftPower()}</b><span>总搬运力</span></div>
      <div class="stat-box"><b>${state.chapterAwakenings}</b><span>吵醒巨龙</span></div>
    `;
    const btn = document.getElementById('btn-next-chapter');
    btn.textContent = level.campAfter ? '前往营地篝火整备 →' : `潜入第 ${level.index + 2} 夜龙穴 →`;
    document.getElementById('clear-modal').classList.add('open');
  }

  function openCampChoiceModal(campId) {
    const camp = Lvl.CAMP_CHOICES[campId];
    document.getElementById('clear-modal').classList.remove('open');
    document.getElementById('camp-title').textContent = camp.title;
    document.getElementById('camp-sub').textContent = camp.subtitle;
    const optWrap = document.getElementById('camp-options');
    optWrap.innerHTML = '';
    for (const opt of camp.options) {
      const btn = document.createElement('button');
      btn.className = 'camp-option';
      btn.innerHTML = `
        <span class="camp-tag">${opt.tag}</span>
        <div class="camp-head"><span>${opt.icon}</span><span>${opt.name}</span></div>
        <div class="camp-desc">${opt.desc}</div>
        <div class="camp-trade">${opt.tradeoff}</div>
      `;
      btn.onclick = () => {
        Audio.init(); Audio.playRelicFanfare();
        if (!campaign.campChoices.includes(opt.id)) campaign.campChoices.push(opt.id);
        document.getElementById('camp-modal').classList.remove('open');
        appMode = 'playing';
        loadChapter(campaign.chapterIdx + 1, { playIntro: true, saveSnapshot: true });
      };
      optWrap.appendChild(btn);
    }
    document.getElementById('camp-modal').classList.add('open');
  }

  function openFailModal() {
    appMode = 'modal';
    document.getElementById('hud-layer').classList.remove('visible');
    document.getElementById('fail-modal').classList.add('open');
  }

  function openVictoryModal() {
    appMode = 'victory';
    document.getElementById('hud-layer').classList.remove('visible');
    saveData.completedOnce = true;
    saveData.unlockedChapter = Lvl.CHAPTERS.length - 1;
    saveData.activeRun = null;

    // Compute Stealth Rank!
    const wakes = campaign.awakenings;
    const relicsN = campaign.relics.length;
    let rank = 'B · 惊险大冒险家';
    let flavor = '一路火花带闪电，连滚带爬把古龙王的皇冠蛋搬回家！';
    if (wakes <= 2 && relicsN >= 3) {
      rank = 'S+ · 传说幽灵盗蛋王';
      flavor = '悄无声息横扫五座龙穴与秘宝，巨龙们醒来只剩空巢！';
    } else if (wakes <= 4) {
      rank = 'S · 绘本潜行大师';
      flavor = '步步为营、收放自如，真正的软糖潜行专家！';
    } else if (wakes <= 8) {
      rank = 'A · 机智搬运队长';
      flavor = '几番惊险擦肩而过，全靠默契配合与救援拿下王冠！';
    }
    saveData.bestRank = rank;
    writeSave();

    const mm = Math.floor(campaign.totalTime / 60);
    const ss = String(Math.floor(campaign.totalTime % 60)).padStart(2, '0');
    document.getElementById('victory-rank').textContent = rank;
    document.getElementById('victory-flavor').textContent = flavor;
    document.getElementById('victory-stats').innerHTML = `
      <div class="stat-box"><b>${mm}:${ss}</b><span>五夜总用时</span></div>
      <div class="stat-box"><b>×${campaign.squadSpecs.length} + 🐉</b><span>最终大家庭</span></div>
      <div class="stat-box"><b>${relicsN} / 5</b><span>收集秘宝</span></div>
      <div class="stat-box"><b>${wakes} 次</b><span>惊动巨龙</span></div>
    `;
    document.getElementById('victory-modal').classList.add('open');
    Audio.playVictoryTheme();
  }

  // =========================================================================
  // 5. ACTIONS (Lullaby, Drop Egg, Rescue)
  // =========================================================================
  function triggerLullaby() {
    if (!state || appMode !== 'playing' || state.intro.active) return;
    if (state.lullabyCd > 0) return;
    if (getConsciousBots().length === 0) return;

    const power = getLullabyPower();
    state.lullabyCd = getLullabyCooldownMax();
    Audio.playLullaby();

    // Expanding cyan lullaby ring!
    state.ripples.push({
      x: state.leader.x, y: state.leader.y,
      r: 24, maxR: 360, alpha: 0.9, lullaby: true
    });

    const anyAwake = state.dragons.some(d => d.mode === 'awake');
    if (anyAwake) {
      const slowDur = hasCamp('wind_emblem') ? 3.8 : (hasCamp('feather_chime') ? 2.4 : 1.7);
      for (const d of state.dragons) {
        if (d.mode === 'awake') d.lullabySlowTimer = Math.max(d.lullabySlowTimer, slowDur);
      }
      addFloatText(state.leader.x, state.leader.y - 36, `🔔 巨龙减速 ${slowDur.toFixed(1)}s！`, '#85F5FF');
      showBanner(`🔔 摇篮铃响起！追击中的巨龙昏昏欲睡（减速 ${slowDur.toFixed(1)} 秒）！`, 'good', 2.2);
    } else {
      state.noise = Math.max(0, state.noise - power);
      addFloatText(state.leader.x, state.leader.y - 36, `🔔 降噪 -${Math.round(power)}%`, '#85F5FF');
      showBanner(`🔔 摇篮曲安抚了龙穴！噪音降低 ${Math.round(power)}%`, 'good', 2.0);
    }
    updateHUD();
  }

  function triggerDropEgg() {
    if (!state || appMode !== 'playing' || !state.carriedEgg) return;
    state.carriedEgg.carried = false;
    state.carriedEgg = null;
    Audio.playDrop();
    showBanner('放下龙蛋！先躲进岩石阴影或撤回安全屋！', 'normal', 2.0);
    updateHUD();
  }

  // =========================================================================
  // 6. PARTICLES
  // =========================================================================
  function spawnZzz(x, y) {
    state.particles.push({
      type: 'zzz', x, y,
      vx: -14 - Math.random() * 12, vy: -22 - Math.random() * 12,
      rot: (Math.random() - 0.5) * 0.35, size: 19 + Math.random() * 11,
      life: 0, maxLife: 2.2
    });
  }

  function spawnFlamePuff(x, y, dirAngle, speedMult = 1.0) {
    const spread = (Math.random() - 0.5) * 0.44;
    const spd = (175 + Math.random() * 95) * speedMult;
    const a = dirAngle + spread;
    state.flames.push({
      x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      rot: a, size: 14 + Math.random() * 11,
      color: Math.random() < 0.38 ? '#F25C66' : (Math.random() < 0.65 ? '#F79454' : '#F9D95C'),
      life: 0, maxLife: 0.65 + Math.random() * 0.25
    });
  }

  function spawnStarConfetti(x, y, count = 26, cols = null) {
    const pal = cols || ['#F9D95C', '#7CE8D8', '#F56A79', '#5AD69D', '#FFF8E8'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 185;
      state.particles.push({
        type: 'star', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 6,
        size: 7 + Math.random() * 7, color: pal[i % pal.length],
        life: 0, maxLife: 1.0 + Math.random() * 0.75
      });
    }
  }

  function spawnDust(x, y, color = '#E5DAC8') {
    state.particles.push({
      type: 'dust', x, y, vx: (Math.random() - 0.5) * 32, vy: (Math.random() - 0.5) * 32,
      size: 5 + Math.random() * 5, color, life: 0, maxLife: 0.44
    });
  }

  // =========================================================================
  // 7. HUD EMBLEMS & UPDATE
  // =========================================================================
  let lastEggIconId = null;

  function drawHudSquadIcon() {
    const sc = document.getElementById('squad-icon');
    const sg = sc.getContext('2d');
    sg.clearRect(0, 0, 48, 48);
    sg.save(); sg.translate(24, 24); sg.scale(0.82, 0.82);
    Ink.drawRobot(sg, { shape: 'round', colorHex: '#F56A79', lookX: 0.45, lookY: -0.1, blinking: 0, seed: 11, phase: 0, dizzy: false }, 0, 0);
    sg.restore();
  }

  function drawHudEggIcon(eggObj) {
    const ec = document.getElementById('egg-icon');
    const eg = ec.getContext('2d');
    eg.clearRect(0, 0, 48, 48);
    const eRef = eggObj || { fillCol: '#EAEFF4', bandCol: '#F2C15A', gemCol: '#7CE8D8', seed: 22 };
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, ny = Math.sin(a);
      pts.push([24 + Math.cos(a) * 13 * (1 + 0.12 * ny), 24 + ny * 17]);
    }
    Ink.paintInkShape(eg, pts, eRef.fillCol, { lineW: 2.5, wobble: 0.7, offX: 1.1, offY: 1.1, shadow: false, seed: eRef.seed });
    Ink.paintInkShape(eg, [[11, 22], [37, 22], [37, 27], [11, 27]], eRef.bandCol, { lineW: 1.9, wobble: 0.4, offX: 0.5, offY: 0.5, shadow: false, seed: eRef.seed + 2 });
    Ink.paintInkShape(eg, Ink.ovalPts(24, 24.5, 4.0, 4.0, 8), eRef.gemCol, { lineW: 1.7, wobble: 0.3, shadow: false, seed: eRef.seed + 4 });
  }

  function updateHUD() {
    if (!state) return;
    const level = state.level;
    document.getElementById('chapter-chip').textContent = `${level.title} (${level.index + 1}/5)`;

    const n = Math.max(0, Math.min(100, state.noise));
    document.getElementById('noise-needle').style.left = `${n}%`;
    document.getElementById('noise-dim').style.width = `${100 - n}%`;

    const anyAwake = state.dragons.some(d => d.mode === 'awake');
    const tag = document.getElementById('noise-tag');
    const ear = document.getElementById('ear-badge');
    const crest = document.getElementById('dragon-crest');
    const eyes = document.getElementById('crest-eyes');

    if (anyAwake) {
      tag.textContent = state.finaleEscape ? '暴怒追击!' : '苏醒!';
      tag.className = 'noise-state-tag danger';
      ear.classList.add('alert'); crest.classList.add('awake');
      eyes.setAttribute('stroke', '#FFD447');
    } else if (n >= 62) {
      tag.textContent = '快醒了!';
      tag.className = 'noise-state-tag caution';
      ear.classList.remove('alert'); crest.classList.remove('awake');
      eyes.setAttribute('stroke', '#FFD447');
    } else {
      tag.textContent = state.inShadowCover ? '岩石隐蔽' : '安静';
      tag.className = 'noise-state-tag';
      ear.classList.remove('alert'); crest.classList.remove('awake');
      eyes.setAttribute('stroke', '#FFF4D6');
    }

    // Breath state indicator (Ch.3-5)
    const bTag = document.getElementById('breath-tag');
    const breathingDragons = state.dragons.filter(d => d.hasBreathCycle && d.mode !== 'awake');
    if (breathingDragons.length === 1) {
      const ph = breathingDragons[0].breathPhase;
      bTag.className = 'breath-tag show ' + (ph === 'exhale' ? 'exhale' : 'listen');
      bTag.textContent = ph === 'exhale' ? '💨 鼾声掩护' : '👂 静听期!';
    } else if (breathingDragons.length > 1) {
      const nPh = breathingDragons[0].breathPhase === 'exhale' ? '北鼾' : '北听';
      const sPh = breathingDragons[1].breathPhase === 'exhale' ? '南鼾' : '南听';
      bTag.className = 'breath-tag show exhale';
      bTag.textContent = `${nPh}·${sPh}`;
    } else {
      bTag.className = 'breath-tag';
    }

    // Squad pill
    const conscious = getConsciousBots().length;
    const dizzy = getDizzyBots().length;
    const lift = getLiftPower();
    document.getElementById('squad-count').textContent = `×${conscious}`;
    document.getElementById('lift-badge').textContent = `搬运力 ${lift}`;

    const shEl = document.getElementById('shield-badge');
    const maxSh = getMaxShields();
    shEl.classList.toggle('show', maxSh > 0);
    shEl.textContent = `🛡️ ×${state.shields}`;

    const dzEl = document.getElementById('dizzy-badge');
    dzEl.classList.toggle('show', dizzy > 0);
    dzEl.textContent = `💫 ${dizzy}待救`;

    // Stamina & Lullaby button
    const sFill = document.getElementById('stamina-fill');
    sFill.style.width = `${Math.max(0, Math.min(100, state.stamina))}%`;
    sFill.style.background = state.staminaExhausted ? '#F25C66' : '#5AD69D';

    const lulBtn = document.getElementById('btn-lullaby');
    const lulTxt = document.getElementById('lullaby-txt');
    if (state.lullabyCd > 0) {
      lulBtn.disabled = true;
      lulTxt.textContent = `${state.lullabyCd.toFixed(1)}s`;
    } else {
      lulBtn.disabled = false;
      lulTxt.textContent = '摇篮铃';
    }

    // Egg / Boss target pill
    const egg = state.carriedEgg;
    const bossEgg = state.eggs.find(e => e.isBoss);
    const showEgg = egg || bossEgg;
    if (showEgg && showEgg.id !== lastEggIconId) {
      lastEggIconId = showEgg.id;
      drawHudEggIcon(showEgg);
    }

    const wLabel = document.getElementById('weight-label');
    const wText = document.getElementById('weight-text');
    const pipWrap = document.getElementById('weight-pips');

    if (egg) {
      wLabel.textContent = `正在搬运 · ${egg.name}`;
      wText.textContent = `重${egg.weight} / 力${lift}`;
      pipWrap.innerHTML = '';
      const totalPips = Math.min(14, Math.max(egg.weight, lift));
      for (let i = 0; i < totalPips; i++) {
        const el = document.createElement('span');
        el.className = 'pip ' + (i < egg.weight ? 'gold' : 'mint');
        pipWrap.appendChild(el);
      }
    } else if (bossEgg && !bossEgg.hatched) {
      const ready = lift >= bossEgg.weight;
      wLabel.textContent = ready ? `可搬运！去偷【${bossEgg.name}】` : `关底目标 · ${bossEgg.name}`;
      wText.textContent = `${lift} / ${bossEgg.weight}`;
      pipWrap.innerHTML = '';
      const capped = Math.min(12, bossEgg.weight);
      const filled = Math.round((Math.min(lift, bossEgg.weight) / bossEgg.weight) * capped);
      for (let i = 0; i < capped; i++) {
        const el = document.createElement('span');
        el.className = 'pip ' + (i < filled ? (ready ? 'mint' : 'gold') : '');
        pipWrap.appendChild(el);
      }
    } else {
      wLabel.textContent = '本夜大获全胜！';
      wText.textContent = '通关';
      pipWrap.innerHTML = '';
    }
  }

  // =========================================================================
  // 8. CORE SIMULATION LOOP (60 FPS)
  // =========================================================================
  function update(dt) {
    if (!state) return;
    state.time += dt;

    // Gentle idle animation while on Title Screen
    if (appMode !== 'playing') {
      updateAmbientOnly(dt);
      Audio.updateChasePulse(dt, false);
      return;
    }

    // Track real run time while playing
    if (!state.intro.active && !state.finaleWinSeq) {
      state.chapterTime += dt;
      campaign.totalTime += dt;
    }

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) document.getElementById('banner').classList.remove('show');
    }
    if (goalTimer > 0) {
      goalTimer -= dt;
      if (goalTimer <= 0) document.getElementById('goal-line').classList.remove('show');
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    if (state.lullabyCd > 0) state.lullabyCd = Math.max(0, state.lullabyCd - dt);

    if (state.noiseFlashTimer > 0) {
      state.noiseFlashTimer -= dt;
      if (state.noiseFlashTimer <= 0) {
        document.getElementById('hud-noise').classList.remove('first-flash');
        document.getElementById('ear-badge').classList.remove('flash');
        document.getElementById('dragon-crest').classList.remove('twitch');
      }
    }

    // Opening camera pan
    if (state.intro.active) {
      const dur = state.level.introKeys[state.level.introKeys.length - 1][0];
      if (state.intro.skipping) {
        state.intro.skipT += dt;
        const u = easeInOutCubic(state.intro.skipT / 0.42);
        state.cam.x = lerp(state.intro.skipStart.x, 720, u);
        state.cam.y = lerp(state.intro.skipStart.y, 410, u);
        state.cam.zoom = lerp(state.intro.skipStart.zoom, 1.0, u);
        if (state.intro.skipT >= 0.42) {
          state.intro.active = false;
          state.cam = { x: 720, y: 410, zoom: 1.0 };
          setIntroChrome(false);
          showGoalLine(state.level.hintLine, 5.2);
        }
      } else {
        state.intro.t += dt;
        state.cam = evalIntroCamera(state.level, state.intro.t);
        if (state.intro.t >= dur - 0.5) setIntroChrome(false);
        if (state.intro.t >= dur) {
          state.intro.active = false;
          state.cam = { x: 720, y: 410, zoom: 1.0 };
          showGoalLine(state.level.hintLine, 5.2);
        }
      }
    }

    // Finale Victory Celebration Sequence!
    if (state.finaleWinSeq) {
      updateFinaleSequence(dt);
      Audio.updateChasePulse(dt, false);
      return;
    }

    // -----------------------------------------------------------------------
    // MOVEMENT, STANCE & STAMINA
    // -----------------------------------------------------------------------
    let ix = 0, iy = 0;
    if (!state.intro.active) {
      if (keys['w'] || keys['arrowup']) iy -= 1;
      if (keys['s'] || keys['arrowdown']) iy += 1;
      if (keys['a'] || keys['arrowleft']) ix -= 1;
      if (keys['d'] || keys['arrowright']) ix += 1;
      if (ix === 0 && iy === 0 && mouse.down) {
        mouse.worldX = (mouse.x - lastView.ox) / lastView.scale;
        mouse.worldY = (mouse.y - lastView.oy) / lastView.scale;
        const dx = mouse.worldX - state.leader.x, dy = mouse.worldY - state.leader.y;
        if (Math.hypot(dx, dy) > 14) { ix = dx; iy = dy; }
      }
    }
    const ilen = Math.hypot(ix, iy);
    if (ilen > 0) { ix /= ilen; iy /= ilen; }

    const sneaking = !!keys.shift;
    const wantsDash = !!keys.space && !sneaking && ilen > 0;
    const dashing = wantsDash && !state.staminaExhausted && state.stamina > 2;

    const drainRate = hasCamp('gear_cart') ? 26 : 36;
    const regenRate = hasRelic('royal_flask') ? 46 : 24;
    if (dashing) {
      if (state.stamina > 95 && Math.random() < 0.35) Audio.playDash();
      state.stamina = Math.max(0, state.stamina - drainRate * dt);
      if (state.stamina <= 0.5) state.staminaExhausted = true;
    } else {
      state.stamina = Math.min(100, state.stamina + regenRate * dt);
      if (state.staminaExhausted && state.stamina >= 28) state.staminaExhausted = false;
    }

    let baseSpeed = sneaking
      ? (hasRelic('plush_slippers') ? 112 : 82)
      : (dashing ? 258 : 166);

    // Round bots & Wind Emblem speed boost
    const speedBonus = 1 + Math.min(0.15, getRoundCount() * 0.025) + (hasCamp('wind_emblem') ? 0.18 : 0);
    baseSpeed *= speedBonus;

    const lift = getLiftPower();
    if (state.carriedEgg) {
      const ratio = state.carriedEgg.weight / Math.max(1, lift);
      const penScale = hasRelic('magnet_cradle') ? 0.20 : 0.38;
      const minFac = state.finaleEscape ? 0.72 : 0.54;
      baseSpeed *= Math.max(minFac, 1.0 - ratio * penScale);
    }

    state.leader.vx += (ix * baseSpeed - state.leader.vx) * Math.min(1, dt * 11);
    state.leader.vy += (iy * baseSpeed - state.leader.vy) * Math.min(1, dt * 11);
    state.leader.x += state.leader.vx * dt;
    state.leader.y += state.leader.vy * dt;
    keepInsideCavern(state.leader, state.innerLeaderPoly);
    pushOutOfBoulders(state.leader, state.level.boulders, 20);

    const speed = Math.hypot(state.leader.vx, state.leader.vy);
    const inHomeNest = pointInPoly(state.leader.x, state.leader.y, state.level.homeOuter);

    // Refill Flame Shields when visiting Home Nest!
    if (inHomeNest) {
      const maxSh = getMaxShields();
      if (state.shields < maxSh) state.shields = maxSh;
    }

    // Check Terrain & Boulder Shadow Cover
    let terrain = 'stone';
    for (const m of state.level.moss || []) {
      if (pointInEllipse(state.leader.x, state.leader.y, m)) { terrain = 'moss'; break; }
    }
    if (terrain === 'stone') {
      for (const cr of state.level.crystals || []) {
        if (pointInEllipse(state.leader.x, state.leader.y, cr)) { terrain = 'crystal'; break; }
      }
    }

    const shadowBoost = hasRelic('shadow_cloak') ? 1.45 : 1.0;
    state.inShadowCover = false;
    state.hiddenBoulder = null;
    if (!inHomeNest) {
      for (const b of state.level.boulders) {
        if (Math.hypot(state.leader.x - b.x, state.leader.y - b.y) <= b.coverR * shadowBoost) {
          state.inShadowCover = true;
          state.hiddenBoulder = b;
          break;
        }
      }
    }

    // -----------------------------------------------------------------------
    // UNSTABLE COIN PILES & EMBER VENTS
    // -----------------------------------------------------------------------
    for (const cp of state.coinPiles) {
      if (cp.clinkTimer > 0) cp.clinkTimer -= dt;
      if (cp.clinkCooldown > 0) cp.clinkCooldown -= dt;
      if (!inHomeNest && !sneaking && speed > 36 && cp.clinkCooldown <= 0) {
        if (Math.hypot(state.leader.x - cp.x, state.leader.y - cp.y) < cp.r + 16) {
          cp.clinkTimer = 0.7;
          cp.clinkCooldown = 1.5;
          const addN = hasRelic('silent_pads') ? 8 : 18;
          state.noise = Math.min(100, state.noise + addN);
          Audio.playCoinClink();
          spawnStarConfetti(cp.x, cp.y, 10, ['#F9DC6D', '#FFF5C2']);
          addFloatText(cp.x, cp.y - 26, '叮当！踩响金币！', '#FFE278');
          state.ripples.push({ x: cp.x, y: cp.y, r: 20, maxR: 220, alpha: 0.78, danger: true });
        }
      }
    }

    for (const v of state.vents) {
      if (v.hitCooldown > 0) v.hitCooldown -= dt;
      const tMod = (state.time + v.offset) % v.period;
      if (tMod < v.period - 3.0) {
        v.state = 'quiet';
        v.phaseProg = 0;
      } else if (tMod < v.period - 1.5) {
        v.state = 'warn';
        v.phaseProg = (tMod - (v.period - 3.0)) / 1.5;
      } else {
        v.state = 'erupt';
        v.phaseProg = (tMod - (v.period - 1.5)) / 1.5;
        if (v.hitCooldown <= 0 && !inHomeNest && Math.hypot(state.leader.x - v.x, state.leader.y - v.y) < v.r + 14) {
          v.hitCooldown = 1.5;
          const dx = state.leader.x - v.x, dy = state.leader.y - v.y;
          const d = Math.hypot(dx, dy) || 1;
          state.leader.vx += (dx / d) * 260;
          state.leader.vy += (dy / d) * 260;
          state.noise = Math.min(100, state.noise + 18);
          state.shake = Math.max(state.shake, 7);
          Audio.playBonk();
          addFloatText(v.x, v.y - 34, '烫烫烫！热气冲击！', '#FF9244');
        }
      }
    }

    // -----------------------------------------------------------------------
    // RESCUE DIZZY ROBOTS
    // -----------------------------------------------------------------------
    for (const b of state.bots) {
      if (!b.dizzy) continue;
      if (Math.hypot(state.leader.x - b.x, state.leader.y - b.y) < 62) {
        const speedMult = hasCamp('aegis_core') ? 10 : (getConsciousBots().some(o => o.shape === 'hexagon') ? 1.8 : 1.15);
        b.rescueProg += dt * speedMult;
        if (b.rescueProg >= 1.0) {
          b.dizzy = false;
          b.rescueProg = 0;
          b.popScale = 0.55;
          campaign.rescues++;
          Audio.playRescue();
          spawnStarConfetti(b.x, b.y, 16, ['#5AD69D', '#FFF8E8', '#F9D95C']);
          addFloatText(b.x, b.y - 28, `救起 ${b.name}！`, '#70E6AF');
          showBanner(`✨ 救起了「${b.name}」！小队搬运力恢复至 ${getLiftPower()}！`, 'good', 2.4);
          updateHUD();
        }
      } else {
        b.rescueProg = Math.max(0, b.rescueProg - dt * 0.5);
      }
    }

    // -----------------------------------------------------------------------
    // EGG PICKUP, CARRY & HOME NEST DELIVERY
    // -----------------------------------------------------------------------
    const pickupPad = hasRelic('magnet_cradle') ? 48 : 34;
    if (!state.carriedEgg && !state.hatching) {
      for (const egg of state.eggs) {
        if (egg.hatched) continue;
        if (egg.warnTimer > 0) egg.warnTimer -= dt;
        if (Math.hypot(state.leader.x - egg.x, state.leader.y - egg.y) < egg.radius + pickupPad) {
          if (lift >= egg.weight) {
            egg.carried = true;
            state.carriedEgg = egg;
            Audio.playPickup(egg.isBoss || egg.weight >= 8);
            document.getElementById('goal-line').classList.remove('show');
            goalTimer = 0;

            if (egg.isCrown) {
              // GRAND FINALE PHASE 2 TRIGGER!
              state.finaleEscape = true;
              state.noise = 100;
              state.shake = 16;
              Audio.playRoar(true);
              for (const d of state.dragons) {
                d.mode = 'awake';
                d.awakeTimer = 999;
              }
              showBanner('👑 抬起【皇冠始祖龙蛋】！古龙王暴怒苏醒——全速冲回安全屋！', 'danger', 4.5);
            } else {
              const tip = egg.kind === 'relic'
                ? `抬起【${egg.name}】！快潜行运回安全屋解锁秘宝！`
                : `抬起【${egg.name}】！按住 Shift 轻手轻脚运回安全屋！`;
              showBanner(tip, 'normal', 2.8);
            }
            updateHUD();
            break;
          } else if (egg.warnTimer <= 0) {
            egg.warnTimer = 1.6;
            egg.wobble = 1.0;
            Audio.playTooHeavy();
            showBanner(`搬不动！需要 ${egg.weight} 搬运力（当前 ${lift}，先去偷小蛋孵伙伴！）`, 'normal', 2.6);
          }
        }
      }
    } else if (state.carriedEgg) {
      const egg = state.carriedEgg;
      egg.x += (state.leader.x - egg.x) * Math.min(1, dt * 13);
      egg.y += (state.leader.y - egg.y) * Math.min(1, dt * 13);
      egg.wobble = Math.sin(state.time * (sneaking ? 7 : 13)) * Math.min(1, speed / 90);

      if (Math.hypot(egg.x - state.level.homeCenter.x, egg.y - state.level.homeCenter.y) < 104) {
        egg.carried = false;
        egg.hatched = true;
        state.carriedEgg = null;
        state.noise = Math.max(0, state.noise - 50);

        if (egg.isCrown) {
          // FINALE VICTORY SEQUENCE!!
          state.doorSealed = true;
          state.finaleEscape = false;
          state.shake = 14;
          Audio.playDoorSlam();
          state.finaleWinSeq = { t: 0, bonkedDragon: false, cracked: false, modalShown: false, egg };
          showBanner('🛡️ 安全屋黄金大门落锁！古龙王被挡在门外啦！', 'good', 3.4);
        } else {
          state.hatching = {
            egg, x: state.level.homeCenter.x, y: state.level.homeCenter.y - 8,
            t: 0, cracked: false, spawned: false
          };
          for (const d of state.dragons) {
            if (d.mode === 'awake') d.mode = 'returning';
          }
          Audio.playPickup(true);
        }
        updateHUD();
      }
    }

    // -----------------------------------------------------------------------
    // HATCHING CEREMONY
    // -----------------------------------------------------------------------
    if (state.hatching) {
      const h = state.hatching;
      h.t += dt;
      if (h.t >= 0.78 && !h.cracked) {
        h.cracked = true;
        state.shake = 7;
        if (h.egg.kind === 'relic') Audio.playRelicFanfare();
        else Audio.playHatchFanfare(!!h.egg.isBoss);
        spawnStarConfetti(h.x, h.y, h.egg.isBoss ? 52 : 30);
      }
      if (h.t >= 0.88 && !h.spawned) {
        h.spawned = true;
        state.chapterEggsHatched++;
        campaign.eggsHatched++;

        if (h.egg.kind === 'relic' && h.egg.relicId) {
          if (!campaign.relics.includes(h.egg.relicId)) {
            campaign.relics.push(h.egg.relicId);
          }
          state.chapterRelicFound = h.egg.relicId;
          const rel = Lvl.RELICS[h.egg.relicId];
          showBanner(`🌟 获得秘宝【${rel.icon} ${rel.name}】：${rel.desc}`, 'good', 4.0);
        } else {
          const shapes = h.egg.rewardShapes || ['round'];
          const names = [];
          shapes.forEach((sh, rIdx) => {
            const totalIdx = campaign.squadSpecs.length;
            const spec = {
              shape: sh,
              colorHex: Lvl.PALETTE[totalIdx % Lvl.PALETTE.length],
              name: Lvl.BOT_NAMES[totalIdx % Lvl.BOT_NAMES.length],
              seed: 100 + totalIdx * 37
            };
            campaign.squadSpecs.push(spec);
            const nb = spawnBotFromSpec(spec, h.x + (rIdx - (shapes.length - 1) * 0.5) * 28, h.y + 8, totalIdx);
            nb.popScale = 0.15;
            state.bots.push(nb);
            names.push(`${Lvl.BOT_ROLES[sh].name}「${spec.name}」`);
          });
          state.shields = getMaxShields();
          const roleSummary = names.join(' & ');
          showBanner(
            h.egg.isBoss
              ? `🎉 关底龙蛋孵化！迎来 ${roleSummary}，本夜大获全胜！`
              : `✨ 新伙伴破壳：${roleSummary}！（总搬运力 ${getLiftPower()}）`,
            'good',
            h.egg.isBoss ? 3.5 : 3.2
          );
        }
        refreshPopovers();
        updateHUD();
      }
      if (h.t >= 2.15) {
        const wasBoss = !!h.egg.isBoss;
        state.hatching = null;
        if (wasBoss) {
          // Recover any dizzy bots at chapter end & advance!
          for (const b of state.bots) b.dizzy = false;
          persistActiveRun();
          openChapterClearModal();
          return;
        }
      }
    }

    // -----------------------------------------------------------------------
    // DUCKLING SQUAD PHYSICS
    // -----------------------------------------------------------------------
    const consciousList = getConsciousBots();
    const botCount = consciousList.length;
    for (let i = 0; i < state.bots.length; i++) {
      const b = state.bots[i];
      if (b.popScale < 1) b.popScale = Math.min(1, b.popScale + dt * 3.8);
      if (b.dizzy) {
        b.vx *= Math.pow(0.05, dt);
        b.vy *= Math.pow(0.05, dt);
        b.hopZ = 0;
        continue;
      }

      b.blinkTimer -= dt;
      if (b.blinkTimer <= 0) { b.blinking = 0.12; b.blinkTimer = 2.0 + Math.random() * 3.8; }
      if (b.blinking > 0) b.blinking -= dt;

      const cIdx = consciousList.indexOf(b);
      let tx, ty;
      if (state.hatching) {
        const ang = Math.PI * 0.16 + (cIdx / Math.max(1, botCount - 1)) * Math.PI * 0.68;
        tx = state.hatching.x + Math.cos(ang) * 82;
        ty = state.hatching.y + Math.sin(ang) * 64 + 16;
      } else if (state.carriedEgg) {
        const ang = (cIdx / Math.max(1, botCount)) * Math.PI * 2 + state.time * (sneaking ? 0.38 : 0.72);
        const orbitR = state.carriedEgg.radius + 26 + (botCount > 10 ? 5 : 0);
        tx = state.carriedEgg.x + Math.cos(ang) * orbitR;
        ty = state.carriedEgg.y + Math.sin(ang) * orbitR * 0.88;
      } else if (cIdx === 0) {
        tx = state.leader.x;
        ty = state.leader.y;
      } else {
        const prev = consciousList[Math.max(0, cIdx - 1)];
        const ring = Math.floor((cIdx + 1) / 2);
        const side = cIdx % 2 === 0 ? 1 : -1;
        const heading = speed > 10 ? Math.atan2(state.leader.vy, state.leader.vx) : 0;
        const backX = -Math.cos(heading), backY = -Math.sin(heading);
        const spacing = botCount > 10 ? 25 : 30;
        tx = (state.leader.x + backX * (ring * spacing) - backY * (side * (18 + ring * 6))) * 0.65 + prev.x * 0.35;
        ty = (state.leader.y + backY * (ring * spacing) + backX * (side * (18 + ring * 6))) * 0.65 + prev.y * 0.35;
      }

      let sx = 0, sy = 0;
      for (let j = 0; j < consciousList.length; j++) {
        const o = consciousList[j];
        if (o === b) continue;
        const dx = b.x - o.x, dy = b.y - o.y, dist = Math.hypot(dx, dy);
        if (dist > 0.01 && dist < 33) {
          const push = (33 - dist) / 33;
          sx += (dx / dist) * push * 250;
          sy += (dy / dist) * push * 250;
        }
      }
      const spring = state.carriedEgg ? 11.5 : 8.2;
      b.vx += ((tx - b.x) * spring + sx - b.vx * 5.4) * dt;
      b.vy += ((ty - b.y) * spring + sy - b.vy * 5.4) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      keepInsideCavern(b, state.innerBotPoly);
      pushOutOfBoulders(b, state.level.boulders, 16);

      const bSpd = Math.hypot(b.vx, b.vy);
      b.hopZ = (state.hatching && state.hatching.cracked)
        ? Math.abs(Math.sin(state.time * 11 + b.phase)) * 10
        : Math.abs(Math.sin(state.time * (sneaking ? 6 : 12) + b.phase)) * Math.min(5.5, bSpd * 0.032);

      // Eyes look toward nearest dragon or egg
      const nearestDrag = findNearestDragon(b.x, b.y);
      let lx = b.vx, ly = b.vy;
      if (state.hatching) { lx = state.hatching.x - b.x; ly = state.hatching.y - b.y; }
      else if (state.intro.active) { lx = 1; ly = 0.08 * Math.sin(state.time * 2 + b.phase); }
      else if (nearestDrag && (nearestDrag.mode === 'awake' || (!inHomeNest && Math.hypot(nearestDrag.x - b.x, nearestDrag.y - b.y) < 560))) {
        lx = nearestDrag.x - b.x; ly = nearestDrag.y - b.y;
      } else if (bSpd < 12) { lx = 1; ly = 0; }
      const ll = Math.hypot(lx, ly) || 1;
      b.lookX += (lx / ll - b.lookX) * Math.min(1, dt * 14);
      b.lookY += (ly / ll - b.lookY) * Math.min(1, dt * 14);
      if (dashing && bSpd > 140 && Math.random() < dt * 4.5) spawnDust(b.x, b.y + 12);
    }

    // -----------------------------------------------------------------------
    // WHELP SENTRIES (Patrol + Vision Cone Detection)
    // -----------------------------------------------------------------------
    for (const w of state.whelps) {
      if (w.alertTimer > 0) w.alertTimer -= dt;
      if (w.alertCooldown > 0) w.alertCooldown -= dt;

      const target = w.waypoints[w.wpIdx];
      const dx = target[0] - w.x, dy = target[1] - w.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) {
        w.wpIdx = (w.wpIdx + 1) % w.waypoints.length;
      } else {
        const spd = w.alertTimer > 0 ? w.speed * 0.4 : w.speed;
        w.x += (dx / d) * spd * dt;
        w.y += (dy / d) * spd * dt;
        const desiredAng = Math.atan2(dy, dx);
        w.angle += angleDiff(desiredAng, w.angle) * Math.min(1, dt * 5.2);
      }

      // Check player visibility (blocked by Home Nest, Shadow Cover, or Boulders!)
      if (!state.intro.active && !inHomeNest && !state.inShadowCover && w.alertCooldown <= 0) {
        const pdx = state.leader.x - w.x, pdy = state.leader.y - w.y;
        const pd = Math.hypot(pdx, pdy);
        if (pd < w.visionRange) {
          const pAng = Math.atan2(pdy, pdx);
          if (Math.abs(angleDiff(pAng, w.angle)) < w.visionHalfAngle) {
            let blocked = false;
            for (const b of state.level.boulders) {
              if (segCircleHit(w.x, w.y, state.leader.x, state.leader.y, b.x, b.y, b.r + 4)) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              w.alertTimer = 2.4;
              w.alertCooldown = 3.4;
              state.noise = Math.min(100, state.noise + 32);
              Audio.playWhelpChirp();
              addFloatText(w.x, w.y - 34, '啾呜！发现小偷！', '#F56A79');
              state.ripples.push({ x: w.x, y: w.y, r: 16, maxR: 250, alpha: 0.85, danger: true });
              const nd = findNearestDragon(w.x, w.y);
              if (nd) nd.earTwitchTimer = 1.2;
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // NOISE CALCULATION & FIRST-NOISE EAR-TWITCH CUE
    // -----------------------------------------------------------------------
    const anyDragonAwake = state.dragons.some(d => d.mode === 'awake');
    if (!state.intro.active && !inHomeNest && speed > 14 && !anyDragonAwake) {
      // Combine hearing sensitivity across all sleeping dragons!
      let hearingSum = 0;
      for (const dr of state.dragons) {
        const distD = Math.hypot(state.leader.x - dr.x, state.leader.y - dr.y);
        let prox = Math.max(0.22, Math.min(1.55, (740 - distD) / 470));
        if (dr.hasBreathCycle) {
          prox *= dr.breathPhase === 'exhale' ? 0.35 : 1.75;
        }
        hearingSum += prox;
      }
      if (state.dragons.length > 1) hearingSum *= 0.68;

      const roundQuiet = Math.max(0.64, 1 - getRoundCount() * 0.06);
      const squadFactor = (0.76 + Math.min(10, botCount) * 0.032) * roundQuiet;
      let moveFactor = sneaking ? 0.14 : (dashing ? (hasCamp('gear_cart') ? 2.25 : 1.95) : 0.88);
      if (terrain === 'moss') moveFactor *= 0.12;
      if (terrain === 'crystal' && !sneaking) {
        moveFactor *= hasRelic('silent_pads') ? 1.25 : 2.65;
      }
      if (state.inShadowCover) moveFactor *= 0.45;
      const carryBonus = state.carriedEgg ? 1.15 : 1.0;
      const restlessBonus = 1 + state.restlessness;

      const noiseRate = (speed / 155) * moveFactor * hearingSum * squadFactor * carryBonus * restlessBonus * 25;
      state.noise = Math.min(100, state.noise + noiseRate * dt);

      // Iconic first-noise ear-twitch cue!
      if (!state.firstNoiseTriggered && state.noise >= 6.0) {
        state.firstNoiseTriggered = true;
        state.noiseFlashTimer = 1.6;
        for (const d of state.dragons) d.earTwitchTimer = 1.45;
        document.getElementById('hud-noise').classList.add('first-flash');
        document.getElementById('ear-badge').classList.add('flash');
        document.getElementById('dragon-crest').classList.add('twitch');
        Audio.playEarTwitch();
      }

      // Stealth sound ripples + terrain footsteps
      state.rippleTimer -= dt;
      const interval = sneaking ? 0.62 : (dashing ? 0.19 : 0.34);
      if (state.rippleTimer <= 0) {
        state.rippleTimer = interval;
        const stance = sneaking ? 'sneak' : (dashing ? 'dash' : 'walk');
        Audio.playStep(stance, terrain);
        if (terrain === 'crystal' && !sneaking) {
          addFloatText(state.leader.x, state.leader.y - 26, '咔嚓！', '#E7A8FF');
        }
        state.ripples.push({
          x: state.carriedEgg ? state.carriedEgg.x : state.leader.x,
          y: state.carriedEgg ? state.carriedEgg.y : state.leader.y,
          r: 20,
          maxR: terrain === 'moss' ? 58 : (terrain === 'crystal' && !sneaking ? 270 : (sneaking ? 88 : (dashing ? 245 : 162))),
          alpha: terrain === 'moss' ? 0.2 : (sneaking ? 0.32 : (dashing ? 0.78 : 0.56)),
          danger: state.noise > 68 || (terrain === 'crystal' && !sneaking)
        });
      }
    } else if (!anyDragonAwake) {
      let cool = inHomeNest ? 40 : 15;
      if (state.inShadowCover) cool *= hasRelic('shadow_cloak') ? 2.8 : 2.1;
      if (terrain === 'moss') cool *= 1.45;
      cool += getDropletCount() * 2.2;
      state.noise = Math.max(0, state.noise - cool * dt);
    }

    // -----------------------------------------------------------------------
    // DRAGON AI (Breath Rhythm, Awakening, Flame Breath, Chase & Bonk)
    // -----------------------------------------------------------------------
    let chaseActive = false;
    for (const dr of state.dragons) {
      if (dr.earTwitchTimer > 0) dr.earTwitchTimer = Math.max(0, dr.earTwitchTimer - dt);
      if (dr.lullabySlowTimer > 0) dr.lullabySlowTimer = Math.max(0, dr.lullabySlowTimer - dt);

      // Update breath cycle while sleeping/stirring
      if (dr.hasBreathCycle && (dr.mode === 'sleeping' || dr.mode === 'stirring')) {
        const period = dr.exhaleDur + dr.listenDur;
        dr.breathTimer = (dr.breathTimer + dt) % period;
        dr.breathPhase = dr.breathTimer < dr.exhaleDur ? 'exhale' : 'listen';
        if (dr.breathPhase !== dr.lastBreathPhase) {
          dr.lastBreathPhase = dr.breathPhase;
          if (!state.intro.active) Audio.playSnore(dr.breathPhase === 'exhale');
        }
      }

      if (dr.mode === 'sleeping' || dr.mode === 'stirring') {
        if (state.noise >= 99.5) {
          dr.mode = 'awake';
          dr.awakeTimer = dr.awakeDuration || 8.0;
          state.shake = 12;
          state.chapterAwakenings++;
          campaign.awakenings++;
          state.restlessness = Math.min(0.36, state.restlessness + 0.12);
          Audio.playRoar(false);
          showBanner(`🔥 ${dr.name}惊醒了！快按 E 放蛋逃命，或冲回安全屋！`, 'danger', 3.4);
        } else if (state.noise >= 62) {
          dr.mode = 'stirring';
        } else {
          dr.mode = 'sleeping';
          if (dr.earTwitchTimer <= 0) {
            dr.zzzTimer -= dt;
            if (dr.zzzTimer <= 0) {
              dr.zzzTimer = 1.15;
              spawnZzz(dr.x - 140 * dr.scale, dr.y + 12);
            }
          }
        }
      } else if (dr.mode === 'awake') {
        chaseActive = true;
        if (!state.finaleEscape) dr.awakeTimer -= dt;
        const targetX = inHomeNest ? state.level.homeDoor.x + 68 : state.leader.x;
        const targetY = inHomeNest ? state.level.homeDoor.y : state.leader.y;
        const dx = targetX - dr.x, dy = targetY - dr.y;
        const d = Math.hypot(dx, dy) || 1;
        let spd = inHomeNest
          ? 122
          : (state.finaleEscape ? (dr.finaleChaseSpeed || 140) : (dr.chaseSpeed || 152));
        if (dr.lullabySlowTimer > 0) spd *= 0.42;
        if (d > 14) {
          dr.x += (dx / d) * spd * dt;
          dr.y += (dy / d) * spd * dt;
        }
        dr.facing = dx < 0 ? -1 : 1;
        dr.angle = Math.atan2(dy, dx);

        // Dragon flame puffs!
        dr.flameTimer -= dt;
        const flameInt = dr.lullabySlowTimer > 0 ? 0.32 : (state.finaleEscape ? 0.14 : 0.11);
        if (dr.flameTimer <= 0) {
          dr.flameTimer = flameInt;
          spawnFlamePuff(dr.x + (dr.facing < 0 ? -74 * dr.scale : 74 * dr.scale), dr.y + 4, dr.angle, state.finaleEscape ? 1.05 : 0.95);
        }

        // Direct claw catch check
        if (!inHomeNest && state.invuln <= 0 && Math.hypot(state.leader.x - dr.x, state.leader.y - dr.y) < 82 * (dr.scale / 0.58)) {
          handleSquadHit(dr, 'claw');
        }

        if (!state.finaleEscape && ((inHomeNest && dr.awakeTimer < (dr.awakeDuration || 8) - 2.2) || dr.awakeTimer <= 0)) {
          dr.mode = 'returning';
          showBanner('安全屋脱险！巨龙正在返回巢穴继续睡觉……', 'normal', 2.4);
        }
      } else if (dr.mode === 'returning') {
        const dx = dr.homeX - dr.x, dy = dr.homeY - dr.y, d = Math.hypot(dx, dy);
        dr.facing = dx < 0 ? -1 : 1;
        if (d > 12) {
          dr.x += (dx / d) * 195 * dt;
          dr.y += (dy / d) * 195 * dt;
        } else {
          dr.x = dr.homeX; dr.y = dr.homeY;
          dr.mode = 'sleeping';
          dr.facing = -1;
          if (!state.dragons.some(o => o.mode === 'awake')) state.noise = Math.min(state.noise, 18);
        }
      }
    }

    Audio.updateChasePulse(dt, chaseActive, state.finaleEscape);

    // -----------------------------------------------------------------------
    // FLAME PROJECTILES, RIPPLES, PARTICLES & FLOAT TEXTS
    // -----------------------------------------------------------------------
    for (let i = state.flames.length - 1; i >= 0; i--) {
      const f = state.flames[i];
      f.life += dt;
      if (f.life >= f.maxLife) { state.flames.splice(i, 1); continue; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      // Boulders block dragon fire!
      let hitRock = false;
      for (const b of state.level.boulders) {
        if (Math.hypot(f.x - b.x, f.y - b.y) < b.r + 6) {
          hitRock = true;
          spawnDust(f.x, f.y, '#F79454');
          break;
        }
      }
      if (hitRock) { state.flames.splice(i, 1); continue; }

      if (!inHomeNest && state.invuln <= 0 && f.life > 0.08 && Math.hypot(f.x - state.leader.x, f.y - state.leader.y) < 28) {
        state.flames.splice(i, 1);
        handleSquadHit(state.dragons.find(d => d.mode === 'awake') || state.dragons[0], 'flame');
      }
    }

    updateParticlesAndRipples(dt);
    updateHUD();
  }

  function handleSquadHit(dragon, source) {
    // Flame Shield saves the day!
    if (state.shields > 0) {
      state.shields--;
      state.invuln = 1.65;
      state.shake = 9;
      Audio.playShieldBlock();
      spawnStarConfetti(state.leader.x, state.leader.y, 18, ['#B7F4F6', '#6BA8F5', '#FFFFFF']);
      addFloatText(state.leader.x, state.leader.y - 34, '🛡️ 火焰护盾抵挡！', '#85F5FF');
      showBanner('🛡️ 六边盾壳仔挡下了龙炎攻击！趁现在快跑！', 'good', 2.4);
      updateHUD();
      return;
    }

    // Real Bonk consequence! Drop egg + 1 trailing bot becomes dizzy on the floor!
    state.invuln = 2.2;
    state.shake = 15;
    Audio.playBonk();

    if (state.carriedEgg) {
      const egg = state.carriedEgg;
      egg.carried = false;
      // Roll slightly back toward cavern center/dragon so you can recover it safely
      const dx = dragon.homeX - egg.x, dy = dragon.homeY - egg.y;
      const d = Math.hypot(dx, dy) || 1;
      egg.x += (dx / d) * 38;
      egg.y += (dy / d) * 38;
      keepInsideCavern(egg, state.innerLeaderPoly);
      state.carriedEgg = null;
      if (egg.isCrown) state.finaleEscape = false;
    }

    const conscious = getConsciousBots();
    if (conscious.length > 0) {
      const victim = conscious[conscious.length - 1];
      victim.dizzy = true;
      victim.rescueProg = 0;
      spawnStarConfetti(victim.x, victim.y, 14, ['#F9D95C', '#F25C66']);
      addFloatText(victim.x, victim.y - 28, `💫 ${victim.name} 晕倒了！`, '#FF8E96');
    }

    const remaining = getConsciousBots();
    if (remaining.length === 0) {
      openFailModal();
      return;
    }

    // Knock remaining conscious leader gently toward safety, dragon returns to nest
    const toHomeX = state.level.homeCenter.x - state.leader.x;
    const toHomeY = state.level.homeCenter.y - state.leader.y;
    const thd = Math.hypot(toHomeX, toHomeY) || 1;
    state.leader.x += (toHomeX / thd) * 115;
    state.leader.y += (toHomeY / thd) * 115;
    keepInsideCavern(state.leader, state.innerLeaderPoly);
    pushOutOfBoulders(state.leader, state.level.boulders, 20);

    for (const d of state.dragons) {
      if (d.mode === 'awake') d.mode = 'returning';
    }
    state.noise = 30;
    showBanner(
      source === 'flame'
        ? '🔥 被龙焰擦中！有同伴被震晕在原地了——记得回头救它！'
        : '💥 被巨龙扑中！蛋掉了且有同伴晕倒，快撤整队再去救援！',
      'danger',
      3.5
    );
    updateHUD();
  }

  function updateFinaleSequence(dt) {
    const seq = state.finaleWinSeq;
    seq.t += dt;
    const dr = state.dragons[0];
    const hc = state.level.homeCenter;
    const door = state.level.homeDoor;

    // 1. Elder dragon rushes to sealed door and comically BONKS its snout!
    if (!seq.bonkedDragon) {
      const tx = door.x + 88, ty = door.y;
      const dx = tx - dr.x, dy = ty - dr.y, d = Math.hypot(dx, dy);
      dr.facing = -1;
      if (d > 14) {
        dr.x += (dx / d) * 340 * dt;
        dr.y += (dy / d) * 340 * dt;
      } else {
        seq.bonkedDragon = true;
        dr.bonkedTimer = 99;
        state.shake = 12;
        Audio.playBonk();
        spawnStarConfetti(door.x + 12, door.y, 20, ['#F9D95C', '#FFF8E8']);
        addFloatText(dr.x - 40, dr.y - 72, '咚！！撞到门了！', '#FFE278');
      }
    }

    // 2. Crown Egg cracks open in Home Nest -> Tiny Crowned Baby Purple Dragon!
    if (seq.t >= 1.35 && !seq.cracked) {
      seq.cracked = true;
      state.shake = 9;
      Audio.playHatchFanfare(true);
      spawnStarConfetti(hc.x, hc.y - 6, 75);
      state.babyDragon = { x: hc.x, y: hc.y - 4 };
      showBanner('👑✨ 皇冠始祖龙蛋孵化出一只小紫龙宝宝！五夜全破！', 'good', 4.0);
    }

    // Bots celebrate in a happy circle around the baby dragon!
    const allBots = state.bots;
    for (let i = 0; i < allBots.length; i++) {
      const b = allBots[i];
      b.dizzy = false;
      const a = (i / Math.max(1, allBots.length)) * Math.PI * 2 + state.time * 0.6;
      const tx = hc.x + Math.cos(a) * 82;
      const ty = hc.y + Math.sin(a) * 62;
      b.x += (tx - b.x) * Math.min(1, dt * 6);
      b.y += (ty - b.y) * Math.min(1, dt * 6);
      b.hopZ = Math.abs(Math.sin(state.time * 11 + b.phase)) * 10;
      b.lookX = (hc.x - b.x) / (Math.hypot(hc.x - b.x, hc.y - b.y) || 1);
      b.lookY = (hc.y - b.y) / (Math.hypot(hc.x - b.x, hc.y - b.y) || 1);
    }

    updateParticlesAndRipples(dt);

    if (seq.t >= 3.4 && !seq.modalShown) {
      seq.modalShown = true;
      openVictoryModal();
    }
  }

  function updateAmbientOnly(dt) {
    for (const dr of state.dragons) {
      dr.zzzTimer -= dt;
      if (dr.zzzTimer <= 0) {
        dr.zzzTimer = 1.25;
        spawnZzz(dr.x - 140 * dr.scale, dr.y + 12);
      }
    }
    updateParticlesAndRipples(dt);
  }

  function updateParticlesAndRipples(dt) {
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.r += (rp.maxR - 20) * dt * (rp.lullaby ? 1.85 : 1.15);
      if (rp.r >= rp.maxR) state.ripples.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'star') {
        p.vx *= Math.pow(0.25, dt);
        p.vy *= Math.pow(0.25, dt);
        p.rot += p.vrot * dt;
      }
    }
    for (let i = state.floatTexts.length - 1; i >= 0; i--) {
      const ft = state.floatTexts[i];
      ft.life += dt;
      ft.y -= 28 * dt;
      if (ft.life >= ft.maxLife) state.floatTexts.splice(i, 1);
    }
  }

  function findNearestDragon(x, y) {
    let best = null, bestD = Infinity;
    for (const d of state.dragons) {
      const dist = Math.hypot(d.x - x, d.y - y);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  // =========================================================================
  // 9. WORLD RENDERER & PORTRAIT RENDERER
  // =========================================================================
  function render() {
    if (!state) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth, vh = window.innerHeight;
    if (canvas.width !== Math.floor(vw * dpr) || canvas.height !== Math.floor(vh * dpr)) {
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!paperPattern) paperPattern = ctx.createPattern(Ink.paperCanvas, 'repeat');

    const boilFrame = Ink.FX.boil ? (Math.floor(state.time * 3.5) % 3) : 0;
    const W = state.level.world.w, H = state.level.world.h;
    const baseScale = Math.min(vw / W, vh / H);
    const scale = baseScale * state.cam.zoom;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const ox = vw * 0.5 - state.cam.x * scale + shakeX;
    const oy = vh * 0.5 - state.cam.y * scale + shakeY;
    lastView = { scale, ox, oy };

    ctx.fillStyle = state.level.palette.outerBg;
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // 1. Pre-baked static hand-inked cavern backdrop
    if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0);

    // 2. Home Nest beacon / sealed golden finale barrier
    Ink.drawHomeBeacon(ctx, state.level.homeCenter, state.level.homeDoor, !!state.carriedEgg, state.time, boilFrame, state.doorSealed);

    // 3. Coin Piles & Ember Vents
    for (const cp of state.coinPiles) Ink.drawCoinPile(ctx, cp, state.time, boilFrame);
    for (const v of state.vents) Ink.drawEmberVent(ctx, v, state.time, boilFrame);

    // 4. Sketchy Sound & Lullaby Ripples
    for (const rp of state.ripples) {
      const progress = (rp.r - 20) / Math.max(1, rp.maxR - 20);
      const a = rp.alpha * (1 - progress);
      ctx.save();
      ctx.strokeStyle = rp.lullaby
        ? `rgba(133, 245, 255, ${a.toFixed(3)})`
        : (rp.danger ? `rgba(245, 106, 121, ${a.toFixed(3)})` : `rgba(250, 232, 165, ${a.toFixed(3)})`);
      ctx.lineWidth = rp.lullaby ? 3.8 : 2.5;
      ctx.lineCap = 'round';
      ctx.setLineDash(rp.lullaby ? [14, 8] : [10, 8]);
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 5. Shadow Cover Boulders
    const shBoost = hasRelic('shadow_cloak') ? 1.45 : 1.0;
    for (const b of state.level.boulders) {
      Ink.drawBoulder(ctx, b, boilFrame, state.hiddenBoulder === b, shBoost);
    }

    // 6. Uncarried Eggs
    for (const egg of state.eggs) {
      if (egg.hatched || egg.carried) continue;
      Ink.drawEgg(ctx, egg, state.time, boilFrame, false);
    }

    // 7. Hatching Ceremony (or Finale Crown Egg Reveal)
    const hatchTarget = state.hatching || (state.finaleWinSeq && !state.finaleWinSeq.cracked
      ? { egg: state.finaleWinSeq.egg, x: state.level.homeCenter.x, y: state.level.homeCenter.y - 8, t: state.finaleWinSeq.t, cracked: false }
      : null);
    if (hatchTarget) {
      const h = hatchTarget;
      ctx.save();
      ctx.translate(h.x, h.y);
      const auraR = h.cracked ? 116 : 52 + h.t * 46;
      const hg = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);
      hg.addColorStop(0, h.cracked ? 'rgba(124, 232, 216, 0.72)' : 'rgba(249, 217, 92, 0.56)');
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.fill();

      const rx = h.egg.rx * 1.12, ry = h.egg.ry * 1.12;
      if (!h.cracked) {
        const freq = 14 + h.t * 28;
        ctx.rotate(Math.sin(h.t * freq) * (0.08 + h.t * 0.24));
        const sq = 1 + Math.sin(h.t * freq * 2) * 0.08;
        ctx.scale(sq, 1 / sq);
        Ink.drawEgg(ctx, { ...h.egg, x: 0, y: 0, rx, ry, wobble: 0, glow: 'rgba(0,0,0,0)' }, state.time, boilFrame, false);
      } else {
        const sep = Math.min(1, (h.t - 0.78) * 3.2), ease = 1 - Math.pow(1 - sep, 3);
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, h.t - 1.65) * 1.5);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * ease * 44, ease * 6);
          ctx.rotate(side * ease * 0.65);
          const halfPts = side < 0
            ? [[0, -ry], [-rx * 0.85, -ry * 0.6], [-rx, 0], [-rx * 0.8, ry * 0.8], [0, ry], [5, ry * 0.2], [-6, 0], [5, -ry * 0.2]]
            : [[0, -ry], [rx * 0.85, -ry * 0.6], [rx, 0], [rx * 0.8, ry * 0.8], [0, ry], [5, ry * 0.2], [-6, 0], [5, -ry * 0.2]];
          Ink.paintInkShape(ctx, halfPts, h.egg.fillCol, { lineW: 3.4, wobble: 1.0, shadow: false, seed: h.egg.seed + side });
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 8. Sleepy Whelp Sentries
    for (const w of state.whelps) Ink.drawWhelp(ctx, w, state.time, boilFrame);

    // 9. Candy Robot Squad (sorted by Y) + Carried Egg + Baby Dragon!
    const sortedBots = [...state.bots].sort((a, b) => a.y - b.y);
    const panic = state.dragons.some(d => d.mode === 'awake');
    const nervous = state.noise > 56 || state.dragons.some(d => d.mode === 'stirring');

    for (const b of sortedBots) {
      const bSpd = Math.hypot(b.vx, b.vy), sneak = !!keys.shift;
      const moveAmt = b.dizzy ? 0 : Math.min(1, bSpd / 160);
      const bob = Math.sin(state.time * (sneak ? 7 : 13) + b.phase);
      const sx = (1 + bob * 0.08 * moveAmt + (keys.space ? 0.09 * moveAmt : 0)) * b.popScale;
      const sy = (1 / Math.max(0.76, sx / b.popScale)) * b.popScale;

      ctx.fillStyle = 'rgba(22, 16, 30, 0.34)';
      ctx.beginPath(); ctx.ellipse(b.x + 3, b.y + 15, 15 * b.popScale, 8 * b.popScale, 0, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(b.x, b.y - b.hopZ);
      ctx.rotate(b.dizzy ? 0.14 : bob * 0.08 * moveAmt);
      ctx.scale(sx, sy);
      Ink.drawRobot(ctx, b, state.time, boilFrame, { panic, nervous, shielded: state.shields > 0 });
      ctx.restore();

      // Rescue ring & SOS pill on dizzy bots!
      if (b.dizzy) {
        ctx.save();
        if (b.rescueProg > 0) {
          ctx.strokeStyle = '#5AD69D';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, b.rescueProg));
          ctx.stroke();
        }
        drawWorldPill(ctx, b.x, b.y + 24, `💫 救起 ${b.name}`, '#F25C66', '#FFF9EB');
        ctx.restore();
      }
    }

    if (state.carriedEgg) Ink.drawEgg(ctx, state.carriedEgg, state.time, boilFrame, true);
    if (state.babyDragon) Ink.drawBabyDragon(ctx, state.babyDragon.x, state.babyDragon.y, state.time, boilFrame, 1.15);

    // 10. Articulated Storybook Dragons
    for (const dr of state.dragons) Ink.drawDragon(ctx, dr, state.time, boilFrame);

    // 11. Flame Projectiles
    for (const f of state.flames) {
      const t = f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * 0.75);
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      const s = f.size * (1 - t * 0.38);
      Ink.paintInkShape(ctx, [[s * 1.35, 0], [-s * 0.5, -s * 0.66], [-s * 1.1, 0], [-s * 0.5, s * 0.66]], f.color, {
        lineW: 2.2, wobble: 0.7, shadow: false, seed: 44 + boilFrame
      });
      ctx.restore();
    }

    // 12. Clean World-Space Egg Tags (hidden during intro pan)
    if (!state.intro.active && appMode === 'playing') {
      const lift = getLiftPower();
      for (const egg of state.eggs) {
        if (egg.hatched || egg.carried) continue;
        const canLift = lift >= egg.weight;
        let bg = canLift ? '#6AE0A7' : '#F5E8CD';
        let fg = '#18241C';
        if (!canLift) { bg = '#F25C66'; fg = '#FFF9EB'; }
        else if (egg.kind === 'relic') { bg = '#FFE278'; fg = '#281C08'; }
        else if (egg.isBoss) { bg = '#FFD859'; fg = '#241528'; }

        const prefix = egg.isCrown ? '👑 ' : (egg.isBoss ? '⭐ ' : (egg.kind === 'relic' ? '✨ ' : ''));
        const txt = canLift
          ? `${prefix}${egg.name} · 需${egg.weight}`
          : `${prefix}${egg.name} (需${egg.weight}力)`;
        drawWorldPill(ctx, egg.x, egg.y + egg.ry + 11, txt, bg, fg);
      }
    }

    // 13. Hand-Drawn Particles (Zzz, Confetti Stars, Dust)
    for (const p of state.particles) {
      const t = p.life / p.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.type === 'zzz') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.font = `italic 900 ${Math.round(p.size)}px "Comic Sans MS", "Segoe Print", cursive`;
        ctx.lineWidth = 4.2; ctx.strokeStyle = Ink.INK; ctx.strokeText('Z', 0, 0);
        ctx.fillStyle = '#FAF0DB'; ctx.fillText('Z', 0, 0);
      } else if (p.type === 'star') {
        Ink.drawMiniStar(ctx, p.x, p.y, p.size * (1 - t * 0.35), p.color, p.rot);
      } else if (p.type === 'dust') {
        Ink.paintInkShape(ctx, Ink.ovalPts(p.x, p.y, p.size, p.size * 0.8, 8), p.color || '#E5DAC8', {
          lineW: 1.7, wobble: 0.5, shadow: false, seed: 21
        });
      }
      ctx.restore();
    }

    // 14. Floating micro-feedback labels
    for (const ft of state.floatTexts) {
      const t = ft.life / ft.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      ctx.font = '900 15px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = Ink.INK;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore(); // end world transform

    // 15. Cold-Press Watercolor Paper Texture
    if (Ink.FX.paper && paperPattern) {
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, vw, vh);
    }

    // 16. Animate Victory Portrait Canvas when Victory Modal is open!
    if (appMode === 'victory') {
      renderVictoryPortrait();
    }
  }

  function drawWorldPill(g, cx, topY, text, bg, fg) {
    g.save();
    g.font = '900 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    const tw = g.measureText(text).width + 16;
    g.fillStyle = bg;
    g.strokeStyle = Ink.INK;
    g.lineWidth = 2.3;
    g.beginPath();
    g.roundRect(cx - tw * 0.5, topY, tw, 21, 9);
    g.fill();
    g.stroke();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.fillText(text, cx, topY + 14.5);
    g.restore();
  }

  function renderVictoryPortrait() {
    const pc = document.getElementById('portrait-canvas');
    if (!pc) return;
    const pg = pc.getContext('2d');
    const W = pc.width, H = pc.height;
    const t = state.time;
    const bf = Math.floor(t * 3.5) % 3;

    // Cozy twilight storybook meadow backdrop
    pg.fillStyle = '#332846';
    pg.fillRect(0, 0, W, H);
    const rg = pg.createRadialGradient(W * 0.5, H * 0.55, 20, W * 0.5, H * 0.55, 320);
    rg.addColorStop(0, 'rgba(249, 217, 92, 0.25)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    pg.fillStyle = rg;
    pg.fillRect(0, 0, W, H);

    // Cream Home Rug
    Ink.paintInkShape(pg, Ink.ovalPts(W * 0.5, H * 0.74, 310, 62, 18), '#F5E8CD', {
      lineW: 3.4, wobble: 1.5, shadow: false, seed: 777
    });

    // Draw all hatched candy robots cheering in two cozy rows!
    const specs = campaign.squadSpecs;
    specs.forEach((sp, i) => {
      const row = i % 2;
      const colIdx = Math.floor(i / 2);
      const perRow = Math.ceil(specs.length / 2);
      const frac = perRow <= 1 ? 0.5 : colIdx / (perRow - 1);
      let x = 95 + frac * (W - 190);
      if (Math.abs(x - W * 0.5) < 42) x += x < W * 0.5 ? -44 : 44;
      const y = row === 0 ? 116 : 158;
      const hop = Math.abs(Math.sin(t * 7 + i * 0.9)) * 7;
      pg.save();
      pg.translate(x, y - hop);
      pg.scale(0.84, 0.84);
      Ink.drawRobot(pg, {
        ...sp, lookX: (W * 0.5 - x) / 260, lookY: 0, blinking: 0, phase: i, dizzy: false
      }, t, bf);
      pg.restore();
    });

    // Centerpiece: Newly Hatched Crowned Baby Purple Dragon!
    Ink.drawBabyDragon(pg, W * 0.5, 134, t, bf, 1.48);

    // Twinkling storybook stars
    for (let k = 0; k < 10; k++) {
      const sx = 50 + ((k * 73) % (W - 100));
      const sy = 26 + ((k * 37) % 52) + Math.sin(t * 3 + k) * 4;
      Ink.drawMiniStar(pg, sx, sy, 5 + (k % 3) * 2, k % 2 === 0 ? '#FFE278' : '#85F5FF', t + k);
    }
  }

  // =========================================================================
  // 10. EVENT BINDINGS & INPUT
  // =========================================================================
  window.addEventListener('keydown', e => {
    Audio.init();
    const k = e.key.toLowerCase();
    if (appMode === 'playing' && state && state.intro.active && state.intro.t > 0.45 &&
        ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      skipIntroSmoothly();
    }
    keys[k] = true;
    if (e.key === 'Shift') keys.shift = true;
    if (e.code === 'Space') { keys.space = true; if (appMode === 'playing') e.preventDefault(); }
    if (k === 'e') triggerDropEgg();
    if (k === 'q') triggerLullaby();
    if (k === 'm') document.getElementById('btn-sound').click();
    if (k === 'r' && appMode === 'playing') retryCurrentChapter();
    if (k === 'escape') closePopovers();
  });

  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (e.key === 'Shift') keys.shift = false;
    if (e.code === 'Space') keys.space = false;
  });

  canvas.addEventListener('pointerdown', e => {
    Audio.init();
    closePopovers();
    if (appMode !== 'playing') return;
    if (state && state.intro.active && state.intro.t > 0.45) {
      skipIntroSmoothly();
      return;
    }
    mouse.down = true;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  // Buttons
  document.getElementById('btn-start-new').onclick = startNewCampaign;
  document.getElementById('btn-continue').onclick = continueSavedCampaign;
  document.getElementById('btn-title-chapters').onclick = () => {
    Audio.init(); Audio.playUiClick();
    closeAllModals();
    appMode = 'playing';
    loadChapter(saveData.unlockedChapter, { playIntro: false, saveSnapshot: true });
    document.getElementById('chapter-panel').classList.add('open');
    document.getElementById('btn-chapters').classList.add('active');
  };

  document.getElementById('btn-sound').onclick = () => {
    Audio.init();
    const next = !Audio.isEnabled();
    Audio.setEnabled(next);
    const btn = document.getElementById('btn-sound');
    btn.textContent = next ? '🔊 音效' : '🔇 静音';
    btn.classList.toggle('active', next);
  };

  document.getElementById('btn-roster').onclick = () => {
    Audio.init(); Audio.playUiClick();
    const p = document.getElementById('roster-panel');
    const wasOpen = p.classList.contains('open');
    closePopovers();
    if (!wasOpen) {
      refreshPopovers();
      p.classList.add('open');
      document.getElementById('btn-roster').classList.add('active');
    }
  };

  document.getElementById('btn-chapters').onclick = () => {
    Audio.init(); Audio.playUiClick();
    const p = document.getElementById('chapter-panel');
    const wasOpen = p.classList.contains('open');
    closePopovers();
    if (!wasOpen) {
      refreshPopovers();
      p.classList.add('open');
      document.getElementById('btn-chapters').classList.add('active');
    }
  };

  document.getElementById('btn-retry').onclick = retryCurrentChapter;
  document.getElementById('btn-fail-retry').onclick = retryCurrentChapter;
  document.getElementById('btn-lullaby').onclick = () => { Audio.init(); triggerLullaby(); };

  document.getElementById('btn-next-chapter').onclick = () => {
    Audio.init(); Audio.playUiClick();
    const level = state.level;
    if (level.campAfter) {
      openCampChoiceModal(level.campAfter);
    } else {
      document.getElementById('clear-modal').classList.remove('open');
      appMode = 'playing';
      loadChapter(campaign.chapterIdx + 1, { playIntro: true, saveSnapshot: true });
    }
  };

  document.getElementById('btn-victory-new').onclick = startNewCampaign;
  document.getElementById('btn-victory-chapters').onclick = () => {
    Audio.init(); Audio.playUiClick();
    closeAllModals();
    appMode = 'playing';
    loadChapter(0, { playIntro: false, saveSnapshot: true });
    document.getElementById('chapter-panel').classList.add('open');
    document.getElementById('btn-chapters').classList.add('active');
  };

  // =========================================================================
  // 11. BOOTSTRAP & MAIN LOOP
  // =========================================================================
  campaign.squadSpecs = makeInitialSquad(Lvl.CHAPTERS[0].baselineSquad);
  loadChapter(0, { playIntro: false, saveSnapshot: false });
  updateTitleButtons();

  // Expose tiny debug hook for automated QA checks (non-intrusive)
  window.__EGG_HEIST__ = {
    getState: () => state,
    getCampaign: () => campaign,
    jumpToChapter,
    openCampChoiceModal,
    openVictoryModal
  };

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
