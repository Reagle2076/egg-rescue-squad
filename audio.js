/* ============================================================================
   EGG HEIST: FIVE CHAMBERS — Procedural Storybook Web Audio Engine
   Works offline with zero external audio files.
   ============================================================================ */
window.EggAudio = (() => {
  let ctx = null;
  let enabled = true;
  let chasePulseTimer = 0;
  let chaseBeat = 0;

  function init() {
    if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function setEnabled(v) {
    enabled = !!v;
  }
  function isEnabled() {
    return enabled;
  }

  function tone(freq, dur, type = 'sine', vol = 0.08, slideTo = null, delay = 0) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.02, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function noiseBurst(dur, vol = 0.05, filterFreq = 900, delay = 0) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function playStep(stance, terrain = 'stone') {
    if (!enabled || !ctx) return;
    if (terrain === 'moss') {
      tone(150, 0.045, 'sine', 0.018, 120);
      return;
    }
    if (terrain === 'crystal') {
      if (stance === 'sneak') {
        tone(980 + Math.random() * 180, 0.045, 'triangle', 0.024, 1320);
      } else {
        tone(1180 + Math.random() * 260, 0.08, 'triangle', 0.065, 1780);
        tone(760 + Math.random() * 140, 0.09, 'sawtooth', 0.03, 520, 0.015);
        noiseBurst(0.09, 0.045, 2400);
      }
      return;
    }
    if (stance === 'sneak') {
      tone(340 + Math.random() * 40, 0.04, 'sine', 0.02, 290);
    } else if (stance === 'dash') {
      tone(235 + Math.random() * 35, 0.075, 'triangle', 0.06, 155);
      noiseBurst(0.055, 0.032, 700);
    } else {
      tone(265 + Math.random() * 30, 0.05, 'sine', 0.04, 195);
    }
  }

  function playCoinClink() {
    tone(1480, 0.14, 'triangle', 0.075, 1620, 0);
    tone(1980, 0.16, 'sine', 0.06, 2120, 0.055);
    tone(1680, 0.18, 'triangle', 0.05, 1520, 0.11);
  }

  function playEarTwitch() {
    tone(160, 0.2, 'triangle', 0.11, 115);
    tone(660, 0.16, 'sine', 0.055, 840, 0.09);
  }

  function playWhelpChirp() {
    tone(620, 0.1, 'triangle', 0.085, 980, 0);
    tone(860, 0.14, 'triangle', 0.08, 1280, 0.09);
  }

  function playSnore(exhale) {
    if (exhale) {
      noiseBurst(0.65, 0.038, 320);
      tone(92, 0.55, 'triangle', 0.032, 68);
    } else {
      tone(125, 0.28, 'sine', 0.02, 155);
    }
  }

  function playRoar(intense = false) {
    const mult = intense ? 1.25 : 1.0;
    tone(132, 0.62, 'sawtooth', 0.13 * mult, 48);
    tone(188, 0.54, 'triangle', 0.1 * mult, 64, 0.03);
    noiseBurst(0.5, 0.09 * mult, 460, 0.02);
  }

  function playPickup(heavy = false) {
    if (heavy) {
      tone(330, 0.12, 'triangle', 0.09, 440, 0);
      tone(440, 0.16, 'triangle', 0.09, 587, 0.08);
    } else {
      tone(440, 0.14, 'triangle', 0.085, 660);
    }
  }

  function playDrop() {
    tone(310, 0.12, 'triangle', 0.075, 185);
  }

  function playTooHeavy() {
    tone(195, 0.13, 'triangle', 0.08, 145, 0);
    tone(155, 0.14, 'triangle', 0.07, 125, 0.09);
  }

  function playLullaby() {
    const notes = [523.25, 659.25, 783.99, 987.77, 783.99];
    notes.forEach((f, i) => tone(f, 0.34, 'sine', 0.075, null, i * 0.09));
  }

  function playShieldBlock() {
    tone(480, 0.16, 'triangle', 0.095, 880, 0);
    tone(920, 0.22, 'sine', 0.07, 680, 0.06);
  }

  function playBonk() {
    tone(220, 0.25, 'sawtooth', 0.11, 82);
    noiseBurst(0.18, 0.08, 520);
  }

  function playRescue() {
    tone(523, 0.12, 'triangle', 0.08, 659, 0);
    tone(784, 0.18, 'triangle', 0.09, 1046, 0.08);
  }

  function playDash() {
    noiseBurst(0.11, 0.045, 1100);
    tone(320, 0.12, 'sine', 0.055, 520);
  }

  function playHatchFanfare(isBoss = false) {
    const seq = isBoss
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    seq.forEach((f, i) => tone(f, 0.3, 'triangle', 0.105, null, i * 0.085));
  }

  function playRelicFanfare() {
    const seq = [440, 554.37, 659.25, 880];
    seq.forEach((f, i) => tone(f, 0.32, 'sine', 0.09, null, i * 0.09));
  }

  function playVictoryTheme() {
    const seq = [
      [523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.38],
      [987.77, 0.56], [1046.5, 0.72], [1318.5, 0.92]
    ];
    seq.forEach(([f, d]) => tone(f, 0.42, 'triangle', 0.1, null, d));
  }

  function playDoorSlam() {
    tone(110, 0.3, 'sawtooth', 0.13, 42);
    noiseBurst(0.22, 0.11, 360);
  }

  function playUiClick() {
    tone(520, 0.06, 'triangle', 0.05, 620);
  }

  function updateChasePulse(dt, active, intense = false) {
    if (!active || !enabled || !ctx) {
      chasePulseTimer = 0;
      return;
    }
    chasePulseTimer -= dt;
    if (chasePulseTimer <= 0) {
      chasePulseTimer = intense ? 0.24 : 0.34;
      const f = chaseBeat % 2 === 0 ? (intense ? 110 : 96) : (intense ? 146 : 124);
      tone(f, 0.12, 'triangle', intense ? 0.065 : 0.048, f * 0.75);
      if (intense && chaseBeat % 4 === 2) {
        tone(293.66, 0.09, 'sine', 0.032, 261.6);
      }
      chaseBeat++;
    }
  }

  return {
    init, setEnabled, isEnabled,
    playStep, playCoinClink, playEarTwitch, playWhelpChirp,
    playSnore, playRoar, playPickup, playDrop, playTooHeavy,
    playLullaby, playShieldBlock, playBonk, playRescue, playDash,
    playHatchFanfare, playRelicFanfare, playVictoryTheme, playDoorSlam,
    playUiClick, updateChasePulse
  };
})();
