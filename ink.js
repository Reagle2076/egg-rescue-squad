/* ============================================================================
   EGG HEIST: FIVE CHAMBERS — Hand-Inked Gouache Storybook Renderer (Route C)
   Pure procedural Canvas2D: zero external bitmaps, locked 60 FPS!
   ============================================================================ */
window.EggInk = (() => {
  const INK = '#211821';
  const FX = { boil: true, offreg: true, hatch: true, paper: true, ripples: true };

  function makeRng(s) {
    let seed = (s | 0) || 1;
    if (seed < 0) seed = -seed;
    return () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  function sampleCubic(p0, p1, p2, p3, steps = 10) {
    const res = [];
    for (let i = 0; i < steps; i++) {
      const t = i / steps, mt = 1 - t;
      res.push([
        mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0],
        mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1]
      ]);
    }
    return res;
  }

  function ovalPts(cx, cy, rx, ry, n = 16, rot = 0) {
    const out = [], cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
      out.push([cx + lx * cr - ly * sr, cy + lx * sr + ly * cr]);
    }
    return out;
  }

  function wobblePts(pts, closed, segLen, amp, rng) {
    const out = [], n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.round(dist / segLen));
      const nx = -(b[1] - a[1]) / (dist || 1), ny = (b[0] - a[0]) / (dist || 1);
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const w = (rng() - 0.5) * 2 * amp;
        out.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + ny * w]);
      }
    }
    if (!closed) out.push(pts[pts.length - 1]);
    return out;
  }

  function stepPolygon(pts, dist) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[(i - 1 + n) % n], c = pts[i], nx = pts[(i + 1) % n];
      let n1x = c[1] - p[1], n1y = -(c[0] - p[0]);
      const l1 = Math.hypot(n1x, n1y) || 1; n1x /= l1; n1y /= l1;
      let n2x = nx[1] - c[1], n2y = -(nx[0] - c[0]);
      const l2 = Math.hypot(n2x, n2y) || 1; n2x /= l2; n2y /= l2;
      let bx = n1x + n2x, by = n1y + n2y;
      const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
      out.push([c[0] + bx * dist, c[1] + by * dist]);
    }
    return out;
  }

  function paintInkShape(g, pts, fillCol, opts = {}) {
    const {
      lineW = 3.6, wobble = 1.4, segLen = 16, offX = 2.4, offY = 2.6,
      shadow = true, hatch = false, hatchDir = 0.72, seed = 101, strokeCol = INK
    } = opts;
    const rng = makeRng(seed);
    const wPts = wobblePts(pts, true, segLen, wobble, rng);
    const ox = FX.offreg ? offX : 0;
    const oy = FX.offreg ? offY : 0;

    g.save();
    if (shadow) {
      g.fillStyle = 'rgba(22, 16, 30, 0.28)';
      g.beginPath();
      wPts.forEach(([x, y], i) => i === 0 ? g.moveTo(x + 5.5, y + 7.5) : g.lineTo(x + 5.5, y + 7.5));
      g.closePath();
      g.fill();
    }

    if (fillCol) {
      g.fillStyle = fillCol;
      g.beginPath();
      wPts.forEach(([x, y], i) => i === 0 ? g.moveTo(x + ox, y + oy) : g.lineTo(x + ox, y + oy));
      g.closePath();
      g.fill();

      if (hatch && FX.hatch) {
        g.save();
        g.clip();
        let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
        for (const [x, y] of wPts) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
        g.strokeStyle = 'rgba(33, 24, 33, 0.20)';
        g.lineWidth = 1.7;
        g.lineCap = 'round';
        const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5;
        const span = Math.max(maxX - minX, maxY - minY);
        for (let h = -span; h < span; h += 11) {
          g.beginPath();
          g.moveTo(cx + h, cy + 6);
          g.lineTo(cx + h + span * 0.55 * Math.cos(hatchDir), cy + 6 + span * 0.55 * Math.sin(hatchDir));
          g.stroke();
        }
        g.restore();
      }
    }

    g.strokeStyle = strokeCol;
    g.lineWidth = lineW;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    wPts.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y));
    g.closePath();
    g.stroke();
    g.restore();
  }

  function inkLine(g, pts, lineW = 3.2, amp = 1.2, col = INK, seed = 77) {
    const rng = makeRng(seed);
    const wPts = wobblePts(pts, false, 12, amp, rng);
    g.save();
    g.strokeStyle = col;
    g.lineWidth = lineW;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    wPts.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y));
    g.stroke();
    g.restore();
  }

  function createPaperCanvas() {
    const pc = document.createElement('canvas');
    pc.width = 256; pc.height = 256;
    const g = pc.getContext('2d');
    const id = g.createImageData(256, 256);
    const rng = makeRng(4242);
    for (let i = 0; i < id.data.length; i += 4) {
      const n = 132 + (rng() - 0.5) * 44;
      id.data[i] = n + 4;
      id.data[i + 1] = n + 2;
      id.data[i + 2] = n - 3;
      id.data[i + 3] = 22;
    }
    g.putImageData(id, 0, 0);
    g.strokeStyle = 'rgba(245, 232, 205, 0.045)';
    for (let y = 0; y < 256; y += 5) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y + (rng() - 0.5) * 2);
      g.stroke();
    }
    return pc;
  }

  const paperCanvas = createPaperCanvas();

  // =========================================================================
  // PRE-BAKE CHAPTER CAVERN BACKDROP (Static watercolor background = 0 jitter!)
  // =========================================================================
  function bakeChapterBackdrop(level) {
    const W = level.world.w, H = level.world.h;
    const bc = document.createElement('canvas');
    bc.width = W; bc.height = H;
    const g = bc.getContext('2d');
    const rng = makeRng(level.seed || 9001);
    const pal = level.palette;

    // 1. Cozy watercolor outer rock margin
    g.fillStyle = pal.outerBg;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 32; i++) {
      const bx = rng() * W, by = rng() * H, br = 120 + rng() * 230;
      const gr = g.createRadialGradient(bx, by, 10, bx, by, br);
      gr.addColorStop(0, i % 2 === 0 ? pal.washA : pal.washB);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
    }

    // 2. Playable Cavern Floor
    paintInkShape(g, level.cavernFloor, pal.floor, {
      lineW: 5.4, wobble: 3.0, offX: 3.5, offY: 3.5, shadow: false, seed: level.seed + 17
    });

    // Subtle interior vignette & floor warmth
    g.save();
    g.beginPath();
    level.cavernFloor.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y));
    g.closePath();
    g.clip();

    // Dry-brush wall edge hatching
    if (FX.hatch) {
      g.strokeStyle = 'rgba(24, 16, 28, 0.28)';
      g.lineWidth = 2.0;
      g.lineCap = 'round';
      for (let i = 0; i < level.cavernFloor.length; i++) {
        const a = level.cavernFloor[i], b = level.cavernFloor[(i + 1) % level.cavernFloor.length];
        const cnt = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 19);
        for (let k = 0; k < cnt; k++) {
          const t = k / Math.max(1, cnt);
          const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
          g.beginPath();
          g.moveTo(x + (rng() - 0.5) * 3, y + (rng() - 0.5) * 3);
          g.lineTo(x + (x < W * 0.5 ? 16 : -16) + (rng() - 0.5) * 5, y + (y < H * 0.5 ? 14 : -14) + (rng() - 0.5) * 5);
          g.stroke();
        }
      }
    }

    // Floor stone slabs
    for (const [idx, slab] of (level.slabs || []).entries()) {
      paintInkShape(g, slab, pal.slab, {
        lineW: 1.8, wobble: 1.9, offX: 2, offY: 2, shadow: false, seed: level.seed + 200 + idx * 19
      });
    }

    // 3. Soft Moss Carpets (Silent zones!)
    for (const [idx, m] of (level.moss || []).entries()) {
      const pts = ovalPts(m.x, m.y, m.rx, m.ry, 16, m.rot || 0);
      paintInkShape(g, pts, '#5E9B76', {
        lineW: 2.8, wobble: 2.8, offX: 2.5, offY: 2.5, shadow: false, seed: level.seed + 310 + idx * 23
      });
      const innerPts = ovalPts(m.x, m.y, m.rx * 0.72, m.ry * 0.68, 12, m.rot || 0);
      paintInkShape(g, innerPts, '#77B88D', {
        lineW: 1.6, wobble: 2.2, offX: 1.5, offY: 1.5, shadow: false, strokeCol: 'rgba(33,24,33,0.45)', seed: level.seed + 333 + idx * 23
      });
      // Tiny grass tuft ticks
      for (let t = 0; t < 6; t++) {
        const ang = (t / 6) * Math.PI * 2 + idx;
        const tx = m.x + Math.cos(ang) * m.rx * 0.45;
        const ty = m.y + Math.sin(ang) * m.ry * 0.42;
        inkLine(g, [[tx - 4, ty + 2], [tx - 1, ty - 5], [tx + 3, ty + 2]], 1.8, 0.4, '#2A4F3B', level.seed + idx * 10 + t);
      }
    }

    // 4. Crunchy Crystal Shard Patches (Loud if walking normally!)
    for (const [idx, cr] of (level.crystals || []).entries()) {
      const pts = ovalPts(cr.x, cr.y, cr.rx, cr.ry, 12, cr.rot || 0);
      paintInkShape(g, pts, 'rgba(136, 98, 186, 0.36)', {
        lineW: 2.2, wobble: 2.4, offX: 2, offY: 2, shadow: false, strokeCol: 'rgba(210, 178, 255, 0.55)', seed: level.seed + 410 + idx * 17
      });
      // Drawn little sharp crystal shards scattered inside
      const shards = 9;
      for (let s = 0; s < shards; s++) {
        const a = (s / shards) * Math.PI * 2 + idx * 0.7;
        const dist = (0.2 + ((s * 37) % 10) * 0.065);
        const sx = cr.x + Math.cos(a) * cr.rx * dist;
        const sy = cr.y + Math.sin(a) * cr.ry * dist;
        const sz = 7 + (s % 3) * 3.5;
        const shardPts = [
          [sx, sy - sz], [sx + sz * 0.65, sy - sz * 0.1],
          [sx + sz * 0.3, sy + sz * 0.7], [sx - sz * 0.55, sy + sz * 0.4]
        ];
        paintInkShape(g, shardPts, s % 2 === 0 ? '#B7F4F6' : '#E7A8FF', {
          lineW: 2.0, wobble: 0.7, offX: 1, offY: 1, shadow: false, seed: level.seed + 450 + idx * 29 + s
        });
      }
    }

    // 5. Golden Treasure Mounds beneath each Dragon
    for (const [dIdx, dr] of level.dragons.entries()) {
      const mx = dr.x, my = dr.y + 28;
      const mrx = dr.moundRx || 168, mry = dr.moundRy || 104;
      paintInkShape(g, ovalPts(mx, my, mrx, mry, 16), '#DFB145', {
        lineW: 3.8, wobble: 2.5, offX: 3.5, offY: 3.5, hatch: true, seed: level.seed + 600 + dIdx * 41
      });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const cx = mx + Math.cos(a) * (mrx * 0.84 + (i % 3) * 10);
        const cy = my + Math.sin(a) * (mry * 0.80 + (i % 3) * 8);
        const cr = 6 + (i % 3) * 2.2;
        paintInkShape(g, ovalPts(cx, cy, cr, cr * 0.86, 8), i % 2 === 0 ? '#F9DC6D' : '#E8B142', {
          lineW: 2.0, wobble: 0.8, offX: 1.2, offY: 1.2, shadow: false, seed: level.seed + 700 + dIdx * 31 + i
        });
      }
    }

    // 6. Royal Runes (Chapter 5 Crown Vault flair)
    if (level.isFinale) {
      g.save();
      g.strokeStyle = 'rgba(249, 217, 92, 0.22)';
      g.lineWidth = 2.6;
      g.setLineDash([12, 10]);
      g.beginPath();
      g.arc(level.dragons[0].x, level.dragons[0].y + 15, 250, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    g.restore(); // end cavern floor clip

    // 7. Cozy Home Nest (Left safe room)
    const homeCream = stepPolygon(level.homeOuter, -24);
    paintInkShape(g, level.homeOuter, '#88A67E', {
      lineW: 4.4, wobble: 2.2, offX: 3, offY: 3, seed: level.seed + 801
    });
    paintInkShape(g, homeCream, '#F5E8CD', {
      lineW: 3.2, wobble: 1.8, offX: 2, offY: 2, shadow: false, seed: level.seed + 821
    });
    g.fillStyle = 'rgba(104, 82, 58, 0.82)';
    g.font = '900 13px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center';
    g.fillText('安全屋 · HOME', level.homeCenter.x, level.homeCenter.y + 84);

    // Subtle decorative edge pebbles
    for (const [idx, r] of (level.decorRocks || []).entries()) {
      paintInkShape(g, ovalPts(r.x, r.y, r.r, r.r * 0.78, 8, idx * 0.6), pal.rock, {
        lineW: 2.8, wobble: 1.5, hatch: true, seed: level.seed + 910 + idx * 13
      });
    }

    return bc;
  }

  // =========================================================================
  // INTERACTIVE COVER BOULDERS (Block Line-of-Sight & Cool Noise!)
  // =========================================================================
  function drawBoulder(g, b, boilFrame, playerHiddenHere, shadowBoost = 1.0) {
    g.save();
    // Cool shadow cover aura
    const sr = b.coverR * shadowBoost;
    const gr = g.createRadialGradient(b.x, b.y + 6, b.r * 0.4, b.x, b.y + 6, sr);
    gr.addColorStop(0, playerHiddenHere ? 'rgba(90, 214, 157, 0.34)' : 'rgba(20, 14, 30, 0.34)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(b.x, b.y + 6, sr, 0, Math.PI * 2); g.fill();

    if (playerHiddenHere) {
      g.strokeStyle = 'rgba(124, 232, 185, 0.78)';
      g.lineWidth = 2.4;
      g.setLineDash([8, 6]);
      g.beginPath(); g.arc(b.x, b.y + 4, sr * 0.88, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }

    // Hand-inked mossy boulder
    const pts = ovalPts(b.x, b.y, b.r, b.r * 0.82, 9, b.rot || 0.2);
    paintInkShape(g, pts, '#6F6784', {
      lineW: 3.4, wobble: 1.8, offX: 2.5, offY: 2.5, hatch: true, seed: b.seed + boilFrame * 3
    });
    // Little mossy cap on boulder
    const cap = ovalPts(b.x - b.r * 0.16, b.y - b.r * 0.3, b.r * 0.56, b.r * 0.32, 8, -0.2);
    paintInkShape(g, cap, '#7CB588', {
      lineW: 2.2, wobble: 1.0, offX: 1.2, offY: 1.2, shadow: false, seed: b.seed + 5
    });
    g.restore();
  }

  // =========================================================================
  // UNSTABLE COIN PILES (Clink if touched without sneaking!)
  // =========================================================================
  function drawCoinPile(g, cp, time, boilFrame) {
    g.save();
    const jitter = cp.clinkTimer > 0 ? Math.sin(time * 42) * 3.5 : 0;
    g.translate(cp.x + jitter, cp.y);
    // Faint warning ring
    g.strokeStyle = cp.clinkTimer > 0 ? 'rgba(245, 106, 121, 0.7)' : 'rgba(249, 217, 92, 0.35)';
    g.lineWidth = 2.0;
    g.setLineDash([6, 6]);
    g.beginPath(); g.arc(0, 0, cp.r, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);

    const coins = [[-12, 5, 9], [10, 6, 9], [0, -6, 10], [-6, 10, 7], [14, -4, 7]];
    coins.forEach(([cx, cy, cr], i) => {
      paintInkShape(g, ovalPts(cx, cy, cr, cr * 0.78, 8), i % 2 === 0 ? '#F9DC6D' : '#E5AE3C', {
        lineW: 2.2, wobble: 0.6, offX: 1, offY: 1, shadow: false, seed: cp.seed + i * 7 + boilFrame
      });
    });
    g.restore();
  }

  // =========================================================================
  // EMBER VENTS (Chapter 3 & 5 rhythmic steam/ember geysers)
  // =========================================================================
  function drawEmberVent(g, v, time, boilFrame) {
    g.save();
    g.translate(v.x, v.y);
    // Base crater
    paintInkShape(g, ovalPts(0, 0, v.r * 0.58, v.r * 0.44, 10), '#4C2E39', {
      lineW: 3.0, wobble: 1.4, shadow: false, seed: v.seed
    });
    paintInkShape(g, ovalPts(0, 2, v.r * 0.34, v.r * 0.24, 8), v.state === 'erupt' ? '#FF9244' : '#B9473D', {
      lineW: 2.0, wobble: 0.8, shadow: false, seed: v.seed + 3
    });

    if (v.state === 'warn') {
      const p = v.phaseProg;
      g.strokeStyle = `rgba(249, 178, 76, ${(0.35 + p * 0.6).toFixed(2)})`;
      g.lineWidth = 3.0;
      g.setLineDash([7, 5]);
      g.beginPath(); g.arc(0, 0, v.r * (0.55 + p * 0.45), 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    } else if (v.state === 'erupt') {
      const pulse = 1 + Math.sin(time * 24) * 0.08;
      const gr = g.createRadialGradient(0, 0, 8, 0, 0, v.r * 1.15 * pulse);
      gr.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
      gr.addColorStop(0.55, 'rgba(245, 106, 86, 0.62)');
      gr.addColorStop(1, 'rgba(245, 106, 86, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, v.r * 1.15 * pulse, 0, Math.PI * 2); g.fill();
      paintInkShape(g, ovalPts(0, -4, v.r * 0.72 * pulse, v.r * 0.62 * pulse, 10), 'rgba(255, 148, 72, 0.78)', {
        lineW: 2.6, wobble: 2.4, shadow: false, seed: v.seed + 11 + boilFrame * 7
      });
    }
    g.restore();
  }

  // =========================================================================
  // 4 SPECIALIZED CANDY ROBOTS (Round / Square / Droplet / Hexagon)
  // =========================================================================
  function drawRobot(g, b, time, boilFrame, opts = {}) {
    const { panic = false, nervous = false, shielded = false } = opts;
    const r = 20;
    let pts = [];
    if (b.shape === 'round') {
      pts = ovalPts(0, 0, r, r * 0.95, 14);
    } else if (b.shape === 'square') {
      pts = [[-19, -18], [0, -20], [19, -18], [20, 0], [19, 18], [0, 20], [-19, 18], [-20, 0]];
    } else if (b.shape === 'droplet') {
      pts = [[0, -25], [11, -11], [19, 2], [19, 12], [12, 20], [0, 22], [-12, 20], [-19, 12], [-19, 2], [-11, -11]];
    } else {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        pts.push([Math.cos(a) * 21.5, Math.sin(a) * 21.5]);
      }
    }

    // Active Flame Shield shimmer on Hexagon bot
    if (b.shape === 'hexagon' && shielded && !b.dizzy) {
      g.save();
      g.strokeStyle = 'rgba(124, 232, 248, 0.82)';
      g.lineWidth = 3.0;
      g.beginPath(); g.arc(0, 0, 27 + Math.sin(time * 5) * 1.6, 0, Math.PI * 2); g.stroke();
      g.restore();
    }

    paintInkShape(g, pts, b.colorHex, {
      lineW: 3.0, wobble: 0.95, segLen: 12, offX: 2.0, offY: 2.0,
      shadow: false, seed: b.seed + boilFrame * 31
    });

    // Role accessory so each shape's specialty reads immediately!
    if (b.shape === 'square') {
      // Tiny golden lifter sweatband!
      paintInkShape(g, [[-18, -13], [18, -13], [18, -7], [-18, -7]], '#F9D95C', {
        lineW: 2.0, wobble: 0.4, offX: 0.6, offY: 0.6, shadow: false, seed: b.seed + 3
      });
    } else if (b.shape === 'droplet') {
      // Tiny lullaby chime bell on top!
      paintInkShape(g, ovalPts(0, -27, 5.2, 5.2, 8), '#F9D95C', {
        lineW: 2.0, wobble: 0.4, shadow: false, seed: b.seed + 5
      });
    } else if (b.shape === 'hexagon') {
      // Subtle shield crest diamond on forehead
      paintInkShape(g, [[0, -17], [5, -12], [0, -7], [-5, -12]], '#B7F4F6', {
        lineW: 1.7, wobble: 0.3, shadow: false, seed: b.seed + 7
      });
    } else if (b.shape === 'round') {
      // Cute bouncy swift leaf-tuft on head
      inkLine(g, [[-1, -19], [-6, -26]], 2.4, 0.4, INK, b.seed + 2);
      inkLine(g, [[1, -19], [6, -25]], 2.4, 0.4, INK, b.seed + 4);
    }

    // Gouache specular stroke
    inkLine(g, [[-10, b.shape === 'droplet' ? -2 : -10], [-4, b.shape === 'droplet' ? -6 : -12]], 3.0, 0.4, 'rgba(255,255,255,0.72)', b.seed + boilFrame);

    // Eyes
    const ey = b.shape === 'droplet' ? 5 : 2;
    if (b.dizzy) {
      // Cute X_X / dizzy swirls!
      for (const ex of [-6.8, 6.8]) {
        paintInkShape(g, ovalPts(ex, ey, 6.0, 6.0, 10), '#FFFFFF', {
          lineW: 2.0, wobble: 0.4, shadow: false, seed: b.seed
        });
        inkLine(g, [[ex - 3, ey - 3], [ex + 3, ey + 3]], 2.0, 0.2, INK, b.seed);
        inkLine(g, [[ex + 3, ey - 3], [ex - 3, ey + 3]], 2.0, 0.2, INK, b.seed + 1);
      }
      // Orbiting yellow dizzy stars!
      for (let k = 0; k < 2; k++) {
        const a = time * 5.2 + k * Math.PI;
        drawMiniStar(g, Math.cos(a) * 16, -24 + Math.sin(a) * 5, 5.5, '#F9D95C', a);
      }
      return;
    }

    const eyeScale = panic ? 1.18 : (nervous ? 1.07 : 1.0);
    const pupR = panic ? 1.9 : 2.45;
    for (const [ex, er] of [[-6.8, 6.0 * eyeScale], [6.8, 5.6 * eyeScale]]) {
      if (b.blinking > 0 && !panic) {
        inkLine(g, [[ex - 4, ey], [ex + 4, ey]], 2.5, 0.4, INK, b.seed);
      } else {
        paintInkShape(g, ovalPts(ex, ey, er, er * 1.04, 10), '#FFFFFF', {
          lineW: 2.1, wobble: 0.45, segLen: 8, offX: 0.5, offY: 0.5, shadow: false, seed: b.seed + boilFrame * 7
        });
        g.fillStyle = INK;
        g.beginPath();
        g.arc(ex + b.lookX * (er - pupR - 0.8), ey + b.lookY * (er - pupR - 0.8), pupR, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Comic sweat drop when nervous or chased!
    if ((panic || nervous) && (b.seed % 2 === 0)) {
      const sy = -18 + Math.sin(time * 10 + b.phase) * 3;
      paintInkShape(g, [[-23, sy - 6], [-29, sy + 2], [-24, sy + 7], [-19, sy + 1]], '#7CE8F8', {
        lineW: 1.9, wobble: 0.4, shadow: false, seed: b.seed + boilFrame
      });
    }
  }

  // =========================================================================
  // DISTINCT HAND-INKED EGGS (Small / Heavy / Lullaby / Shield / Twin / Relic / Boss / Crown)
  // =========================================================================
  function drawEgg(g, egg, time, boilFrame, lifted = false) {
    const rx = egg.rx, ry = egg.ry;
    g.save();
    const pulse = 1 + 0.07 * Math.sin(time * 3.2 + egg.x);
    const gr = g.createRadialGradient(egg.x, egg.y, 6, egg.x, egg.y, rx * 2.1 * pulse);
    gr.addColorStop(0, egg.glow);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(egg.x, egg.y, rx * 2.1 * pulse, 0, Math.PI * 2); g.fill();

    // Ground shadow
    g.fillStyle = 'rgba(22, 16, 30, 0.36)';
    g.beginPath();
    g.ellipse(egg.x + 4, egg.y + ry * 0.82, rx * 0.92, ry * 0.34, 0, 0, Math.PI * 2);
    g.fill();

    g.translate(egg.x, egg.y - (lifted ? 9 : 0));
    g.rotate((egg.wobble || 0) * 0.12);

    const pts = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, ny = Math.sin(a);
      pts.push([Math.cos(a) * rx * (1 + 0.12 * ny), ny * ry]);
    }
    paintInkShape(g, pts, egg.fillCol, {
      lineW: egg.isBoss ? 4.2 : 3.4, wobble: 1.15, segLen: 12,
      offX: 2.4, offY: 2.4, shadow: false, hatch: true, seed: egg.seed + boilFrame * 19
    });

    // Center metallic/colored belt
    paintInkShape(g, [
      [-rx * 1.0, -ry * 0.11], [rx * 1.0, -ry * 0.11],
      [rx * 1.02, ry * 0.17], [-rx * 1.02, ry * 0.17]
    ], egg.bandCol, {
      lineW: 2.6, wobble: 0.8, offX: 1.1, offY: 1.1, shadow: false, seed: egg.seed + 5 + boilFrame * 13
    });

    // Twin band for Twin Eggs
    if (egg.kind === 'twin') {
      paintInkShape(g, [
        [-rx * 0.82, -ry * 0.42], [rx * 0.82, -ry * 0.42],
        [rx * 0.86, -ry * 0.24], [-rx * 0.86, -ry * 0.24]
      ], '#F56A79', {
        lineW: 2.0, wobble: 0.6, shadow: false, seed: egg.seed + 15
      });
    }

    // Center emblem gem
    if (egg.kind === 'relic') {
      drawMiniStar(g, 0, 2, rx * 0.34, '#FFE47A', time * 0.6);
    } else {
      paintInkShape(g, ovalPts(0, 2, rx * 0.24, rx * 0.24, 10), egg.gemCol, {
        lineW: 2.2, wobble: 0.45, shadow: false, seed: egg.seed + 9 + boilFrame
      });
    }

    // Floating royal crown on Crown Egg!
    if (egg.kind === 'crown') {
      const bob = Math.sin(time * 4.2) * 3.5;
      const crownPts = [
        [-22, -ry - 4 + bob], [-26, -ry - 24 + bob], [-10, -ry - 14 + bob],
        [0, -ry - 30 + bob], [10, -ry - 14 + bob], [26, -ry - 24 + bob], [22, -ry - 4 + bob]
      ];
      paintInkShape(g, crownPts, '#FFD95A', {
        lineW: 3.0, wobble: 0.9, offX: 1.5, offY: 1.5, shadow: false, seed: egg.seed + 77 + boilFrame
      });
    }

    // Dry-brush gouache white highlights
    inkLine(g, [[-rx * 0.44, -ry * 0.50], [-rx * 0.28, -ry * 0.18]], 4.6, 0.8, 'rgba(255,253,245,0.88)', egg.seed + boilFrame);
    inkLine(g, [[-rx * 0.48, ry * 0.32], [-rx * 0.36, ry * 0.56]], 3.2, 0.8, 'rgba(255,253,245,0.70)', egg.seed + 3 + boilFrame);

    // Sparkle ticks around Boss / Relic / Crown eggs
    const ticks = egg.isBoss || egg.kind === 'relic' || egg.kind === 'crown'
      ? [-2.5, -1.9, -1.2, -0.5, 0.3, 1.1]
      : [-2.3, -1.8, -0.7, 0.45];
    for (const ang of ticks) {
      const sp = 1 + 0.15 * Math.sin(time * 4.5 + ang * 3);
      inkLine(g, [
        [Math.cos(ang) * rx * 1.18 * sp, Math.sin(ang) * ry * 1.12 * sp],
        [Math.cos(ang) * rx * 1.44 * sp, Math.sin(ang) * ry * 1.35 * sp]
      ], 2.4, 0.45, egg.kind === 'relic' ? '#FFE47A' : '#FFF5D2', egg.seed + boilFrame);
    }

    g.restore();
  }

  // =========================================================================
  // ARTICULATED MULTI-PART HAND-INKED STORYBOOK DRAGON
  // =========================================================================
  function drawDragon(g, dr, time, boilFrame) {
    const c = dr.colors || {
      body: '#7E4D73', tail: '#8A557E', wing: '#9C6590', head: '#955F89',
      belly: '#E8BE82', hornA: '#E8BA5F', hornB: '#F7D272', spine: '#F2C166'
    };
    const sc = dr.scale || 0.58;

    g.save();

    // Hearing / Breath Telemetry under dragon!
    if ((dr.mode === 'sleeping' || dr.mode === 'stirring') && dr.hasBreathCycle) {
      if (dr.breathPhase === 'exhale') {
        // Warm golden-mint snore gust cone (masks player noise!)
        const gustLen = 280 + Math.sin(time * 9) * 24;
        const dir = dr.snoreDir || Math.PI;
        g.save();
        g.translate(dr.x + Math.cos(dir) * 85 * sc, dr.y + Math.sin(dir) * 40 * sc + 16);
        g.rotate(dir);
        const grad = g.createLinearGradient(0, 0, gustLen, 0);
        grad.addColorStop(0, 'rgba(130, 232, 182, 0.34)');
        grad.addColorStop(1, 'rgba(130, 232, 182, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(0, -18);
        g.lineTo(gustLen, -92);
        g.lineTo(gustLen, 92);
        g.lineTo(0, 18);
        g.closePath();
        g.fill();
        // Wavy snore wind ribbons
        for (let k = -1; k <= 1; k++) {
          const offset = ((time * 140 + k * 70) % gustLen);
          g.strokeStyle = 'rgba(220, 255, 234, 0.55)';
          g.lineWidth = 3;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(offset, k * 24 + Math.sin(time * 8 + k) * 6);
          g.lineTo(Math.min(gustLen, offset + 48), k * 34 + Math.cos(time * 8 + k) * 6);
          g.stroke();
        }
        g.restore();
      } else if (dr.breathPhase === 'listen') {
        // Pulsing amber-red acoustic hearing ring (SHHH!)
        const pulse = (time * 0.9) % 1;
        g.save();
        g.strokeStyle = `rgba(249, 217, 92, ${(0.55 * (1 - pulse)).toFixed(2)})`;
        g.lineWidth = 3.2;
        g.setLineDash([12, 10]);
        g.beginPath();
        g.arc(dr.x, dr.y + 10, 120 + pulse * 195, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }

    if (dr.mode === 'sleeping' || dr.mode === 'stirring') {
      const breath = Math.sin(time * 2.0 + (dr.phaseOff || 0));
      const tw = dr.earTwitchTimer > 0
        ? Math.sin(dr.earTwitchTimer * 36) * Math.min(1, dr.earTwitchTimer * 1.5)
        : 0;
      const jitX = dr.mode === 'stirring' ? Math.sin(time * 34) * 2.4 : 0;
      const jitY = dr.mode === 'stirring' ? Math.cos(time * 40) * 1.8 : 0;

      g.translate(dr.x + jitX, dr.y + jitY);
      g.scale(sc, sc);

      // 1. Breathing curled body
      g.save();
      g.scale(1 + breath * 0.026, 1 - breath * 0.02);
      const bodyPts = [
        ...sampleCubic([-215, 35], [-245, -135], [-75, -265], [115, -238], 12),
        ...sampleCubic([115, -238], [285, -212], [345, -40], [295, 120], 12),
        ...sampleCubic([295, 120], [245, 255], [45, 268], [-125, 212], 10),
        ...sampleCubic([-125, 212], [-230, 178], [-255, 105], [-215, 35], 8),
      ];
      paintInkShape(g, bodyPts, c.body, { lineW: 6.0, wobble: 2.1, offX: 5, offY: 5, hatch: true, seed: dr.seed + boilFrame * 17 });

      // Striped belly
      const bellyPts = [
        ...sampleCubic([-125, 88], [-30, 155], [125, 145], [195, 65], 8),
        ...sampleCubic([195, 65], [145, 22], [10, 12], [-125, 88], 8),
      ];
      paintInkShape(g, bellyPts, c.belly, { lineW: 4.5, wobble: 1.8, offX: 3, offY: 3, shadow: false, seed: dr.seed + 5 + boilFrame * 13 });
      for (const [x1, y1, x2, y2] of [[-55, 68, -68, 122], [8, 52, -4, 134], [72, 48, 60, 130], [132, 54, 122, 112]]) {
        inkLine(g, [[x1, y1], [x2, y2]], 3.4, 1.2, 'rgba(33,24,33,0.44)', dr.seed + 10 + boilFrame);
      }

      // Wrapping tail
      const tailPts = [
        ...sampleCubic([270, 58], [305, 188], [175, 272], [10, 260], 10),
        ...sampleCubic([10, 260], [-120, 250], [-235, 218], [-286, 168], 8),
        ...sampleCubic([-286, 168], [-225, 176], [-135, 186], [-15, 188], 8),
        ...sampleCubic([-15, 188], [118, 190], [212, 145], [225, 48], 8),
      ];
      paintInkShape(g, tailPts, c.tail, { lineW: 5.2, wobble: 1.9, offX: 4, offY: 4, shadow: false, seed: dr.seed + 15 + boilFrame * 19 });
      paintInkShape(g, [[-275, 172], [-348, 178], [-302, 138], [-334, 108], [-264, 138]], c.wing, { lineW: 4.6, wobble: 1.5, seed: dr.seed + 20 + boilFrame });

      // Dorsal spines
      for (const [idx, [sx, sy, ang]] of [
        [-65, -206, -0.35], [10, -226, -0.08], [88, -232, 0.18], [162, -216, 0.48],
        [228, -176, 0.85], [278, -112, 1.25], [306, -32, 1.62], [304, 52, 1.98],
        [272, 134, 2.38], [212, 200, 2.75], [132, 240, 3.05], [44, 255, 3.25], [-46, 248, 3.40]
      ].entries()) {
        g.save(); g.translate(sx, sy); g.rotate(ang);
        paintInkShape(g, [[-15, 10], [0, -22], [15, 10]], c.spine, { lineW: 3.6, wobble: 1.0, offX: 2, offY: 2, shadow: false, seed: dr.seed + 30 + idx * 3 + boilFrame });
        g.restore();
      }

      // Hinged Draped Wing Blanket
      g.save();
      g.translate(-10, -90);
      g.rotate(breath * 0.045);
      g.translate(10, 90);
      const wingPts = [
        ...sampleCubic([-20, -108], [85, -185], [218, -195], [298, -115], 8),
        [342, 48],
        ...sampleCubic([342, 48], [272, 32], [222, 48], [178, 86], 5),
        ...sampleCubic([178, 86], [132, 52], [82, 55], [38, 82], 5),
        ...sampleCubic([38, 82], [-18, 28], [-42, -40], [-20, -108], 5),
      ];
      paintInkShape(g, wingPts, c.wing, { lineW: 5.2, wobble: 1.9, offX: 4, offY: 4, hatch: true, seed: dr.seed + 70 + boilFrame * 11 });
      inkLine(g, [[4, -92], [336, 44]], 4.2, 1.4, INK, dr.seed + 72 + boilFrame);
      inkLine(g, [[2, -82], [178, 82]], 3.8, 1.4, INK, dr.seed + 74 + boilFrame);
      inkLine(g, [[-6, -74], [42, 78]], 3.6, 1.4, INK, dr.seed + 76 + boilFrame);
      paintInkShape(g, [[276, -118], [312, -152], [312, -104]], '#FAF0DB', { lineW: 3.6, wobble: 1.0, shadow: false, seed: dr.seed + 78 + boilFrame });
      g.restore();
      g.restore(); // end breathing body

      // Front paw under chin
      paintInkShape(g, ovalPts(-196, 114, 60, 34, 10, -0.18), c.tail, { lineW: 5.0, wobble: 1.6, seed: dr.seed + 80 + boilFrame * 7 });
      for (const [cx, cy] of [[-252, 98], [-254, 118], [-244, 136]]) {
        paintInkShape(g, [[cx, cy - 7], [cx - 24, cy + 1], [cx + 2, cy + 7]], '#FAF0DB', { lineW: 3.4, wobble: 0.9, shadow: false, seed: dr.seed + 85 + boilFrame });
      }

      // Articulated Head + Twitching Ear Flap
      g.save();
      g.translate(-145, 22);
      g.rotate(-0.24 + tw * 0.045 + breath * 0.015);

      const h1 = [...sampleCubic([24, -52], [92, -118], [185, -125], [232, -62], 6), ...sampleCubic([232, -62], [172, -82], [105, -62], [54, -22], 6)];
      const h2 = [...sampleCubic([2, -66], [58, -148], [152, -168], [212, -118], 6), ...sampleCubic([212, -118], [148, -125], [82, -96], [36, -42], 6)];
      paintInkShape(g, h1, c.hornA, { lineW: 4.6, wobble: 1.4, seed: dr.seed + 90 + boilFrame });
      paintInkShape(g, h2, c.hornB, { lineW: 4.6, wobble: 1.4, seed: dr.seed + 92 + boilFrame });

      // Elder Dragon Crown!
      if (dr.isElder) {
        paintInkShape(g, [[-26, -68], [-38, -128], [-6, -98], [18, -142], [44, -96], [76, -124], [58, -62]], '#FFD859', {
          lineW: 4.4, wobble: 1.2, shadow: false, seed: dr.seed + 99 + boilFrame
        });
      }

      // Hinged Ear Flap
      g.save();
      g.translate(44, -14);
      const earPerk = dr.earTwitchTimer > 0 ? 0.36 : (dr.breathPhase === 'listen' ? 0.24 : 0);
      g.rotate(tw * 0.58 - earPerk);
      paintInkShape(g, [[-6, -8], [76, -34], [30, 26]], (dr.earTwitchTimer > 0 || dr.breathPhase === 'listen') ? '#F9D95C' : c.wing, {
        lineW: 4.6, wobble: 1.3, shadow: false, seed: dr.seed + 96 + boilFrame
      });
      if (dr.earTwitchTimer > 0 || dr.breathPhase === 'listen') {
        const ea = dr.earTwitchTimer > 0 ? Math.min(1, dr.earTwitchTimer * 1.5) : 0.72;
        g.strokeStyle = `rgba(255, 226, 112, ${ea.toFixed(2)})`;
        g.lineWidth = 5.5; g.lineCap = 'round';
        for (let k = 0; k < 2; k++) {
          const rr = 22 + k * 18 + Math.abs(tw) * 9;
          g.beginPath(); g.arc(62, -32, rr, -0.95, 0.25); g.stroke();
        }
      }
      g.restore();

      const headPts = [
        ...sampleCubic([64, -46], [22, -76], [-48, -66], [-108, -26], 8),
        ...sampleCubic([-108, -26], [-158, 6], [-182, 34], [-168, 68], 6),
        ...sampleCubic([-168, 68], [-150, 98], [-94, 96], [-34, 78], 6),
        ...sampleCubic([-34, 78], [28, 60], [78, 24], [64, -46], 6),
      ];
      paintInkShape(g, headPts, c.head, { lineW: 5.6, wobble: 1.9, offX: 4, offY: 4, seed: dr.seed + 100 + boilFrame * 7 });

      g.fillStyle = 'rgba(245, 118, 134, 0.34)';
      g.beginPath(); g.ellipse(-55, 38, 24, 14, -0.15, 0, Math.PI * 2); g.fill();
      paintInkShape(g, [[-54, -28], [16, -44], [24, -24], [-42, -8]], c.hornB, { lineW: 3.2, wobble: 1.0, shadow: false, seed: dr.seed + 104 + boilFrame });

      if (dr.mode === 'stirring') {
        paintInkShape(g, ovalPts(-14, 10, 26, 13, 10, -0.08), '#FFD447', { lineW: 4.0, wobble: 0.8, shadow: false, seed: dr.seed + 108 + boilFrame });
        g.fillStyle = INK;
        g.beginPath(); g.ellipse(-18, 10, 5.5, 11, 0, 0, Math.PI * 2); g.fill();
      } else {
        inkLine(g, [[-48, 4], [-14, 18], [18, 0]], 6.0, 1.2, INK, dr.seed + 110 + boilFrame);
      }
      inkLine(g, [[-146, 66], [-88, 74], [-36, 54]], 3.8, 1.2, INK, dr.seed + 112 + boilFrame);
      inkLine(g, [[-146, 36], [-140, 32]], 5.5, 0.7, INK, dr.seed + 114 + boilFrame);

      if (breath > 0.25 && dr.mode === 'sleeping') {
        const puffS = 0.6 + breath * 0.5;
        paintInkShape(g, ovalPts(-166, 56, 12 * puffS, 9 * puffS, 8), '#F79A4A', { lineW: 2.8, wobble: 0.8, shadow: false, seed: dr.seed + 116 + boilFrame });
      }
      g.restore();
    } else {
      // AWAKE & CHASING / RETURNING / BONKED AT DOOR!
      const flap = Math.sin(time * (dr.bonkedTimer > 0 ? 5 : 16));
      const lunge = Math.sin(time * 12);
      const slowed = dr.lullabySlowTimer > 0;
      g.translate(dr.x, dr.y + (dr.bonkedTimer > 0 ? 0 : lunge * 5));
      g.scale(dr.facing < 0 ? sc : -sc, sc);
      g.rotate(dr.bonkedTimer > 0 ? 0.15 : lunge * 0.05);

      const sw = Math.sin(time * 11) * 30;
      const cTail = [
        [70, -10], [185, -25 + sw * 0.4], [285, 10 + sw], [350, -15 + sw * 1.2],
        [295, 55 + sw * 0.8], [185, 42 + sw * 0.3], [70, 58]
      ];
      paintInkShape(g, cTail, c.tail, { lineW: 5.5, wobble: 1.9, offX: 4, offY: 4, seed: dr.seed + 140 + boilFrame });

      for (const side of [-1, 1]) {
        g.save();
        g.translate(22, side * 32);
        g.rotate(side * (0.25 + flap * 0.38));
        const wPts = [[0, 0], [88, side * 142], [188, side * 125], [132, side * 66], [96, side * 96], [42, side * 42]];
        paintInkShape(g, wPts, c.wing, { lineW: 5.2, wobble: 1.9, hatch: true, seed: dr.seed + 145 + side * 3 + boilFrame });
        inkLine(g, [[6, side * 6], [178, side * 120]], 4.0, 1.3, INK, dr.seed + 149 + boilFrame);
        g.restore();
      }

      paintInkShape(g, ovalPts(20, 14, 118, 72, 14, 0.08), c.body, { lineW: 5.8, wobble: 2.0, hatch: true, seed: dr.seed + 152 + boilFrame });
      paintInkShape(g, ovalPts(10, 32, 76, 36, 12, 0.06), c.belly, { lineW: 4.0, wobble: 1.4, shadow: false, seed: dr.seed + 155 + boilFrame });

      for (const [idx, side] of [-1, 1].entries()) {
        const reach = Math.sin(time * 14 + idx * Math.PI) * 18;
        const px = -92 + reach, py = 36 + side * 48;
        paintInkShape(g, ovalPts(px, py, 38, 22, 10, side * 0.2), c.tail, { lineW: 4.6, wobble: 1.3, seed: dr.seed + 160 + idx + boilFrame });
        for (const co of [-10, 0, 10]) {
          paintInkShape(g, [[px - 32, py + co - 4], [px - 52, py + co], [px - 32, py + co + 4]], '#FAF0DB', { lineW: 3.0, wobble: 0.8, shadow: false, seed: dr.seed + 164 + boilFrame });
        }
      }

      g.save();
      g.translate(-108, -12);
      g.save();
      g.rotate(-0.18 - Math.abs(lunge) * 0.14);
      paintInkShape(g, [[20, 22], [-96, 54], [-72, 78], [26, 48]], c.body, { lineW: 5.0, wobble: 1.4, seed: dr.seed + 170 + boilFrame });
      paintInkShape(g, [[-12, 22], [-86, 48], [-82, 18]], '#C93848', { lineW: 3.4, wobble: 1.0, shadow: false, seed: dr.seed + 172 + boilFrame });
      g.restore();

      paintInkShape(g, [[22, -32], [86, -95], [150, -86], [76, -50], [38, -16]], c.hornB, { lineW: 4.6, wobble: 1.4, seed: dr.seed + 174 + boilFrame });
      paintInkShape(g, [[4, -42], [58, -118], [126, -122], [58, -74], [24, -28]], c.hornA, { lineW: 4.6, wobble: 1.4, seed: dr.seed + 176 + boilFrame });

      if (dr.isElder) {
        paintInkShape(g, [[-36, -54], [-48, -110], [-14, -84], [8, -124], [32, -82], [62, -106], [46, -50]], '#FFD859', {
          lineW: 4.4, wobble: 1.2, shadow: false, seed: dr.seed + 199 + boilFrame
        });
      }

      paintInkShape(g, [[-116, -4], [-56, -56], [42, -52], [52, 18], [-104, 24]], c.head, { lineW: 5.6, wobble: 1.7, seed: dr.seed + 178 + boilFrame });
      paintInkShape(g, [[-98, 22], [-88, 42], [-78, 22]], '#FAF0DB', { lineW: 3.0, wobble: 0.7, shadow: false, seed: dr.seed + 180 + boilFrame });
      paintInkShape(g, [[-64, 22], [-56, 38], [-48, 22]], '#FAF0DB', { lineW: 3.0, wobble: 0.7, shadow: false, seed: dr.seed + 181 + boilFrame });

      if (dr.bonkedTimer > 0) {
        // Comical dizzy eyes after bumping Home Door!
        paintInkShape(g, ovalPts(-34, -14, 22, 18, 10), '#FFFFFF', { lineW: 3.6, wobble: 0.8, shadow: false, seed: dr.seed + 182 });
        inkLine(g, [[-44, -22], [-24, -6]], 4.0, 0.5, INK, dr.seed + 183);
        inkLine(g, [[-24, -22], [-44, -6]], 4.0, 0.5, INK, dr.seed + 184);
        for (let k = 0; k < 3; k++) {
          const a = time * 4 + (k * Math.PI * 2) / 3;
          drawMiniStar(g, -40 + Math.cos(a) * 48, -75 + Math.sin(a) * 16, 12, '#F9D95C', a);
        }
      } else {
        paintInkShape(g, ovalPts(-34, -14, 20, 14, 10, 0.25), slowed ? '#7CE8F8' : '#FFD447', { lineW: 3.8, wobble: 0.8, shadow: false, seed: dr.seed + 182 + boilFrame });
        g.fillStyle = slowed ? '#214A6B' : '#D92638';
        g.beginPath(); g.ellipse(-40, -14, 5, 10, 0.1, 0, Math.PI * 2); g.fill();
        paintInkShape(g, [[-66, -38], [6, -18], [-4, -40], [-60, -50]], c.hornB, { lineW: 3.4, wobble: 1.0, shadow: false, seed: dr.seed + 184 + boilFrame });
      }
      g.restore();

      // Lullaby chime soothing notes around slowed dragon
      if (slowed) {
        g.save();
        g.strokeStyle = 'rgba(124, 232, 248, 0.85)';
        g.lineWidth = 4;
        g.setLineDash([12, 10]);
        g.beginPath(); g.arc(0, 0, 185, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
    g.restore();
  }

  // =========================================================================
  // SLEEPY WHELP SENTRY (Patrolling Mini Dragon with Vision Cone!)
  // =========================================================================
  function drawWhelp(g, w, time, boilFrame) {
    g.save();
    // Hand-inked vision cone!
    const alert = w.alertTimer > 0;
    const coneLen = w.visionRange || 165;
    const halfA = w.visionHalfAngle || 0.44;
    g.save();
    g.translate(w.x, w.y);
    g.rotate(w.angle);
    const cg = g.createRadialGradient(0, 0, 12, 0, 0, coneLen);
    cg.addColorStop(0, alert ? 'rgba(245, 92, 102, 0.48)' : 'rgba(249, 217, 92, 0.30)');
    cg.addColorStop(1, 'rgba(249, 217, 92, 0)');
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, coneLen, -halfA, halfA);
    g.closePath();
    g.fill();

    g.strokeStyle = alert ? 'rgba(245, 92, 102, 0.85)' : 'rgba(249, 217, 92, 0.52)';
    g.lineWidth = 2.0;
    g.setLineDash([7, 6]);
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, coneLen, -halfA, halfA);
    g.closePath();
    g.stroke();
    g.restore();

    // Cute waddling whelp body
    const hop = Math.abs(Math.sin(time * 9 + w.seed)) * 4;
    const flip = Math.cos(w.angle) < 0 ? -1 : 1;
    g.fillStyle = 'rgba(22, 16, 30, 0.34)';
    g.beginPath(); g.ellipse(w.x + 2, w.y + 15, 19, 9, 0, 0, Math.PI * 2); g.fill();

    g.translate(w.x, w.y - hop);
    g.scale(flip, 1);

    // Little flapping wing
    const wf = Math.sin(time * 14 + w.seed) * 0.28;
    g.save(); g.translate(-4, -4); g.rotate(-0.4 + wf);
    paintInkShape(g, [[0, 0], [-18, -14], [-12, 6]], '#C477A8', { lineW: 2.4, wobble: 0.7, shadow: false, seed: w.seed + boilFrame });
    g.restore();

    // Plump oval body
    paintInkShape(g, ovalPts(0, 0, 19, 15, 12), alert ? '#E86274' : '#AA6294', {
      lineW: 3.0, wobble: 0.9, offX: 1.8, offY: 1.8, shadow: false, seed: w.seed + 3 + boilFrame * 7
    });
    // Mini golden horns
    paintInkShape(g, [[-4, -13], [-10, -24], [2, -16]], '#F7D272', { lineW: 2.0, wobble: 0.5, shadow: false, seed: w.seed + 5 });
    paintInkShape(g, [[4, -13], [10, -24], [12, -13]], '#F7D272', { lineW: 2.0, wobble: 0.5, shadow: false, seed: w.seed + 6 });
    // Big curious eye
    paintInkShape(g, ovalPts(8, -2, 6.2, 6.5, 10), '#FFE169', { lineW: 2.1, wobble: 0.4, shadow: false, seed: w.seed + 9 });
    g.fillStyle = INK;
    g.beginPath(); g.arc(10, -2, 2.6, 0, Math.PI * 2); g.fill();

    // Alert "!" badge
    if (alert) {
      g.scale(flip, 1);
      paintInkShape(g, ovalPts(0, -34, 12, 12, 10), '#F25C66', { lineW: 2.4, wobble: 0.6, shadow: false, seed: w.seed + 19 });
      g.fillStyle = '#FFF9EB';
      g.font = '900 16px "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.fillText('!', 0, -28);
    }

    g.restore();
  }

  // =========================================================================
  // ADORABLE NEWLY HATCHED BABY PURPLE DRAGON (Finale Reward!)
  // =========================================================================
  function drawBabyDragon(g, x, y, time, boilFrame, scale = 1.0) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    const hop = Math.abs(Math.sin(time * 7)) * 7;
    g.fillStyle = 'rgba(22, 16, 30, 0.30)';
    g.beginPath(); g.ellipse(2, 18, 22, 10, 0, 0, Math.PI * 2); g.fill();
    g.translate(0, -hop);

    // Tiny happy wings
    const flap = Math.sin(time * 16) * 0.35;
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * 14, -4); g.rotate(s * (0.3 + flap));
      paintInkShape(g, [[0, 0], [s * 20, -14], [s * 14, 8]], '#C482B2', { lineW: 2.6, wobble: 0.7, shadow: false, seed: 301 + s + boilFrame });
      g.restore();
    }
    // Chubby round purple body + gold belly
    paintInkShape(g, ovalPts(0, 0, 24, 21, 14), '#9C6291', { lineW: 3.4, wobble: 1.0, offX: 2, offY: 2, shadow: false, seed: 310 + boilFrame });
    paintInkShape(g, ovalPts(0, 8, 14, 10, 10), '#F5D08A', { lineW: 2.2, wobble: 0.6, shadow: false, seed: 312 });
    // Mini royal crown!
    paintInkShape(g, [[-11, -18], [-14, -30], [-4, -23], [0, -34], [4, -23], [14, -30], [11, -18]], '#FFD859', { lineW: 2.4, wobble: 0.6, shadow: false, seed: 315 });
    // Big sparkling happy eyes
    for (const ex of [-8, 8]) {
      paintInkShape(g, ovalPts(ex, -2, 6.2, 6.8, 10), '#FFFFFF', { lineW: 2.0, wobble: 0.4, shadow: false, seed: 320 });
      g.fillStyle = INK;
      g.beginPath(); g.arc(ex, -2, 3.0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.arc(ex - 1.2, -3.5, 1.2, 0, Math.PI * 2); g.fill();
    }
    // Rosy cheeks + happy smile
    g.fillStyle = 'rgba(245, 106, 121, 0.45)';
    g.beginPath(); g.ellipse(-14, 4, 4, 2.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(14, 4, 4, 2.5, 0, 0, Math.PI * 2); g.fill();
    inkLine(g, [[-4, 5], [0, 8], [4, 5]], 2.2, 0.3, INK, 325);
    g.restore();
  }

  function drawMiniStar(g, cx, cy, r, col, rot) {
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.46;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    paintInkShape(g, pts, col, { lineW: 1.9, wobble: 0.45, shadow: false, seed: 55 });
    g.restore();
  }

  function drawHomeBeacon(g, homeCenter, homeDoor, carrying, time, boilFrame, sealed = false) {
    const pulse = 0.5 + 0.5 * Math.sin(time * (carrying ? 5.6 : 2.6));
    g.save();
    const ringR = 52 + pulse * (carrying ? 8 : 3.5);
    const rg = g.createRadialGradient(homeCenter.x, homeCenter.y, 14, homeCenter.x, homeCenter.y, ringR + 24);
    rg.addColorStop(0, carrying ? 'rgba(90, 214, 157, 0.32)' : 'rgba(249, 217, 92, 0.20)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(homeCenter.x, homeCenter.y, ringR + 24, 0, Math.PI * 2); g.fill();

    g.strokeStyle = carrying ? '#3DB87F' : '#C99838';
    g.lineWidth = carrying ? 3.4 : 2.4;
    g.setLineDash([11, 7]);
    g.lineDashOffset = -time * (carrying ? 28 : 12);
    g.beginPath(); g.arc(homeCenter.x, homeCenter.y, ringR, 0, Math.PI * 2); g.stroke();
    g.restore();

    if (sealed) {
      // Golden barrier across doorway during finale celebration!
      g.save();
      paintInkShape(g, [
        [homeDoor.x - 10, homeDoor.y - 82], [homeDoor.x + 12, homeDoor.y - 82],
        [homeDoor.x + 12, homeDoor.y + 82], [homeDoor.x - 10, homeDoor.y + 82]
      ], '#F9D95C', { lineW: 3.8, wobble: 1.2, shadow: true, seed: 999 + boilFrame });
      g.restore();
      return;
    }

    g.save();
    const bobX = Math.sin(time * (carrying ? 6.2 : 3.2)) * (carrying ? 9 : 5.5);
    const ax = homeDoor.x + 14 - bobX, ay = homeDoor.y;
    const ag = g.createRadialGradient(ax, ay, 4, ax, ay, carrying ? 46 : 30);
    ag.addColorStop(0, carrying ? 'rgba(90, 214, 157, 0.54)' : 'rgba(249, 217, 92, 0.36)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ag;
    g.beginPath(); g.arc(ax, ay, carrying ? 46 : 30, 0, Math.PI * 2); g.fill();

    const arrowCol = carrying ? '#6CE8B0' : '#F9D95C';
    g.translate(ax, ay);
    paintInkShape(g, [[-16, 0], [5, -15], [11, -9], [-2, 0], [11, 9], [5, 15]], arrowCol, {
      lineW: 3.0, wobble: 0.9, offX: 2, offY: 2, seed: 33 + boilFrame * 7
    });
    if (carrying) {
      g.translate(18, 0);
      g.globalAlpha = 0.72 + pulse * 0.25;
      paintInkShape(g, [[-14, 0], [4, -12], [9, -7], [-2, 0], [9, 7], [4, 12]], arrowCol, {
        lineW: 2.6, wobble: 0.8, offX: 1.4, offY: 1.4, shadow: false, seed: 39 + boilFrame * 7
      });
    }
    g.restore();
  }

  return {
    INK, FX, paperCanvas,
    makeRng, ovalPts, stepPolygon, paintInkShape, inkLine,
    bakeChapterBackdrop, drawBoulder, drawCoinPile, drawEmberVent,
    drawRobot, drawEgg, drawDragon, drawWhelp, drawBabyDragon,
    drawMiniStar, drawHomeBeacon
  };
})();
