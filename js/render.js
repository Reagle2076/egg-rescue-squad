'use strict';
// =============================================================
// 蛋蛋大盗 · 画面：剪纸洞穴风格
// =============================================================
const Render = (() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap');
  const mctx = mini.getContext('2d');
  let dpr = 1, W = 0, H = 0, scale = 1, viewX = 0, viewY = 0;
  let bg = null, vignette = null, miniBg = null;
  const CORNER_R = 100;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    scale = clamp(Math.min(W / 1380, H / 820), 0.42, 1.7);
    // 暗角
    vignette = document.createElement('canvas');
    vignette.width = Math.max(1, W); vignette.height = Math.max(1, H);
    const v = vignette.getContext('2d');
    const gr = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    gr.addColorStop(0, 'rgba(12,8,16,0)');
    gr.addColorStop(1, 'rgba(12,8,16,0.72)');
    v.fillStyle = gr; v.fillRect(0, 0, W, H);
  }
  window.addEventListener('resize', resize);
  resize();

  function screenToWorld(sx, sy) { return { x: viewX + sx / scale, y: viewY + sy / scale }; }

  // ---------------- 背景预渲染 ----------------
  function perimeter(w, h, inset, R, n) {
    // 圆角矩形周长上均匀取点，附带外法线
    const x0 = inset, y0 = inset, x1 = w - inset, y1 = h - inset;
    const r = Math.min(R, (x1 - x0) / 2, (y1 - y0) / 2);
    const segs = [];
    const sw = x1 - x0 - 2 * r, sh = y1 - y0 - 2 * r, arc = Math.PI * r / 2;
    segs.push(['l', x0 + r, y0, 1, 0, sw, 0, -1]);
    segs.push(['a', x1 - r, y0 + r, -Math.PI / 2, arc]);
    segs.push(['l', x1, y0 + r, 0, 1, sh, 1, 0]);
    segs.push(['a', x1 - r, y1 - r, 0, arc]);
    segs.push(['l', x1 - r, y1, -1, 0, sw, 0, 1]);
    segs.push(['a', x0 + r, y1 - r, Math.PI / 2, arc]);
    segs.push(['l', x0, y1 - r, 0, -1, sh, -1, 0]);
    segs.push(['a', x0 + r, y0 + r, Math.PI, arc]);
    const lens = segs.map(s => s[0] === 'l' ? s[5] : s[4]);
    const total = lens.reduce((a, b) => a + b, 0);
    const pts = [];
    for (let i = 0; i < n; i++) {
      let s = i / n * total, k = 0;
      while (s > lens[k]) { s -= lens[k]; k++; }
      const g = segs[k];
      if (g[0] === 'l') pts.push({ x: g[1] + g[3] * s, y: g[2] + g[4] * s, nx: g[6], ny: g[7] });
      else { const a = g[3] + s / r; pts.push({ x: g[1] + Math.cos(a) * r, y: g[2] + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }); }
    }
    return pts;
  }
  function blobPoly(rr, x, y, rad, n = 22, amp = 0.12) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, k = 1 + (rr() * 2 - 1) * amp;
      pts.push([x + Math.cos(a) * rad * k, y + Math.sin(a) * rad * k * 0.9]);
    }
    return pts;
  }
  function rectBlob(rr, z, amp = 10) {
    const pts = [], n = 8;
    const add = (x, y) => pts.push([x + (rr() * 2 - 1) * amp, y + (rr() * 2 - 1) * amp]);
    for (let i = 0; i < n; i++) add(z.x + z.w * i / n, z.y);
    for (let i = 0; i < n; i++) add(z.x + z.w, z.y + z.h * i / n);
    for (let i = 0; i < n; i++) add(z.x + z.w - z.w * i / n, z.y + z.h);
    for (let i = 0; i < n; i++) add(z.x, z.y + z.h - z.h * i / n);
    return pts;
  }
  function path(g, pts) {
    g.beginPath();
    pts.forEach((p, i) => { const x = p.x ?? p[0], y = p.y ?? p[1]; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath();
  }
  function smoothPath(g, pts) {
    const P = pts.map(p => [p.x ?? p[0], p.y ?? p[1]]);
    const n = P.length;
    g.beginPath();
    const m0 = [(P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2];
    g.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n];
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    g.closePath();
  }

  function drawPaperRock(g, x, y, r, rr) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath(); g.ellipse(x + 6, y + r * 0.45, r * 1.05, r * 0.45, 0, 0, TAU); g.fill();
    const cols = ['#4c4549', '#625a5e', '#7a7174', '#908688'];
    for (let k = 0; k < 4; k++) {
      const rad = r * (1 - k * 0.2), oy = -k * r * 0.18, rot = rr() * TAU, sides = 6 + (rr() * 2 | 0);
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = rot + i / sides * TAU, q = rad * (0.85 + rr() * 0.2);
        pts.push([x + Math.cos(a) * q, y + oy + Math.sin(a) * q * 0.7]);
      }
      g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
      g.fillStyle = cols[k]; path(g, pts); g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(30,24,28,0.6)'; g.lineWidth = 1.5; g.stroke();
    }
    g.restore();
  }

  function drawRockWall(g, b, rr) {
    const [x, y, w, h] = b;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    g.fillStyle = '#3e373b';
    g.beginPath(); g.roundRect(x - 4, y - 4, w + 8, h + 8, 10); g.fill();
    g.restore();
    // 沿着墙堆满剪纸石块
    const long = Math.max(w, h), n = Math.max(2, Math.round(long / 26));
    const cols = ['#5d5559', '#6f676a', '#857c7d', '#4c4549'];
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const cx = w >= h ? x + t * w : x + w / 2 + (rr() - 0.5) * w * 0.3;
      const cy = w >= h ? y + h / 2 + (rr() - 0.5) * h * 0.3 : y + t * h;
      const r = Math.min(w, h) * (0.55 + rr() * 0.25) + 6;
      const pts = [];
      const sides = 6 + (rr() * 2 | 0), rot = rr() * TAU;
      for (let i = 0; i < sides; i++) { const a = rot + i / sides * TAU, q = r * (0.85 + rr() * 0.2); pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.8]); }
      g.fillStyle = cols[k % 4]; path(g, pts); g.fill();
      g.strokeStyle = 'rgba(30,24,28,0.6)'; g.lineWidth = 1.5; g.stroke();
    }
  }

  function coinGlyph(g, x, y, s, rr) {
    g.fillStyle = '#7a5418';
    g.beginPath(); g.ellipse(x, y + 1.2, s, s * 0.62, 0, 0, TAU); g.fill();
    g.fillStyle = rr() < 0.5 ? '#d9a93b' : '#e8bd4f';
    g.beginPath(); g.ellipse(x, y, s, s * 0.62, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,240,190,0.55)';
    g.beginPath(); g.ellipse(x - s * 0.3, y - s * 0.15, s * 0.35, s * 0.18, -0.3, 0, TAU); g.fill();
  }

  function prepareLevel(S) {
    const L = S.L;
    const rr = seeded(L.id * 97 + 5);
    bg = document.createElement('canvas');
    bg.width = L.w; bg.height = L.h;
    const g = bg.getContext('2d');
    g.fillStyle = '#17121a'; g.fillRect(0, 0, L.w, L.h);
    // 外层岩石的纸片
    for (let i = 0; i < 70; i++) {
      const x = rr() * L.w, y = rr() * L.h, r = 30 + rr() * 90;
      g.fillStyle = rr() < 0.5 ? '#1f1822' : '#141017';
      path(g, blobPoly(rr, x, y, r, 7, 0.35)); g.fill();
    }
    // 层叠的剪纸洞壁
    const n = Math.round((2 * (L.w + L.h)) / 44);
    const jit = []; for (let i = 0; i < n; i++) jit.push(rr() * 2 - 1);
    const sj = jit.map((v, i) => (v * 2 + jit[(i + 1) % n] + jit[(i - 1 + n) % n]) / 4);
    const bands = [[4, '#3a1f27'], [12, '#552d36'], [19, '#6b3a3d'], [26, '#4a2a31'], [32, '#2e2329']];
    for (const [inset, col] of bands) {
      const pts = perimeter(L.w, L.h, inset, CORNER_R + WALL_M - inset, n).map((p, i) => ({ x: p.x - p.nx * sj[i] * 7, y: p.y - p.ny * sj[i] * 7 }));
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 16; g.shadowOffsetY = 5;
      g.fillStyle = col; smoothPath(g, pts); g.fill();
      g.restore();
    }
    const floorPts = perimeter(L.w, L.h, 38, CORNER_R + 8, n).map((p, i) => ({ x: p.x - p.nx * sj[i] * 6, y: p.y - p.ny * sj[i] * 6 }));
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 22; g.shadowOffsetY = 6;
    g.fillStyle = '#3a3134'; smoothPath(g, floorPts); g.fill();
    g.restore();
    g.save();
    smoothPath(g, floorPts); g.clip();
    // 毛毡斑块
    for (let i = 0; i < (L.w * L.h) / 26000; i++) {
      const x = rr() * L.w, y = rr() * L.h, r = 40 + rr() * 140;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const c = rr() < 0.5 ? '70,58,60' : '40,33,36';
      gr.addColorStop(0, `rgba(${c},0.45)`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 纸纤维
    g.lineWidth = 1;
    for (let i = 0; i < (L.w * L.h) / 900; i++) {
      const x = rr() * L.w, y = rr() * L.h, a = rr() * TAU, l = 3 + rr() * 9;
      g.strokeStyle = rr() < 0.5 ? 'rgba(255,240,220,0.045)' : 'rgba(0,0,0,0.08)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    // 裂缝
    g.strokeStyle = 'rgba(20,14,18,0.5)'; g.lineWidth = 2;
    for (let i = 0; i < (L.w * L.h) / 120000; i++) {
      let x = rr() * L.w, y = rr() * L.h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rr() - 0.5) * 70; y += (rr() - 0.5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
    // 窝的暖光
    const N = L.nest;
    let gr = g.createRadialGradient(N.x, N.y, 0, N.x, N.y, 460);
    gr.addColorStop(0, 'rgba(255,196,120,0.2)'); gr.addColorStop(1, 'rgba(255,196,120,0)');
    g.fillStyle = gr; g.fillRect(N.x - 460, N.y - 460, 920, 920);
    // 龙的宝藏堆
    for (const d of L.dragons) {
      const s = d.scale || 0.55, R = 330 * s;
      gr = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, R * 1.6);
      gr.addColorStop(0, 'rgba(255,190,80,0.16)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
      g.fillStyle = gr; g.fillRect(d.x - R * 2, d.y - R * 2, R * 4, R * 4);
    }
    // 区域
    for (const z of L.zones) {
      const zr = seeded(Math.round(z.x * 3 + z.y * 7));
      if (z.t === 'moss') {
        const pts = z.r ? blobPoly(zr, z.x, z.y, z.r, 20, 0.1) : rectBlob(zr, z);
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
        g.fillStyle = '#3d5839'; smoothPath(g, pts); g.fill();
        g.restore();
        const inner = z.r ? blobPoly(zr, z.x, z.y, z.r * 0.82, 20, 0.08) : null;
        if (inner) { g.fillStyle = '#4b6a44'; smoothPath(g, inner); g.fill(); }
        g.setLineDash([7, 6]); g.strokeStyle = 'rgba(240,226,190,0.35)'; g.lineWidth = 2;
        if (inner) { smoothPath(g, blobPoly(zr, z.x, z.y, z.r * 0.7, 18, 0.05)); g.stroke(); }
        g.setLineDash([]);
        for (let i = 0; i < (z.r ? z.r / 6 : 20); i++) {
          const a = zr() * TAU, q = Math.sqrt(zr()) * (z.r || 60) * 0.9;
          const x = z.r ? z.x + Math.cos(a) * q : z.x + zr() * z.w, y = z.r ? z.y + Math.sin(a) * q * 0.85 : z.y + zr() * z.h;
          g.strokeStyle = zr() < 0.5 ? '#6f9a5c' : '#5a8250'; g.lineWidth = 2;
          for (let b = -1; b <= 1; b++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + b * 4, y - 7 - zr() * 4); g.stroke(); }
        }
      } else if (z.t === 'gravel') {
        const pts = z.r ? blobPoly(zr, z.x, z.y, z.r, 26, 0.07) : rectBlob(zr, z, 8);
        g.save();
        g.fillStyle = '#5b4631'; smoothPath(g, pts); g.fill();
        smoothPath(g, pts); g.clip();
        const area = z.r ? Math.PI * z.r * z.r : z.w * z.h;
        const bx = z.r ? z.x - z.r : z.x, by = z.r ? z.y - z.r : z.y, bw = z.r ? z.r * 2 : z.w, bh = z.r ? z.r * 2 : z.h;
        for (let i = 0; i < area / 120; i++) {
          const x = bx + zr() * bw, y = by + zr() * bh;
          if (zr() < 0.22) { g.fillStyle = zr() < 0.5 ? '#6d6466' : '#837a78'; g.beginPath(); g.ellipse(x, y, 3 + zr() * 4, 2 + zr() * 3, zr() * 3, 0, TAU); g.fill(); }
          else coinGlyph(g, x, y, 3.5 + zr() * 3, zr);
        }
        g.restore();
        g.strokeStyle = 'rgba(40,28,16,0.6)'; g.lineWidth = 3; smoothPath(g, pts); g.stroke();
      } else if (z.t === 'shadow') {
        g.save();
        g.fillStyle = '#251d31'; smoothPath(g, blobPoly(zr, z.x, z.y, z.r * 1.05, 20, 0.12)); g.fill();
        g.restore();
        z.poly = blobPoly(seeded(Math.round(z.x + z.y)), z.x, z.y, z.r * 1.08, 22, 0.13);
        buildCanopy(z);
      }
    }
    // 熔岩的焦黑边
    for (const w of L.walls) {
      g.save();
      g.shadowColor = 'rgba(255,110,40,0.55)'; g.shadowBlur = 30;
      g.fillStyle = '#2a1512'; g.fillRect(w[0] - 8, w[1] - 8, w[2] + 16, w[3] + 16);
      g.restore();
    }
    // 木桥
    for (const z of L.zones) {
      if (z.t !== 'bridge') continue;
      const horizWalk = L.walls.some(w => z.x + z.w / 2 > w[0] && z.x + z.w / 2 < w[0] + w[2] && z.y - 5 > w[1] && z.y - 5 < w[1] + w[3]);
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
      const pad = 10;
      if (horizWalk) {
        for (let x = z.x - pad; x < z.x + z.w + pad; x += 13) {
          g.fillStyle = (x / 13 | 0) % 2 ? '#8a5e38' : '#7a512f';
          g.fillRect(x, z.y - 4 + (rr() * 4 - 2), 11, z.h + 8);
        }
        g.shadowColor = 'transparent';
        g.strokeStyle = '#c9a874'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(z.x - pad, z.y + 2); g.lineTo(z.x + z.w + pad, z.y + 2); g.moveTo(z.x - pad, z.y + z.h - 2); g.lineTo(z.x + z.w + pad, z.y + z.h - 2); g.stroke();
      } else {
        for (let y = z.y - pad; y < z.y + z.h + pad; y += 13) {
          g.fillStyle = (y / 13 | 0) % 2 ? '#8a5e38' : '#7a512f';
          g.fillRect(z.x - 4 + (rr() * 4 - 2), y, z.w + 8, 11);
        }
        g.shadowColor = 'transparent';
        g.strokeStyle = '#c9a874'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(z.x + 2, z.y - pad); g.lineTo(z.x + 2, z.y + z.h + pad); g.moveTo(z.x + z.w - 2, z.y - pad); g.lineTo(z.x + z.w - 2, z.y + z.h + pad); g.stroke();
      }
      g.restore();
    }
    // 宝藏堆（金币+石片）
    for (const d of L.dragons) {
      const s = d.scale || 0.55, R = 250 * s;
      const hr = seeded(Math.round(d.x + d.y * 3));
      for (let i = 0; i < 55 * s * 2; i++) {
        const a = hr() * TAU, q = Math.sqrt(hr()) * R;
        const x = d.x + Math.cos(a) * q * 1.1, y = d.y + 30 * s + Math.sin(a) * q * 0.6;
        if (hr() < 0.3) {
          g.fillStyle = hr() < 0.5 ? '#6d6467' : '#8a8183';
          path(g, blobPoly(hr, x, y, 8 + hr() * 14, 6, 0.2)); g.fill();
          g.strokeStyle = 'rgba(30,24,28,0.5)'; g.lineWidth = 1; g.stroke();
        } else coinGlyph(g, x, y, 5 + hr() * 3, hr);
      }
    }
    // 窝
    drawNest(g, N, rr);
    // 石墙（宝库的墙）
    for (const b of L.blocks || []) drawRockWall(g, b, rr);
    // 石头
    for (const k of L.rocks) drawPaperRock(g, k[0], k[1], k[2], rr);
    // 内侧阴影
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 40;
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 26; smoothPath(g, floorPts); g.stroke();
    g.restore();
    g.restore();

    // 小地图底图
    miniBg = document.createElement('canvas');
    const mw = 190, mh = Math.round(190 * L.h / L.w);
    mini.width = mw * 2; mini.height = mh * 2; mini.style.width = mw + 'px'; mini.style.height = mh + 'px';
    miniBg.width = mw * 2; miniBg.height = mh * 2;
    const m = miniBg.getContext('2d');
    const k = mw * 2 / L.w;
    m.fillStyle = '#1a141d'; m.fillRect(0, 0, mw * 2, mh * 2);
    m.fillStyle = '#3d3437';
    m.beginPath(); m.roundRect(WALL_M * k, WALL_M * k, (L.w - 2 * WALL_M) * k, (L.h - 2 * WALL_M) * k, CORNER_R * k); m.fill();
    for (const z of L.zones) {
      m.fillStyle = z.t === 'moss' ? '#4b6a44' : z.t === 'gravel' ? '#8a6a32' : z.t === 'shadow' ? '#3b2d55' : '#8a5e38';
      if (z.r) { m.beginPath(); m.arc(z.x * k, z.y * k, z.r * k, 0, TAU); m.fill(); }
      else m.fillRect(z.x * k, z.y * k, z.w * k, z.h * k);
    }
    m.fillStyle = '#d4521f';
    for (const w of L.walls) m.fillRect(w[0] * k, w[1] * k, w[2] * k, w[3] * k);
    m.fillStyle = '#8a8183';
    for (const w of L.blocks || []) m.fillRect(w[0] * k, w[1] * k, w[2] * k, w[3] * k);
    m.fillStyle = '#6f676a';
    for (const r2 of L.rocks) { m.beginPath(); m.arc(r2[0] * k, r2[1] * k, r2[2] * k, 0, TAU); m.fill(); }
    m.fillStyle = '#e9d7b0';
    m.beginPath(); m.arc(N.x * k, N.y * k, N.r * k, 0, TAU); m.fill();
    m.strokeStyle = '#6ee7b7'; m.lineWidth = 3; m.stroke();
  }

  function drawNest(g, N, rr) {
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 16; g.shadowOffsetY = 5;
    g.fillStyle = '#5e4129';
    g.beginPath(); g.ellipse(N.x, N.y, N.r + 22, (N.r + 22) * 0.88, 0, 0, TAU); g.fill();
    g.restore();
    // 树枝
    const cols = ['#8a6239', '#6b4a2c', '#a57b46', '#7d5733'];
    g.lineCap = 'round';
    for (let i = 0; i < 160; i++) {
      const a = rr() * TAU, q = N.r + 2 + rr() * 22;
      const x = N.x + Math.cos(a) * q, y = N.y + Math.sin(a) * q * 0.88;
      const ta = a + Math.PI / 2 + (rr() - 0.5) * 0.9, l = 14 + rr() * 22;
      g.strokeStyle = cols[i % 4]; g.lineWidth = 2 + rr() * 2.5;
      g.beginPath(); g.moveTo(x - Math.cos(ta) * l / 2, y - Math.sin(ta) * l / 2); g.lineTo(x + Math.cos(ta) * l / 2, y + Math.sin(ta) * l / 2); g.stroke();
    }
    g.fillStyle = '#e4cfa4';
    g.beginPath(); g.ellipse(N.x, N.y, N.r, N.r * 0.88, 0, 0, TAU); g.fill();
    g.fillStyle = '#f2e3c2';
    g.beginPath(); g.ellipse(N.x, N.y, N.r * 0.74, N.r * 0.74 * 0.88, 0, 0, TAU); g.fill();
    g.setLineDash([8, 7]); g.strokeStyle = 'rgba(120,84,50,0.55)'; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(N.x, N.y, N.r * 0.86, N.r * 0.86 * 0.88, 0, 0, TAU); g.stroke();
    g.setLineDash([]);
    // 小木牌
    const sx = N.x - N.r * 0.15, sy = N.y - N.r - 26;
    g.fillStyle = '#5a3d24'; g.fillRect(sx - 3, sy, 6, 34);
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.fillStyle = '#a5784a';
    g.beginPath(); g.roundRect(sx - 30, sy - 22, 60, 30, 6); g.fill();
    g.restore();
    g.fillStyle = '#3a2614'; g.font = 'bold 18px "Microsoft YaHei", "PingFang SC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(T('world.home'), sx, sy - 7);
  }

  // ---------------- 每帧绘制 ----------------
  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#120e15'; ctx.fillRect(0, 0, W, H);
    const S = G.S;
    if (!S || !bg) return;
    const L = S.L, g = S.group, t = S.t;
    // 镜头跟着机器人群的中心
    const vw = W / scale, vh = H / scale;
    const lookAhead = 0.35;
    S.cam.x = lerp(S.cam.x, g.x + g.vx * lookAhead, Math.min(1, dt * 4));
    S.cam.y = lerp(S.cam.y, g.y + g.vy * lookAhead, Math.min(1, dt * 4));
    viewX = L.w <= vw ? (L.w - vw) / 2 : clamp(S.cam.x - vw / 2, 0, L.w - vw);
    viewY = L.h <= vh ? (L.h - vh) / 2 : clamp(S.cam.y - vh / 2, 0, L.h - vh);
    const sx = S.shake ? (Math.random() - 0.5) * S.shake : 0, sy = S.shake ? (Math.random() - 0.5) * S.shake : 0;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (-viewX * scale + sx), dpr * (-viewY * scale + sy));
    ctx.drawImage(bg, 0, 0);

    drawLava(S, t);
    drawGates(S, t);
    drawNestFx(S, t);
    drawHearing(S, t);
    drawCoins(S, t);
    drawRipples(S);
    drawTelegraphs(S, t);
    drawControl(S, t);

    // 按 y 排序画实体
    const ents = [];
    for (const e of S.eggs) {
      if (e.state === 'done') continue;
      let ey = e.y;
      if (e.state === 'carried' && e.crew && e.crew.length) ey = Math.max(...e.crew.map(b => b.y)) + 1;
      ents.push({ y: ey, f: () => { drawEgg(e, S, t); if (e.state === 'carried') drawCarryHands(e); } });
    }
    for (const b of S.bots) ents.push({ y: b.y, f: () => drawBot(b, t) });
    for (const d of S.dragons) ents.push({ y: d.y + (d.mode === 'sleep' ? 0 : 40 * d.scale), f: () => drawDragon(d, t) });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) e.f();

    drawCanopies(S, t);
    for (const b of S.bats) drawBat(b, t);
    drawBellFx(S, t);
    drawParticles(S);
    drawDragonUI(S, t);
    drawGroupUI(S, t);
    drawTexts(S);

    // 屏幕空间
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (S.anyAwake) {
      const a = 0.18 + Math.sin(t * 6) * 0.08;
      const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
      gr.addColorStop(0, 'rgba(200,30,30,0)'); gr.addColorStop(1, `rgba(200,30,30,${a})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    ctx.drawImage(vignette, 0, 0, W, H);
    drawCursorHint(S, t);
    drawNestArrow(S, t);
    drawMinimap(S, t);
  }

  function worldToScreen(x, y) { return { x: (x - viewX) * scale, y: (y - viewY) * scale }; }

  function drawLava(S, t) {
    const L = S.L;
    if (!L.walls.length) return;
    for (const w of L.walls) {
      const gr = ctx.createLinearGradient(w[0], w[1], w[0] + w[2], w[1] + w[3]);
      gr.addColorStop(0, '#b8360f'); gr.addColorStop(0.5, '#d9531a'); gr.addColorStop(1, '#a92d0c');
      ctx.fillStyle = gr; ctx.fillRect(w[0], w[1], w[2], w[3]);
    }
    ctx.save();
    ctx.beginPath(); for (const w of L.walls) ctx.rect(w[0], w[1], w[2], w[3]); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    for (const c of S.lavaCells) {
      const k = 0.5 + 0.5 * Math.sin(t * c.sp + c.ph);
      ctx.fillStyle = `rgba(255,170,60,${0.18 + k * 0.3})`;
      ctx.beginPath(); ctx.arc(c.x + Math.sin(t * 0.5 + c.ph) * 6, c.y, c.r * (0.7 + k * 0.4), 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,230,140,${k * 0.35})`;
      ctx.beginPath(); ctx.arc(c.x + Math.sin(t * 0.5 + c.ph) * 6, c.y, c.r * 0.35, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#2a1410'; ctx.lineWidth = 4;
    for (const w of L.walls) ctx.strokeRect(w[0], w[1], w[2], w[3]);
  }

  function drawNestFx(S, t) {
    const N = S.L.nest;
    if (S.carried.length) {
      ctx.save();
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 40;
      ctx.strokeStyle = `rgba(110,231,183,${0.55 + Math.sin(t * 5) * 0.25})`; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(N.x, N.y, N.r + 30, (N.r + 30) * 0.88, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  // 鼠标操控提示：机器人群周围的两圈（圈内踮脚 / 圈外冲刺）、目的地小旗
  function drawControl(S, t) {
    const g = S.group;
    if (S.over || G.phase !== 'play') return;
    const showRings = Input.mouse.inside || Input.mouse.down;
    if (showRings) {
      ctx.save();
      ctx.setLineDash([6, 10]); ctx.lineDashOffset = -t * 10;
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(159,211,255,0.32)';
      ctx.beginPath(); ctx.ellipse(g.x, g.y, SNEAK_R, SNEAK_R * 0.85, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,140,90,0.28)';
      ctx.beginPath(); ctx.ellipse(g.x, g.y, DASH_R, DASH_R * 0.85, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    if (g.target) {
      const col = g.tier === 'sneak' ? '#9fd3ff' : g.tier === 'dash' ? '#ff9a5c' : '#f6ead0';
      const x = g.target.x, y = g.target.y, bob = Math.sin(t * 6) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(x, y + 2, 10, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30 + bob); ctx.stroke();
      ctx.fillStyle = col; ctx.strokeStyle = '#211821'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y - 30 + bob); ctx.lineTo(x + 18, y - 24 + bob); ctx.lineTo(x, y - 18 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // 鼠标旁边的小字：点这里会是踮脚 / 走 / 冲刺
  function drawCursorHint(S, t) {
    if (S.over || G.phase !== 'play' || !Input.mouse.inside) return;
    const g = S.group;
    let tier;
    if (Input.mouse.down && g.target) tier = g.tier;
    else {
      const w = screenToWorld(Input.mouse.x, Input.mouse.y);
      const d = hyp(w.x - g.x, w.y - g.y);
      tier = d < SNEAK_R ? 'sneak' : d > DASH_R ? 'dash' : 'walk';
    }
    const txt = tier === 'sneak' ? T('world.sneak') : tier === 'dash' ? (g.stamina < 0.3 ? T('world.dashTired') : T('world.dash')) : T('world.walk');
    const col = tier === 'sneak' ? '#9fd3ff' : tier === 'dash' ? '#ff9a5c' : '#f6ead0';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(18,12,20,0.85)';
    ctx.strokeText(txt, Input.mouse.x + 16, Input.mouse.y + 18);
    ctx.fillStyle = col; ctx.fillText(txt, Input.mouse.x + 16, Input.mouse.y + 18);
  }
  function drawBellFx(S, t) {
    if (S.bellFx <= 0) return;
    const k = 1 - S.bellFx / 1.6;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const kk = clamp(k * 1.3 - i * 0.18, 0, 1);
      if (kk <= 0) continue;
      ctx.strokeStyle = `rgba(255,226,140,${0.55 * (1 - kk)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(S.bellX, S.bellY, 40 + kk * 520, (40 + kk * 520) * 0.85, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHearing(S, t) {
    const g = S.group;
    for (const d of S.dragons) {
      if (d.mode !== 'sleep') continue;
      const dl = hyp(d.x - g.x, d.y - g.y);
      const vis = clamp(1 - (dl - d.hearR) / 260, 0, 1);
      if (vis <= 0) continue;
      const c = alertColor(d.alert);
      ctx.save();
      ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 12;
      ctx.strokeStyle = c; ctx.globalAlpha = 0.28 * vis; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.hearR, 0, TAU); ctx.stroke();
      const r0 = 140 + 120 * d.scale;
      ctx.globalAlpha = 0.18 * vis; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.arc(d.x, d.y, r0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
  function alertColor(a) { return a < 45 ? '#5ad69d' : a < 75 ? '#f9d95c' : '#f25c66'; }

  function drawCoins(S, t) {
    for (const c of S.coins) {
      if (c.taken) continue;
      const s = c.v > 1 ? 9 : 6.5, sq = Math.abs(Math.cos(c.spin));
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y + 6, s, 3, 0, 0, TAU); ctx.fill();
      const n = c.v > 1 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const y = c.y - 4 - i * 4;
        ctx.fillStyle = '#8a6420';
        ctx.beginPath(); ctx.ellipse(c.x, y + 1.5, s * Math.max(0.25, sq), s, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f2c14e';
        ctx.beginPath(); ctx.ellipse(c.x, y, s * Math.max(0.2, sq), s, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = `rgba(255,250,220,${0.5 + 0.5 * Math.sin(t * 4 + c.spin)})`;
      ctx.beginPath(); ctx.arc(c.x - 2, c.y - 6 - (n - 1) * 4, 1.8, 0, TAU); ctx.fill();
    }
  }

  function drawRipples(S) {
    for (const r of S.ripples) {
      const a = r.life / r.max;
      ctx.strokeStyle = r.bat ? `rgba(242,92,102,${a * 0.8})` : `rgba(246,234,208,${a * 0.45})`;
      ctx.lineWidth = r.bat ? 4 : 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.8, 0, 0, TAU); ctx.stroke();
    }
  }

  function drawTelegraphs(S, t) {
    for (const d of S.dragons) {
      const a = d.attack;
      if (!a) continue;
      if (a.kind === 'fire' && a.t < 0.65) {
        const m = mouthPosR(d), len = d.fireRange, half = 0.34, k = a.t / 0.65;
        ctx.save();
        ctx.fillStyle = `rgba(255,90,40,${0.1 + k * 0.22})`;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.arc(m.x, m.y, len, a.ang - half, a.ang + half); ctx.closePath(); ctx.fill();
        ctx.setLineDash([8, 8]); ctx.strokeStyle = `rgba(255,140,80,${0.4 + k * 0.5})`; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
      } else if (a.kind === 'swipe' && !a.done) {
        const k = Math.min(1, a.t / 0.8);
        ctx.save();
        ctx.fillStyle = `rgba(242,60,60,${0.14 + k * 0.25})`;
        ctx.beginPath(); ctx.ellipse(a.x, a.y, a.r, a.r * 0.82, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ff5b5b'; ctx.lineWidth = 4; ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,230,230,0.8)';
        ctx.beginPath(); ctx.ellipse(a.x, a.y, a.r * (1 - k), a.r * 0.82 * (1 - k), 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
  }
  function mouthPosR(d) { return mouthPos(d); }

  const easeBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  // 画一个机器人（也给工坊、结局界面用：opts.ctx 换画布，opts.still 不动）
  function drawBot(b, t, opts) {
    const c = (opts && opts.ctx) || ctx;
    const d = b.data;
    const img = IMG[`bot_${d.shape}_${d.color}`];
    const Hh = (opts && opts.size) || 38, Ww = img && img.width ? Hh * img.width / img.height : Hh * 0.87;
    const z = b.hopZ || 0;
    const k = Hh / 38;
    // 影子 + 消音垫
    c.fillStyle = 'rgba(0,0,0,0.33)';
    c.beginPath(); c.ellipse(b.x, b.y + 3 * k, Ww * 0.42 * (1 - z / 200), 5.5 * k, 0, 0, TAU); c.fill();
    const nPad = d.parts.filter(p => p === 'pad').length;
    if (nPad) {
      c.fillStyle = '#5c7d4f'; c.strokeStyle = '#2f4429'; c.lineWidth = 1.5 * k;
      c.beginPath(); c.ellipse(b.x, b.y + 2 * k - z, Ww * 0.5, 4.5 * k + nPad, 0, 0, TAU); c.fill(); c.stroke();
      c.setLineDash([2 * k, 2 * k]); c.strokeStyle = 'rgba(240,226,190,0.6)';
      c.beginPath(); c.ellipse(b.x, b.y + 2 * k - z, Ww * 0.38, 2.6 * k + nPad * 0.6, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    c.save();
    c.translate(b.x, b.y - z);
    const s = b.pop < 1 ? Math.max(0.05, easeBack(b.pop)) : 1;
    c.scale(s, s);
    if (b.state === 'dizzy') c.rotate(Math.sin(t * 4 + d.id) * 0.35 + 0.5);
    else c.rotate(clamp((b.vx || 0) * 0.0009, -0.2, 0.2));
    // 稀有度光晕
    if (d.rarity !== 'normal') {
      const leg = d.rarity === 'legendary';
      const gr = c.createRadialGradient(0, -Hh * 0.45, 2, 0, -Hh * 0.45, Hh * (leg ? 0.95 : 0.75));
      gr.addColorStop(0, leg ? `rgba(255,214,90,${0.55 + Math.sin(t * 3 + d.id) * 0.15})` : 'rgba(200,225,255,0.45)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(0, -Hh * 0.45, Hh * (leg ? 0.95 : 0.75), 0, TAU); c.fill();
    }
    // 护盾（背上的小六边形）
    const nShield = d.parts.filter(p => p === 'shield').length;
    if (nShield) {
      c.save(); c.translate(-Ww * 0.5, -Hh * 0.45);
      hexPathOn(c, 0, 0, 8 * k);
      c.fillStyle = '#7cc4ff'; c.fill(); c.strokeStyle = '#1d2a3a'; c.lineWidth = 1.6 * k; c.stroke();
      hexPathOn(c, 0, 0, 4 * k); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2 * k; c.stroke();
      c.restore();
    }
    // 身体
    if (img && img.complete && img.width) c.drawImage(img, -Ww / 2, -Hh + 4 * k, Ww, Hh);
    else { c.fillStyle = '#f25c66'; c.beginPath(); c.arc(0, -Hh / 2, 15 * k, 0, TAU); c.fill(); }
    if (d.rarity === 'rare') {
      c.strokeStyle = 'rgba(225,238,255,0.9)'; c.lineWidth = 2 * k;
      c.beginPath(); c.ellipse(0, -Hh * 0.45, Ww * 0.52, Hh * 0.5, 0, 0, TAU); c.stroke();
    }
    // 助力臂（两侧的机械小手）
    const nArm = d.parts.filter(p => p === 'arm').length;
    if (nArm && !b.eggRef) {
      const swing = Math.sin((b.phase || 0) * 2) * 0.25;
      for (const sg of [-1, 1]) {
        c.save(); c.translate(sg * Ww * 0.46, -Hh * 0.38); c.rotate(sg * (0.5 + swing));
        c.strokeStyle = '#4a4248'; c.lineWidth = (3 + nArm) * k; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(sg * 9 * k, 7 * k); c.stroke();
        c.fillStyle = '#b8b0a8'; c.strokeStyle = '#2a2328'; c.lineWidth = 1.2 * k;
        c.beginPath(); c.arc(sg * 10 * k, 8 * k, (3 + nArm * 0.6) * k, 0, TAU); c.fill(); c.stroke();
        c.restore();
      }
    }
    // 安眠铃（挂在身侧）
    const nBell = d.parts.filter(p => p === 'bell').length;
    if (nBell) {
      const sw = Math.sin(t * 5 + d.id) * 0.35;
      c.save(); c.translate(Ww * 0.42, -Hh * 0.7); c.rotate(sw);
      c.strokeStyle = '#6b5a4a'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(0, -4 * k); c.lineTo(0, 1 * k); c.stroke();
      c.fillStyle = '#f2c14e'; c.strokeStyle = '#7a5418'; c.lineWidth = 1.3 * k;
      c.beginPath(); c.moveTo(-5 * k, 8 * k); c.quadraticCurveTo(-5 * k, 0, 0, 0); c.quadraticCurveTo(5 * k, 0, 5 * k, 8 * k); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#7a5418'; c.beginPath(); c.arc(0, 9 * k, 1.6 * k, 0, TAU); c.fill();
      c.restore();
    }
    // 眼睛 + 眉毛（性格）
    const pers = d.personality;
    const ey = (d.shape === 'droplet' ? -Hh * 0.4 : -Hh * 0.52) + 4 * k, ex = Ww * 0.17;
    const big = pers === 'curious' ? 1.22 : 1;
    for (const sgn of [-1, 1]) {
      const x = sgn * ex;
      c.fillStyle = '#fffaf0'; c.strokeStyle = '#1d1520'; c.lineWidth = 1.2 * k;
      c.beginPath(); c.ellipse(x, ey, 4.6 * k * big, 5.4 * k * big, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#1d1520';
      if (b.state === 'dizzy') {
        c.strokeStyle = '#1d1520'; c.lineWidth = 1.4 * k;
        c.beginPath(); c.arc(x, ey, 2.6 * k, t * 8, t * 8 + 4.5); c.stroke();
      } else if (b.blink > 0) {
        c.fillRect(x - 3.5 * k, ey - 0.8 * k, 7 * k, 1.6 * k);
      } else {
        const lx = (b.lookX || 0) * 1.8 * k, ly = (b.lookY || 0) * 1.8 * k;
        c.beginPath(); c.arc(x + lx, ey + ly, 2.3 * k * big, 0, TAU); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x + lx - 0.8 * k, ey + ly - 0.9 * k, 0.8 * k * big, 0, TAU); c.fill();
        if (pers === 'sleepy') { // 半睁眼：上眼皮
          c.fillStyle = 'rgba(70,60,70,0.92)';
          c.beginPath(); c.ellipse(x, ey - 1.4 * k, 4.9 * k, 3.4 * k, 0, Math.PI, TAU); c.fill();
          c.strokeStyle = '#1d1520'; c.lineWidth = 1.2 * k;
          c.beginPath(); c.moveTo(x - 4.6 * k, ey - 0.6 * k); c.lineTo(x + 4.6 * k, ey - 0.6 * k); c.stroke();
        }
      }
      // 眉毛
      if (pers === 'timid' || pers === 'eager') {
        c.strokeStyle = '#1d1520'; c.lineWidth = 1.8 * k; c.lineCap = 'round';
        const by = ey - 8 * k;
        const inner = pers === 'timid' ? -2.2 * k : 2.2 * k; // 胆小：八字眉；急性子：怒眉
        c.beginPath(); c.moveTo(x - sgn * 4 * k, by + inner); c.lineTo(x + sgn * 3.5 * k, by - inner); c.stroke();
      }
    }
    // 传奇的小皇冠 / 稀有的小星星
    if (d.rarity === 'legendary') {
      const cy = -Hh - 1 * k;
      c.fillStyle = '#ffd166'; c.strokeStyle = '#7a5418'; c.lineWidth = 1.3 * k;
      c.beginPath();
      c.moveTo(-8 * k, cy); c.lineTo(-8 * k, cy - 7 * k); c.lineTo(-4 * k, cy - 3.5 * k); c.lineTo(0, cy - 9 * k);
      c.lineTo(4 * k, cy - 3.5 * k); c.lineTo(8 * k, cy - 7 * k); c.lineTo(8 * k, cy); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#f25c66'; c.beginPath(); c.arc(0, cy - 2.5 * k, 1.6 * k, 0, TAU); c.fill();
    } else if (d.rarity === 'rare') {
      starOn(c, Ww * 0.42, -Hh + 4 * k, 4.5 * k, '#e6f1ff', t * 1.5);
    }
    c.restore();
    if (b.state === 'dizzy') {
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + i * TAU / 3;
        starOn(c, b.x + Math.cos(a) * 14, b.y - Hh - 4 + Math.sin(a) * 4, 4, '#ffd84a', a);
      }
    }
  }
  function hexPathOn(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }
  function starOn(c, x, y, r, col, rot) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
      i ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath(); c.fill();
  }

  function star(x, y, r, col, rot) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
      i ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawEgg(e, S, t) {
    const ET = EGG_TYPES[e.type], img = IMG[ET.img];
    const w = ET.w, h = ET.h, lift = e.lift || 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + 2, w * 0.45 * (1 - lift / 60), 6, 0, 0, TAU); ctx.fill();
    const pulse = 0.85 + Math.sin(t * 3 + e.homeX) * 0.15;
    const gr = ctx.createRadialGradient(e.x, e.y - h * 0.45 - lift, 0, e.x, e.y - h * 0.45 - lift, w * 1.2 * pulse);
    gr.addColorStop(0, ET.glow); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(e.x, e.y - h * 0.45 - lift, w * 1.2 * pulse, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(e.x, e.y - lift);
    ctx.rotate((e.wobble || 0) * 0.3);
    if (img && img.width) ctx.drawImage(img, -w / 2, -h, w, h);
    if (e.type === 'mother') {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = 'rgba(255,140,40,0.35)';
      ctx.beginPath(); ctx.ellipse(0, -h / 2, w / 2 - 2, h / 2 - 2, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    // 标签：要多少力气、会孵出什么稀有度
    if (e.state === 'idle' && !S.over) {
      const g = S.group;
      const dl = hyp(e.x - g.x, e.y - g.y);
      if (dl < 360) {
        const spare = squadPower() - carriedWeight(), ok = spare >= e.weight;
        const y = e.y + 18;
        ctx.save();
        ctx.globalAlpha = clamp((360 - dl) / 80, 0, 1);
        pill(e.x, y, T('world.need', { w: e.weight }), ok ? '#2f6b4f' : '#7a2f36', ok ? '#bff5d8' : '#ffd0d4');
        const R = RARITY[e.rarity];
        pill(e.x, y + 21, T('world.hatch', { r: R.name }), 'rgba(20,14,24,0.85)', R.color, 11);
        ctx.restore();
      }
    }
  }

  function hexPath(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }

  function drawGates(S, t) {
    for (const g of S.gates) {
      const [x, y, w, h] = g.rect;
      if (g.open) {
        for (const r of g.rubble || []) {
          ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
          ctx.fillStyle = '#6f676a'; ctx.strokeStyle = 'rgba(30,24,28,0.6)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(-r.s, 0); ctx.lineTo(-r.s * 0.3, -r.s * 0.7); ctx.lineTo(r.s * 0.8, -r.s * 0.3); ctx.lineTo(r.s * 0.5, r.s * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        continue;
      }
      const sh = g.prog > 0 ? Math.sin(t * 55) * 2.5 * Math.min(1, g.prog * 2) : 0;
      ctx.save();
      ctx.translate(sh, 0);
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#857868';
      ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#2a2024'; ctx.lineWidth = 3; ctx.stroke();
      // 砖缝
      ctx.strokeStyle = 'rgba(42,32,36,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath();
      if (w >= h) { for (let k = 1; k < 4; k++) { ctx.moveTo(x + w * k / 4, y); ctx.lineTo(x + w * k / 4, y + h); } ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); }
      else { for (let k = 1; k < 4; k++) { ctx.moveTo(x, y + h * k / 4); ctx.lineTo(x + w, y + h * k / 4); } ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); }
      ctx.stroke();
      // 力气牌
      const cx = x + w / 2, cy = y + h / 2, ok = squadPower() >= g.power;
      ctx.fillStyle = ok ? '#2f6b4f' : '#6a2f2f';
      ctx.beginPath(); ctx.arc(cx, cy, 20, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#f6ead0'; ctx.lineWidth = 2.5; ctx.stroke();
      if (g.prog > 0) {
        ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, cy, 25, -Math.PI / 2, -Math.PI / 2 + TAU * g.prog); ctx.stroke();
      }
      ctx.fillStyle = '#f6ead0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.fillText(String(g.power), cx, cy - 3);
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif'; ctx.fillText(T('world.gatePower'), cx, cy + 9);
      ctx.restore();
    }
  }

  function pill(x, y, text, bgc, fg, size = 12) {
    ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    const tw = ctx.measureText(text).width + 14;
    ctx.fillStyle = bgc; ctx.strokeStyle = 'rgba(20,14,22,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - size * 0.8, tw, size * 1.6, size * 0.8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }
  function label(x, y, text, col, size = 14) {
    ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(18,12,20,0.85)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = col; ctx.fillText(text, x, y);
  }

  // 大图先按需要的尺寸缩好缓存起来，每帧画缩好的版本
  const scaledCache = new Map();
  function scaled(name, w, h) {
    const key = name + '@' + Math.round(w) + 'x' + Math.round(h) + '@' + dpr * scale;
    let c = scaledCache.get(key);
    if (c) return c;
    const img = IMG[name];
    if (!img || !img.width) return img;
    const k = Math.min(1, dpr * scale * 1.15);
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    if (scaledCache.size > 40) scaledCache.clear();
    scaledCache.set(key, c);
    return c;
  }

  function drawDragon(d, t) {
    if (d.mode === 'sleep') {
      const w = 626 * d.scale, h = 518 * d.scale;
      const img = scaled('dragon_sleeping', w, h);
      const tr = d.alert > 55 ? (d.alert - 55) / 45 * 3.5 : 0;
      const ox = Math.sin(t * 47) * tr;
      const br = 1 + 0.014 * Math.sin(t * (d.light ? 3.4 : 1.6) + d.cyc);
      ctx.save();
      ctx.translate(d.x + ox, d.y);
      ctx.scale(br, 1 + (br - 1) * 1.5);
      if (img.width) ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else {
      const k = d.scale * 600 / 657, w = 657 * k, h = 603 * k;
      const img = scaled('dragon_awake', w, h);
      const bob = d.moving ? Math.sin(d.bob) * 4 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y + h * 0.42, w * 0.38, h * 0.08, 0, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(d.x, d.y + bob);
      if (d.roarT > 0) ctx.translate(Math.sin(t * 60) * 3, 0);
      if (d.facing === 1) ctx.scale(-1, 1);
      if (d.drowsy > 0) ctx.globalAlpha = 0.85;
      if (img.width) ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
      if (d.attack && d.attack.kind === 'fire' && d.attack.t < 0.65) {
        const m = mouthPos(d);
        const gr = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 40);
        gr.addColorStop(0, 'rgba(255,220,120,0.9)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(m.x, m.y, 40, 0, TAU); ctx.fill();
      }
    }
  }

  // 蘑菇丛预渲染成一张图（发光模糊很贵，只画一次）
  function buildCanopy(z) {
    const pad = 40, R = z.r * 1.25 + pad;
    const c = document.createElement('canvas');
    c.width = Math.ceil(R * 2); c.height = Math.ceil(R * 2);
    const g = c.getContext('2d');
    g.translate(R - z.x, R - z.y);
    g.fillStyle = 'rgba(24,16,40,0.5)';
    smoothPath(g, z.poly); g.fill();
    for (const m of z.shrooms) {
      const col = m.hue ? '63,212,196' : '150,110,255';
      g.fillStyle = '#e8dcc4';
      g.fillRect(m.x - m.s * 0.16, m.y - m.s * 0.75, m.s * 0.32, m.s * 0.75);
      g.save();
      g.shadowColor = `rgba(${col},0.9)`; g.shadowBlur = 14;
      g.fillStyle = `rgba(${col},0.95)`;
      g.beginPath(); g.ellipse(m.x, m.y - m.s * 0.72, m.s * 0.62, m.s * 0.42, 0, Math.PI, TAU); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath(); g.arc(m.x - m.s * 0.2, m.y - m.s * 0.92, m.s * 0.09, 0, TAU); g.arc(m.x + m.s * 0.18, m.y - m.s * 0.85, m.s * 0.07, 0, TAU); g.fill();
    }
    z.canopy = { c, x: z.x - R, y: z.y - R };
  }
  function drawCanopies(S, t) {
    for (const z of S.zones) {
      if (z.t !== 'shadow' || !z.canopy) continue;
      ctx.globalAlpha = 0.86 + 0.14 * Math.sin(t * 1.6 + z.x * 0.01);
      ctx.drawImage(z.canopy.c, z.canopy.x, z.canopy.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBat(b, t) {
    const S = G.S;
    const calm = b.cd > 0;
    // 光圈
    const ly = b.y + 30;
    ctx.save();
    const gr = ctx.createRadialGradient(b.x, ly, 0, b.x, ly, Math.max(8, b.detR));
    gr.addColorStop(0, `rgba(255,220,130,${calm ? 0.04 : 0.22})`); gr.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(b.x, ly, Math.max(8, b.detR), Math.max(8, b.detR) * 0.8, 0, 0, TAU); ctx.fill();
    if (!calm) {
      ctx.setLineDash([6, 6]); ctx.lineDashOffset = t * 20;
      ctx.strokeStyle = 'rgba(255,220,130,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(b.x, ly, Math.max(8, b.detR), Math.max(8, b.detR) * 0.8, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // 身体
    const fy = b.y - 28 + Math.sin(t * 3 + b.flap * 0.1) * 4;
    const wf = Math.sin(b.flap) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(b.x, ly, 14, 5, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(b.x, fy);
    ctx.fillStyle = '#2a2131'; ctx.strokeStyle = '#120c16'; ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(s * 14, -14 * wf - 6, s * 28, -8 * wf);
      ctx.lineTo(s * 22, 2); ctx.lineTo(s * 16, -1); ctx.lineTo(s * 10, 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#3a2f44';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-4, -15); ctx.lineTo(-1, -8); ctx.moveTo(6, -7); ctx.lineTo(4, -15); ctx.lineTo(1, -8); ctx.fill();
    ctx.fillStyle = b.alarm > 0 ? '#ff5b5b' : '#ffd84a';
    ctx.beginPath(); ctx.arc(-3, -2, 1.8, 0, TAU); ctx.arc(3, -2, 1.8, 0, TAU); ctx.fill();
    // 小灯
    ctx.strokeStyle = '#6b5a4a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(0, 16); ctx.stroke();
    ctx.fillStyle = calm ? '#8a7a5a' : '#ffe08a';
    ctx.beginPath(); ctx.arc(0, 18, 3.2, 0, TAU); ctx.fill();
    ctx.restore();
    if (b.alarm > 0) label(b.x, fy - 26, T('world.batShriek'), '#ff7a7a', 15);
  }

  function drawParticles(S) {
    for (const p of S.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.type === 'zzz') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 1.6) * 0.95;
        ctx.font = `900 ${p.size}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = '#1d1520'; ctx.strokeText('Z', p.x, p.y);
        ctx.fillStyle = p.color; ctx.fillText('Z', p.x, p.y);
        ctx.restore();
      } else if (p.type === 'star') {
        ctx.globalAlpha = a; star(p.x, p.y, p.size, p.color, p.rot); ctx.globalAlpha = 1;
      } else if (p.type === 'fire' || p.type === 'spark') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.8;
        ctx.fillStyle = p.color;
        const s = p.type === 'fire' ? p.size * (1.6 - a) : p.size;
        ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (p.type === 'dust') {
        ctx.globalAlpha = a * 0.7; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.5 - a * 0.5), 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      } else if (p.type === 'shell') {
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size * 0.6, -p.size * 0.7); ctx.lineTo(p.size * 0.5, p.size * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.type === 'note') {
        ctx.globalAlpha = a; label(p.x, p.y, '♪', p.color, p.size); ctx.globalAlpha = 1;
      }
    }
  }

  function drawDragonUI(S, tt) {
    const g = S.group;
    for (const d of S.dragons) {
      const top = d.mode === 'sleep' ? d.y - 518 * d.scale * 0.42 : d.y - 603 * d.scale * 0.45;
      const dl = hyp(d.x - g.x, d.y - g.y);
      if (d.mode === 'sleep') {
        if (d.alert > 2 || dl < d.hearR + 150) {
          const bw = 100, x = d.x - bw / 2, y = top - 6;
          ctx.fillStyle = 'rgba(20,14,24,0.85)'; ctx.strokeStyle = '#c9a35a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(x - 3, y - 3, bw + 6, 14, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = alertColor(d.alert);
          ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, bw * d.alert / 100), 8, 4); ctx.fill();
          if (d.label) label(d.x, y - 14, d.label + (d.cycle ? ' · ' + T(d.light ? 'world.lightSleep' : 'world.deepSleep') : ''), d.type === 'mother' ? '#ffb86b' : '#ffd0d4', 13);
          else if (d.cycle) label(d.x, y - 14, T(d.light ? 'world.lightSleep' : 'world.deepSleep'), d.light ? '#ffd166' : '#9fd3ff', 13);
        }
        if (d.alert >= 55) bubble(d.x - 626 * d.scale * 0.22, top + 20, d.alert >= 80 ? '!?' : '?', d.alert >= 80 ? '#f25c66' : '#f9d95c', tt);
      } else if (d.mode === 'awake') {
        if (d.roarT > 0) bubble(d.x, top, T('world.roar'), '#f25c66', tt);
        else if (!d.visible) bubble(d.x, top, '?', '#f9d95c', tt);
        if (d.drowsy > 0) label(d.x, top - 30, T('world.drowsy'), '#9fd3ff', 14);
        if (d.type === 'mother') label(d.x, top - 8, T('world.mother'), '#ffb86b', 15);
      } else if (d.mode === 'return') {
        label(d.x, top, T('world.yawn'), '#cfc3e8', 14);
      }
    }
  }

  function bubble(x, y, text, col, t) {
    const s = 1 + Math.sin(t * 8) * 0.06;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.font = 'bold 22px "Microsoft YaHei", sans-serif';
    const w = Math.max(36, ctx.measureText(text).width + 18);
    ctx.fillStyle = '#f6ead0'; ctx.strokeStyle = '#211821'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-w / 2, -18, w, 34, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, 15); ctx.lineTo(0, 26); ctx.lineTo(6, 15); ctx.fill();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // 抬蛋的伸手托着蛋（装了助力臂的用机械臂）
  function drawCarryHands(e) {
    if (!e.crew || (e.lift || 0) < 14) return;
    const by = e.y - e.lift;
    for (const b of e.crew) {
      if (b.state === 'dizzy') continue;
      const metal = b.data.parts.includes('arm');
      const top = b.y - (b.hopZ || 0);
      for (const sg of [-1, 1]) {
        const sx = b.x + sg * 11, sy = top - 22;
        const hx = lerp(b.x, e.x, 0.3) + sg * 6, hy = by - 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2a2328'; ctx.lineWidth = metal ? 6.5 : 5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.strokeStyle = metal ? '#b8b0a8' : '#efe3c8'; ctx.lineWidth = metal ? 4 : 2.6;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.fillStyle = metal ? '#d9d2c8' : '#f6ead0'; ctx.strokeStyle = '#2a2328'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(hx, hy, metal ? 4.2 : 3.4, 0, TAU); ctx.fill(); ctx.stroke();
      }
    }
  }

  // 整群的提示：护盾层数、护盾特效、冲刺体力、追赶的「等等我！」
  function drawGroupUI(S, tt) {
    const g = S.group;
    for (const b of S.bots) {
      if (b.path && b.state !== 'dizzy' && !b.eggRef && hyp(b.x - g.x, b.y - g.y) > 110) label(b.x, b.y - 52, T('world.waitForMe'), '#ffd84a', 13);
    }
    // 这群机器人最上面的位置
    let top = g.y;
    for (const b of S.bots) if (b.state !== 'dizzy' && b.y < top) top = b.y;
    if (S.shields > 0) {
      const n = S.shields, gap = 11, x0 = g.x - (n - 1) * gap / 2, y = top - 58;
      for (let k = 0; k < n; k++) {
        hexPath(x0 + k * gap, y, 5.5);
        ctx.fillStyle = 'rgba(159,211,255,0.9)'; ctx.fill();
        ctx.strokeStyle = '#1d2a3a'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    if (S.shieldFx > 0) {
      const k = 1 - S.shieldFx / 0.7;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.8;
      hexPath(g.x, g.y - 16, 70 + k * 70);
      ctx.fillStyle = 'rgba(159,211,255,0.18)'; ctx.fill();
      ctx.strokeStyle = '#9fd3ff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
    }
    if (g.stamina < g.maxStam - 0.01) {
      let bottom = g.y;
      for (const b of S.bots) if (b.state !== 'dizzy' && b.y > bottom) bottom = b.y;
      const w = 56, x = g.x - w / 2, y = bottom + 16;
      ctx.fillStyle = 'rgba(20,14,24,0.75)'; ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = g.stamina < 0.3 ? '#f25c66' : '#ff9a5c';
      ctx.fillRect(x, y, w * g.stamina / g.maxStam, 4);
    }
  }

  function drawTexts(S) {
    for (const tx of S.texts) {
      ctx.globalAlpha = clamp(tx.life / 0.5, 0, 1);
      label(tx.x, tx.y, tx.text, tx.color, 17);
    }
    ctx.globalAlpha = 1;
  }

  function drawNestArrow(S, t) {
    if (!S.carried.length) return;
    const N = S.L.nest, p = worldToScreen(N.x, N.y);
    const m = 46;
    if (p.x > m && p.x < W - m && p.y > m && p.y < H - m) return;
    const cx = W / 2, cy = H / 2, dx = p.x - cx, dy = p.y - cy;
    const k = Math.min((W / 2 - m) / Math.abs(dx || 1), (H / 2 - m) / Math.abs(dy || 1));
    const x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx);
    ctx.save(); ctx.translate(x, y);
    const pu = 1 + Math.sin(t * 6) * 0.08; ctx.scale(pu, pu);
    ctx.fillStyle = 'rgba(20,14,24,0.85)'; ctx.strokeStyle = '#6ee7b7'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.rotate(a);
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(22, -9); ctx.lineTo(22, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e9fff5'; ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(T('world.home'), x, y + 1);
  }

  function drawMinimap(S, t) {
    if (!miniBg) return;
    const L = S.L, k = mini.width / L.w;
    mctx.drawImage(miniBg, 0, 0);
    for (const e of S.eggs) {
      if (e.state !== 'idle') continue;
      mctx.fillStyle = EGG_TYPES[e.type].dot;
      mctx.beginPath(); mctx.arc(e.x * k, e.y * k, e.type === 'small' ? 4 : e.type === 'big' ? 5.5 : 7, 0, TAU); mctx.fill();
      mctx.strokeStyle = '#1a141d'; mctx.lineWidth = 1.5; mctx.stroke();
    }
    for (const g of S.gates) {
      if (g.open) continue;
      mctx.fillStyle = squadPower() >= g.power ? '#6ee7b7' : '#c9a35a';
      mctx.fillRect(g.rect[0] * k, g.rect[1] * k, Math.max(3, g.rect[2] * k), Math.max(3, g.rect[3] * k));
    }
    for (const b of S.bots) if (b.state === 'dizzy') { mctx.fillStyle = '#ffd84a'; mctx.fillRect(b.x * k - 2, b.y * k - 2, 4, 4); }
    for (const d of S.dragons) {
      mctx.fillStyle = d.mode === 'awake' ? '#ff4d5e' : d.mode === 'return' ? '#c9a0ff' : alertColor(d.alert);
      const r = (d.type === 'mother' ? 11 : 8) + (d.mode === 'awake' ? Math.sin(t * 10) * 2 : 0);
      mctx.beginPath(); mctx.arc(d.x * k, d.y * k, r, 0, TAU); mctx.fill();
      mctx.strokeStyle = '#120c16'; mctx.lineWidth = 2; mctx.stroke();
    }
    for (const b of S.bats) { mctx.fillStyle = '#b98cff'; mctx.beginPath(); mctx.arc(b.x * k, b.y * k, 3.5, 0, TAU); mctx.fill(); }
    for (const b of S.bots) if (b.state !== 'dizzy') { mctx.fillStyle = '#f6ead0'; mctx.fillRect(b.x * k - 1.5, b.y * k - 1.5, 3, 3); }
    const g = S.group;
    mctx.fillStyle = '#fff'; mctx.strokeStyle = '#f25c66'; mctx.lineWidth = 2.5;
    mctx.beginPath(); mctx.arc(g.x * k, g.y * k, 5.5, 0, TAU); mctx.fill(); mctx.stroke();
    if (g.target) { mctx.fillStyle = '#ffd84a'; mctx.beginPath(); mctx.arc(g.target.x * k, g.target.y * k, 3.5, 0, TAU); mctx.fill(); }
    mctx.strokeStyle = 'rgba(246,234,208,0.6)'; mctx.lineWidth = 2;
    mctx.strokeRect(viewX * k, viewY * k, (W / scale) * k, (H / scale) * k);
  }

  return { resize, draw, prepareLevel, screenToWorld, worldToScreen, drawBot, get scale() { return scale; } };
})();
