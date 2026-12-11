'use strict';
// =============================================================
// 蛋蛋大盗 · 声音：全部用 WebAudio 合成，不需要音频文件
// =============================================================
const SFX = (() => {
  let ac = null, master, sfxBus, musicBus, musicIn, ambBus, noiseBuf;
  let muted = false;
  try { muted = localStorage.getItem('eh3_muted') === '1'; } catch (e) { /* 无痕模式 */ }
  let mode = 'off';          // off | calm | tense | chase | win
  let nextT = 0, step = 0, timer = null;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(comp);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0.3; musicBus.connect(master);
    ambBus = ac.createGain(); ambBus.gain.value = 0.22; ambBus.connect(master);
    // 八音盒回声
    musicIn = ac.createGain(); musicIn.connect(musicBus);
    const dl = ac.createDelay(1); dl.delayTime.value = 0.27;
    const fb = ac.createGain(); fb.gain.value = 0.32;
    const wet = ac.createGain(); wet.gain.value = 0.3;
    musicIn.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(musicBus);

    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // 洞穴底噪
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110;
    const g = ac.createGain(); g.gain.value = 0.55;
    src.connect(lp); lp.connect(g); g.connect(ambBus); src.start();

    nextT = ac.currentTime + 0.1;
    timer = setInterval(schedule, 40);
  }

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function tone(freq, dur, o = {}) {
    if (!ac) return;
    const t0 = (o.at || ac.currentTime) + (o.delay || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + dur);
    const v = o.vol == null ? 0.1 : o.vol;
    const a = o.attack || 0.006;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, o = {}) {
    if (!ac) return;
    const t0 = (o.at || ac.currentTime) + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1200, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
    f.Q.value = o.q || 0.8;
    const g = ac.createGain();
    const v = o.vol == null ? 0.1 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
  }

  // ---------------- 背景音乐（按状态切换）----------------
  // calm：菜单里的八音盒；sneak：关卡里的潜行音乐；tense：龙快醒了；chase：龙醒了
  const MELODY = [76, 0, 79, 0, 81, 0, 79, 76, 74, 0, 72, 0, 74, 0, 0, 0,
                  76, 0, 79, 0, 84, 0, 81, 79, 76, 0, 74, 0, 72, 0, 0, 0,
                  72, 0, 74, 76, 79, 0, 76, 0, 74, 0, 72, 69, 72, 0, 0, 0,
                  69, 0, 72, 0, 74, 0, 76, 74, 72, 0, 69, 0, 67, 0, 0, 0];
  const CALM_BASS = [48, 45, 41, 43, 48, 45, 41, 43];
  const CHASE_BASS = [45, 45, 57, 45, 48, 45, 52, 50];
  // 潜行：一下一下踮着脚走的低音 + 偶尔的拨弦
  const SNEAK_BASS = [45, 0, 45, 0, 48, 0, 47, 0, 45, 0, 45, 0, 52, 0, 50, 0,
                      45, 0, 45, 0, 48, 0, 47, 0, 44, 0, 44, 0, 47, 0, 45, 0];
  const SNEAK_PLUCK = [0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0, 76, 0, 0, 74, 0,
                       0, 0, 0, 72, 0, 0, 69, 0, 0, 0, 0, 71, 0, 0, 0, 0];
  let dawn = false;

  function schedule() {
    if (!ac || mode === 'off') { if (ac) nextT = Math.max(nextT, ac.currentTime + 0.05); return; }
    let stepDur = mode === 'chase' ? 0.19 : mode === 'tense' ? 0.22 : mode === 'sneak' ? 0.27 : 0.34;
    if (dawn && (mode === 'sneak' || mode === 'tense')) stepDur *= 0.85;
    while (nextT < ac.currentTime + 0.18) {
      playStep(step, nextT, stepDur);
      nextT += stepDur;
      step++;
    }
  }

  function playStep(s, t, sd) {
    const bus = musicIn;
    if (mode === 'calm' || mode === 'win') {
      const n = MELODY[s % MELODY.length];
      if (n) {
        tone(mtof(n), 0.9, { at: t, type: 'sine', vol: 0.07, bus });
        tone(mtof(n + 12), 0.35, { at: t, type: 'triangle', vol: 0.018, bus });
      }
      if (s % 8 === 0) tone(mtof(CALM_BASS[(s / 8 | 0) % 8] - 12), 2.4, { at: t, type: 'sine', vol: 0.06, attack: 0.08, bus: musicBus });
      if (Math.random() < 0.025) drip(t + Math.random() * 0.2);
    } else if (mode === 'sneak' || mode === 'tense') {
      const tense = mode === 'tense';
      const b = SNEAK_BASS[s % SNEAK_BASS.length];
      if (b) tone(mtof(b - 12), 0.22, { at: t, type: 'triangle', vol: tense ? 0.09 : 0.075, bus: musicBus });
      if (tense && !b && s % 2 === 1) tone(mtof(SNEAK_BASS[(s - 1) % SNEAK_BASS.length] - 12), 0.12, { at: t, type: 'triangle', vol: 0.04, bus: musicBus });
      const p = SNEAK_PLUCK[s % SNEAK_PLUCK.length];
      if (p) tone(mtof(p), 0.2, { at: t, type: 'triangle', vol: 0.032, bus });
      // 滴答
      if (s % (dawn ? 1 : 4) === 0) noise(0.03, { at: t, filter: 'highpass', f: 6500, vol: dawn ? 0.03 : 0.016, bus: musicBus });
      if (s % 32 === 0) tone(mtof(33), 3.2, { at: t, type: 'sine', vol: 0.035, attack: 0.4, bus: musicBus });
      if (tense && s % 8 === 0) { thump(t, 0.15); thump(t + 0.18, 0.1); }
    } else if (mode === 'chase') {
      if (s % 4 === 0) thump(t, 0.22);
      if (s % 8 === 4) noise(0.12, { at: t, filter: 'bandpass', f: 1800, q: 0.7, vol: 0.09, bus: musicBus });
      if (s % 2 === 1) noise(0.04, { at: t, filter: 'highpass', f: 7000, vol: 0.03, bus: musicBus });
      const b = CHASE_BASS[(s / 2 | 0) % 8];
      if (s % 2 === 0) tone(mtof(b - 12), sd * 1.8, { at: t, type: 'sawtooth', vol: 0.04, bus: musicBus });
    }
  }

  function thump(t, v) {
    tone(110, 0.22, { at: t, slide: 38, type: 'sine', vol: v, bus: musicBus });
  }
  function drip(t) {
    const f = 1400 + Math.random() * 900;
    tone(f, 0.12, { at: t, slide: f * 0.45, type: 'sine', vol: 0.05, bus: ambBus });
  }

  // 换音乐时淡出再淡入，不要一下子硬切
  function setMode(m) {
    if (m === mode) return;
    mode = m;
    if (ac && musicBus) {
      const t0 = ac.currentTime;
      musicBus.gain.cancelScheduledValues(t0);
      musicBus.gain.setTargetAtTime(0.03, t0, 0.08);
      musicBus.gain.setTargetAtTime(0.3, t0 + 0.35, 0.3);
    }
  }
  function setDawn(v) { dawn = !!v; }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('eh3_muted', muted ? '1' : '0'); } catch (e) { }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.85, ac.currentTime, 0.05);
    return muted;
  }

  // ---------------- 音效 ----------------
  const api = {
    init, setMode, setDawn, toggleMute,
    get muted() { return muted; },
    step(kind) {
      if (kind === 'sneak') tone(380 + Math.random() * 60, 0.05, { type: 'triangle', vol: 0.012 });
      else if (kind === 'dash') noise(0.07, { filter: 'bandpass', f: 900, q: 1.5, vol: 0.06 });
      else if (kind === 'gravel') noise(0.08, { filter: 'highpass', f: 3000, vol: 0.05 });
      else if (kind === 'bridge') tone(150 + Math.random() * 40, 0.12, { type: 'square', vol: 0.025, slide: 110 });
      else tone(260 + Math.random() * 50, 0.06, { type: 'triangle', vol: 0.025 });
    },
    pickup() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.07, delay: i * 0.06 })); },
    drop() { tone(240, 0.2, { type: 'triangle', slide: 120, vol: 0.09 }); noise(0.15, { f: 400, vol: 0.06 }); },
    deny() { tone(200, 0.14, { type: 'square', vol: 0.035, slide: 160 }); tone(160, 0.18, { type: 'square', vol: 0.03, delay: 0.1, slide: 130 }); },
    coin() { tone(1320, 0.12, { type: 'triangle', vol: 0.045 }); tone(1760, 0.18, { type: 'triangle', vol: 0.04, delay: 0.05 }); },
    crack() { noise(0.08, { filter: 'highpass', f: 2500, vol: 0.12 }); noise(0.1, { filter: 'highpass', f: 1800, vol: 0.1, delay: 0.09 }); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', vol: 0.08, delay: i * 0.08 })); tone(1568, 0.6, { type: 'sine', vol: 0.05, delay: 0.32 }); },
    pop() { tone(500, 0.1, { slide: 900, vol: 0.06 }); },
    stir() { tone(330, 0.16, { type: 'sine', vol: 0.06 }); tone(440, 0.22, { type: 'sine', vol: 0.06, delay: 0.14 }); },
    alarm() { tone(660, 0.12, { type: 'square', vol: 0.04 }); tone(880, 0.16, { type: 'square', vol: 0.04, delay: 0.12 }); },
    roar() {
      tone(160, 1.1, { type: 'sawtooth', slide: 55, vol: 0.16, attack: 0.05 });
      tone(118, 1.0, { type: 'square', slide: 45, vol: 0.06, attack: 0.05 });
      noise(1.1, { f: 900, f2: 200, vol: 0.2, attack: 0.05 });
    },
    fire() { noise(0.8, { filter: 'bandpass', f: 700, f2: 300, q: 0.6, vol: 0.16, attack: 0.05 }); },
    windup() { tone(90, 0.55, { type: 'sawtooth', slide: 180, vol: 0.05, attack: 0.1 }); },
    swipe() { noise(0.25, { filter: 'bandpass', f: 400, f2: 1600, vol: 0.18 }); tone(90, 0.3, { slide: 40, vol: 0.18 }); },
    bat() { for (let i = 0; i < 4; i++) tone(2600 + Math.random() * 900, 0.06, { type: 'square', vol: 0.025, delay: i * 0.07, slide: 1900 }); },
    knock() { tone(700, 0.25, { type: 'triangle', slide: 180, vol: 0.08 }); tone(900, 0.2, { type: 'sine', vol: 0.04, delay: 0.12, slide: 400 }); },
    rescue() { tone(600, 0.1, { type: 'triangle', vol: 0.06 }); tone(900, 0.14, { type: 'triangle', vol: 0.06, delay: 0.08 }); },
    lullaby() { [72, 76, 79, 84, 79, 76, 72].forEach((n, i) => tone(mtof(n), 0.6, { type: 'sine', vol: 0.07, delay: i * 0.13, bus: musicIn || sfxBus })); },
    tick() { tone(1000, 0.04, { type: 'square', vol: 0.025 }); },
    dash() { noise(0.18, { filter: 'bandpass', f: 600, f2: 2200, vol: 0.05 }); },
    clear() { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(mtof(n), 0.4, { type: 'triangle', vol: 0.07, delay: i * 0.07 })); },
    fail() { [67, 63, 60, 55].forEach((n, i) => tone(mtof(n), 0.5, { type: 'triangle', vol: 0.07, delay: i * 0.18 })); },
    click() { tone(800, 0.05, { type: 'triangle', vol: 0.04 }); },
    buy() { tone(880, 0.1, { type: 'triangle', vol: 0.06 }); tone(1320, 0.2, { type: 'triangle', vol: 0.06, delay: 0.08 }); },
    star(i) { tone(mtof(76 + i * 4), 0.35, { type: 'triangle', vol: 0.08 }); },
    bell() {
      [88, 91, 96, 91].forEach((n, i) => tone(mtof(n), 1.1, { type: 'sine', vol: 0.06, delay: i * 0.16, bus: musicIn || sfxBus }));
      tone(mtof(100), 1.4, { type: 'triangle', vol: 0.025, delay: 0.64, bus: musicIn || sfxBus });
    },
    gate() {
      noise(1.2, { f: 260, f2: 60, vol: 0.28, attack: 0.04 });
      tone(70, 1.0, { type: 'sawtooth', slide: 35, vol: 0.12, attack: 0.05 });
      noise(0.5, { filter: 'bandpass', f: 900, q: 0.8, vol: 0.08, delay: 0.25 });
    },
    shield() {
      tone(880, 0.25, { type: 'triangle', vol: 0.08, slide: 1320 });
      tone(1320, 0.35, { type: 'sine', vol: 0.05, delay: 0.05 });
      noise(0.2, { filter: 'highpass', f: 4000, vol: 0.05 });
    },
    deliver() { [79, 84, 88].forEach((n, i) => tone(mtof(n), 0.25, { type: 'triangle', vol: 0.08, delay: i * 0.07 })); tone(mtof(91), 0.5, { type: 'sine', vol: 0.05, delay: 0.21 }); },
    goal() { [72, 79, 84].forEach((n, i) => tone(mtof(n), 0.3, { type: 'sine', vol: 0.07, delay: i * 0.1 })); },
  };
  return api;
})();
