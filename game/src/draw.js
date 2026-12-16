// draw.js — procedural painting of every Starpeak scene object.
// No images: each object type is a small canvas painting with layered
// shapes, shading and a soft ground shadow. Animation (clouds, aurora,
// fireflies of fountain spray, flag ripple) is a pure function of the
// shared clock t, so both panels always move in perfect sync and a
// difference can never drift.

import { PANEL_W, PANEL_H } from './levels.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function poly(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function rect(ctx, x, y, w, h, fill, r = 0) {
  ctx.beginPath();
  if (r > 0) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function line(ctx, x1, y1, x2, y2, stroke, width = 2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
}
function shadow(ctx, x, y, rx) {
  ellipse(ctx, x, y + 3, rx, rx * 0.22, 'rgba(20,26,54,0.20)');
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------- sky & landscape ----------
function drawSun(ctx, o, t) {
  const c = o.c || '#ffd75e';
  const glow = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, 74 * o.s);
  glow.addColorStop(0, 'rgba(255,225,140,0.75)');
  glow.addColorStop(1, 'rgba(255,225,140,0)');
  circle(ctx, o.x, o.y, 74 * o.s, glow);
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(t * 0.05);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    poly(ctx, [[30 * o.s, -5 * o.s], [46 * o.s, 0], [30 * o.s, 5 * o.s]], 'rgba(255,199,64,0.8)');
  }
  ctx.restore();
  circle(ctx, o.x, o.y, 27 * o.s, c);
  circle(ctx, o.x - 8 * o.s, o.y - 8 * o.s, 19 * o.s, 'rgba(255,255,255,0.35)');
}
function drawMoon(ctx, o) {
  const glow = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, 62 * o.s);
  glow.addColorStop(0, 'rgba(220,232,255,0.5)');
  glow.addColorStop(1, 'rgba(220,232,255,0)');
  circle(ctx, o.x, o.y, 62 * o.s, glow);
  if (o.v === 1) { // crescent: outer disc minus an offset inner arc
    ctx.beginPath();
    ctx.arc(o.x, o.y, 25 * o.s, Math.PI * 0.42, Math.PI * 1.58);
    ctx.quadraticCurveTo(o.x + 17 * o.s, o.y, o.x + 25 * o.s * Math.cos(Math.PI * 0.42),
      o.y + 25 * o.s * Math.sin(Math.PI * 0.42));
    ctx.closePath();
    ctx.fillStyle = '#f4f0dc'; ctx.fill();
    circle(ctx, o.x - 13 * o.s, o.y + 9 * o.s, 4 * o.s, 'rgba(190,182,150,0.7)');
    circle(ctx, o.x - 16 * o.s, o.y - 8 * o.s, 3 * o.s, 'rgba(190,182,150,0.6)');
  } else {
    circle(ctx, o.x, o.y, 25 * o.s, '#f4f0dc');
    circle(ctx, o.x - 8 * o.s, o.y - 5 * o.s, 5 * o.s, '#ddd5ba');
    circle(ctx, o.x + 9 * o.s, o.y + 8 * o.s, 4 * o.s, '#ddd5ba');
    circle(ctx, o.x + 4 * o.s, o.y - 13 * o.s, 3 * o.s, '#e6dfc6');
  }
}
function drawCloud(ctx, o, t) {
  const drift = Math.sin(t * 0.14 + o.x * 0.01) * 9;
  const x = o.x + drift, y = o.y, s = o.s, c = o.c || 'rgba(255,255,255,0.95)';
  ellipse(ctx, x, y, 42 * s, 17 * s, c);
  circle(ctx, x - 24 * s, y + 2 * s, 17 * s, c);
  circle(ctx, x + 2 * s, y - 11 * s, 22 * s, c);
  circle(ctx, x + 27 * s, y + 1 * s, 16 * s, c);
  ellipse(ctx, x + 4 * s, y + 9 * s, 34 * s, 9 * s, 'rgba(160,185,225,0.35)');
}
function drawMountain(ctx, o) {
  const w = 105 * o.s, h = 152 * o.s, x = o.x, y = o.y;
  poly(ctx, [[x - w, y], [x - w * 0.34, y - h * 0.62], [x, y - h], [x + w * 0.4, y - h * 0.58], [x + w, y]], o.c);
  poly(ctx, [[x, y - h], [x + w * 0.4, y - h * 0.58], [x + w, y], [x + w * 0.18, y]], 'rgba(20,30,70,0.16)');
  if (o.snow) {
    poly(ctx, [[x - w * 0.24, y - h * 0.76], [x, y - h], [x + w * 0.26, y - h * 0.74],
      [x + w * 0.12, y - h * 0.8], [x + w * 0.02, y - h * 0.72], [x - w * 0.1, y - h * 0.81]], '#ffffff');
  }
  line(ctx, x - w * 0.34, y - h * 0.62, x - w * 0.1, y - h * 0.2, 'rgba(255,255,255,0.25)', 3);
}
function drawHill(ctx, o) {
  ellipse(ctx, o.x, o.y + 34 * o.s, 150 * o.s, 62 * o.s, o.c);
  ellipse(ctx, o.x - 30 * o.s, o.y + 22 * o.s, 96 * o.s, 40 * o.s, 'rgba(255,255,255,0.14)');
}
function drawAurora(ctx, o, t) {
  const bands = o.v || 3;
  const colours = ['rgba(84,255,190,', 'rgba(96,200,255,', 'rgba(196,120,255,'];
  for (let b = 0; b < bands; b++) {
    ctx.beginPath();
    for (let x = -20; x <= PANEL_W + 20; x += 16) {
      const y = o.y - 46 + b * 30 + Math.sin(x * 0.011 + t * 0.5 + b * 1.7) * 17
        + Math.sin(x * 0.004 - t * 0.22) * 12;
      x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = PANEL_W + 20; x >= -20; x -= 16) {
      const y = o.y - 6 + b * 30 + Math.sin(x * 0.011 + t * 0.5 + b * 1.7) * 17
        + Math.sin(x * 0.004 - t * 0.22) * 12;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, o.y - 60 + b * 30, 0, o.y + 30 + b * 30);
    g.addColorStop(0, colours[b % 3] + '0)');
    g.addColorStop(0.45, colours[b % 3] + '0.34)');
    g.addColorStop(1, colours[b % 3] + '0)');
    ctx.fillStyle = g; ctx.fill();
  }
}
function drawPlanet(ctx, o) {
  circle(ctx, o.x, o.y, 21 * o.s, o.c);
  ctx.save(); ctx.beginPath(); ctx.arc(o.x, o.y, 21 * o.s, 0, TAU); ctx.clip();
  ellipse(ctx, o.x, o.y - 7 * o.s, 24 * o.s, 6 * o.s, 'rgba(255,255,255,0.35)');
  ellipse(ctx, o.x, o.y + 8 * o.s, 24 * o.s, 5 * o.s, 'rgba(120,60,30,0.30)');
  ctx.restore();
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(-0.32);
  ctx.beginPath(); ctx.ellipse(0, 0, 38 * o.s, 10 * o.s, 0, 0, TAU);
  ctx.strokeStyle = o.c2; ctx.lineWidth = 6 * o.s; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, 38 * o.s, 10 * o.s, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.strokeStyle = shade(o.c2.startsWith('#') ? o.c2 : '#ffd75e', -45); ctx.stroke();
  ctx.restore();
}
function drawComet(ctx, o, t) {
  const tw = 0.85 + Math.sin(t * 3.1) * 0.15;
  for (let i = 0; i < 5; i++) {
    line(ctx, o.x, o.y, o.x - (64 - i * 7) * o.s, o.y - (34 - i * 9) * o.s,
      `rgba(150,220,255,${0.5 - i * 0.09})`, (5 - i) * o.s);
  }
  circle(ctx, o.x, o.y, 9 * o.s * tw, 'rgba(190,235,255,0.45)');
  circle(ctx, o.x, o.y, 4.6 * o.s, '#ffffff');
}
function drawFirework(ctx, o, t) {
  const pulse = 0.92 + Math.sin(t * 2.4 + o.x) * 0.08;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const r1 = 13 * o.s * pulse, r2 = (34 + (i % 2) * 11) * o.s * pulse;
    line(ctx, o.x + Math.cos(a) * r1, o.y + Math.sin(a) * r1,
      o.x + Math.cos(a) * r2, o.y + Math.sin(a) * r2, o.c, 3);
    circle(ctx, o.x + Math.cos(a) * r2, o.y + Math.sin(a) * r2, 2.6, '#ffffff');
  }
  circle(ctx, o.x, o.y, 4, '#ffffff');
}

// ---------- plants & ground dressing ----------
function drawPine(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 26 * s);
  rect(ctx, x - 4 * s, y - 16 * s, 8 * s, 16 * s, '#6b4a2c');
  const layers = [[34, 0], [27, 26], [19, 50]];
  for (const [w, lift] of layers) {
    poly(ctx, [[x - w * s, y - (10 + lift) * s], [x, y - (52 + lift) * s], [x + w * s, y - (10 + lift) * s]], o.c);
    poly(ctx, [[x, y - (52 + lift) * s], [x + w * s, y - (10 + lift) * s], [x, y - (10 + lift) * s]], 'rgba(0,0,0,0.14)');
    if (o.snow) poly(ctx, [[x - w * 0.42 * s, y - (34 + lift) * s], [x, y - (52 + lift) * s], [x + w * 0.42 * s, y - (34 + lift) * s]], 'rgba(255,255,255,0.9)');
  }
}
function drawRoundTree(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 30 * s);
  poly(ctx, [[x - 5 * s, y], [x - 2 * s, y - 42 * s], [x + 3 * s, y - 42 * s], [x + 6 * s, y]], '#6b4a2c');
  line(ctx, x, y - 38 * s, x - 24 * s, y - 58 * s, '#6b4a2c', 5 * s);
  line(ctx, x, y - 40 * s, x + 26 * s, y - 60 * s, '#6b4a2c', 5 * s);
  circle(ctx, x - 26 * s, y - 62 * s, 24 * s, shade(o.c, -18));
  circle(ctx, x + 27 * s, y - 64 * s, 25 * s, shade(o.c, -8));
  circle(ctx, x, y - 84 * s, 31 * s, o.c);
  circle(ctx, x - 12 * s, y - 94 * s, 15 * s, 'rgba(255,255,255,0.18)');
  const r = rng(Math.round(x * 7 + y));
  for (let i = 0; i < 7; i++) circle(ctx, x + (r() - 0.5) * 62 * s, y - (58 + r() * 42) * s, 3.2 * s, '#e5484d');
}
function drawBush(ctx, o) {
  const s = o.s;
  shadow(ctx, o.x, o.y, 26 * s);
  circle(ctx, o.x - 18 * s, o.y - 12 * s, 16 * s, shade(o.c, -16));
  circle(ctx, o.x + 18 * s, o.y - 12 * s, 16 * s, shade(o.c, -6));
  circle(ctx, o.x, o.y - 20 * s, 20 * s, o.c);
  if (o.snow) ellipse(ctx, o.x, o.y - 34 * s, 17 * s, 7 * s, 'rgba(255,255,255,0.92)');
  const r = rng(Math.round(o.x * 3 + o.y));
  for (let i = 0; i < 5; i++) circle(ctx, o.x + (r() - 0.5) * 44 * s, o.y - (10 + r() * 20) * s, 2.6 * s, '#ffb3d1');
}
function drawFlowerPatch(ctx, o) {
  const s = o.s, r = rng(Math.round(o.x * 11 + o.y * 3));
  ellipse(ctx, o.x, o.y - 3 * s, 40 * s, 11 * s, 'rgba(30,90,45,0.35)');
  for (let i = 0; i < 11; i++) {
    const fx = o.x + (r() - 0.5) * 72 * s, fy = o.y - r() * 13 * s;
    line(ctx, fx, fy + 8 * s, fx, fy, '#2f7d43', 2);
    const col = [o.c, '#ffffff', '#ffd75e'][i % 3];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU;
      circle(ctx, fx + Math.cos(a) * 4 * s, fy + Math.sin(a) * 4 * s, 3.4 * s, col);
    }
    circle(ctx, fx, fy, 2.6 * s, '#f5a623');
  }
}
function drawMushroom(ctx, o) {
  const s = o.s;
  for (const [dx, sc] of [[-16, 0.75], [0, 1], [17, 0.62]]) {
    const x = o.x + dx * s, y = o.y, k = s * sc;
    rect(ctx, x - 4 * k, y - 15 * k, 8 * k, 15 * k, '#f2ead8', 3 * k);
    ctx.beginPath(); ctx.arc(x, y - 14 * k, 14 * k, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = o.c; ctx.fill();
    circle(ctx, x - 6 * k, y - 20 * k, 2.6 * k, '#ffffff');
    circle(ctx, x + 5 * k, y - 24 * k, 2 * k, '#ffffff');
  }
}
function drawRock(ctx, o) {
  const s = o.s, c = o.c || '#8b98ad';
  shadow(ctx, o.x, o.y, 26 * s);
  poly(ctx, [[o.x - 26 * s, o.y], [o.x - 16 * s, o.y - 20 * s], [o.x + 2 * s, o.y - 27 * s],
    [o.x + 22 * s, o.y - 14 * s], [o.x + 27 * s, o.y]], c);
  poly(ctx, [[o.x + 2 * s, o.y - 27 * s], [o.x + 22 * s, o.y - 14 * s], [o.x + 27 * s, o.y], [o.x + 4 * s, o.y]], 'rgba(0,0,0,0.15)');
  line(ctx, o.x - 14 * s, o.y - 18 * s, o.x, o.y - 24 * s, 'rgba(255,255,255,0.5)', 2.5);
}
function drawFence(ctx, o) {
  const s = o.s;
  for (let i = -2; i <= 2; i++) {
    const x = o.x + i * 24 * s;
    rect(ctx, x - 3.5 * s, o.y - 30 * s, 7 * s, 30 * s, '#9a6b3f', 2);
    poly(ctx, [[x - 4.5 * s, o.y - 30 * s], [x, o.y - 37 * s], [x + 4.5 * s, o.y - 30 * s]], '#9a6b3f');
  }
  rect(ctx, o.x - 56 * s, o.y - 25 * s, 112 * s, 6 * s, '#b07f4c');
  rect(ctx, o.x - 56 * s, o.y - 12 * s, 112 * s, 6 * s, '#b07f4c');
}
function drawPath(ctx, o) {
  const c = o.c || '#d9c49a';
  poly(ctx, [[o.x - 16, 338], [o.x + 16, 338], [o.x + 52, PANEL_H], [o.x - 52, PANEL_H]], c);
  const r = rng(42);
  for (let i = 0; i < 9; i++) {
    const y = 350 + r() * 100, spread = 14 + (y - 338) * 0.3;
    ellipse(ctx, o.x + (r() - 0.5) * spread * 1.6, y, 7 + r() * 8, 3.5, 'rgba(120,95,60,0.35)');
  }
}
function drawLake(ctx, o, t) {
  ellipse(ctx, o.x, o.y, 92 * o.s, 26 * o.s, o.c);
  ellipse(ctx, o.x, o.y - 4 * o.s, 82 * o.s, 20 * o.s, 'rgba(255,255,255,0.20)');
  for (let i = 0; i < 5; i++) {
    const y = o.y - 12 * o.s + i * 7 * o.s;
    const w = (34 + Math.sin(t * 1.6 + i * 2.1) * 10) * o.s;
    line(ctx, o.x - w, y, o.x + w * 0.7, y, 'rgba(255,214,150,0.65)', 2.4);
  }
}
function drawCrates(ctx, o) {
  const s = o.s;
  shadow(ctx, o.x, o.y, 30 * s);
  const crate = (x, y, k, c) => {
    rect(ctx, x - 17 * k, y - 30 * k, 34 * k, 30 * k, c, 2);
    ctx.strokeStyle = 'rgba(90,58,28,0.8)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(x - 17 * k, y - 30 * k, 34 * k, 30 * k);
    line(ctx, x - 17 * k, y - 30 * k, x + 17 * k, y, 'rgba(90,58,28,0.55)', 2);
    line(ctx, x + 17 * k, y - 30 * k, x - 17 * k, y, 'rgba(90,58,28,0.55)', 2);
  };
  crate(o.x - 15 * s, o.y, s, '#b07f4c');
  crate(o.x + 17 * s, o.y, s * 0.92, '#9a6b3f');
  crate(o.x + 1 * s, o.y - 29 * s, s * 0.8, '#c08d55');
}
function drawBench(ctx, o) {
  const s = o.s;
  shadow(ctx, o.x, o.y, 34 * s);
  rect(ctx, o.x - 34 * s, o.y - 34 * s, 68 * s, 7 * s, '#8a5a34', 3);
  rect(ctx, o.x - 34 * s, o.y - 23 * s, 68 * s, 7 * s, '#9a6b3f', 3);
  rect(ctx, o.x - 36 * s, o.y - 14 * s, 72 * s, 8 * s, '#8a5a34', 3);
  rect(ctx, o.x - 30 * s, o.y - 8 * s, 7 * s, 8 * s, '#4a4a55');
  rect(ctx, o.x + 23 * s, o.y - 8 * s, 7 * s, 8 * s, '#4a4a55');
}
function drawSign(ctx, o) {
  const s = o.s;
  shadow(ctx, o.x, o.y, 16 * s);
  rect(ctx, o.x - 3.5 * s, o.y - 34 * s, 7 * s, 34 * s, '#6b4a2c');
  const w = Math.max(64, (o.text || '').length * 10.5) * s;
  rect(ctx, o.x - w / 2, o.y - 52 * s, w, 27 * s, '#8a5a34', 5 * s);
  rect(ctx, o.x - w / 2 + 3 * s, o.y - 49 * s, w - 6 * s, 21 * s, '#a9713f', 4 * s);
  ctx.fillStyle = '#fff6e0';
  ctx.font = `800 ${13.5 * s}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(o.text || '', o.x, o.y - 38 * s);
}

// ---------- buildings ----------
function litWindows(ctx, x, y, s, total, lit, gap = 30) {
  for (let i = 0; i < total; i++) {
    const wx = x + (i - (total - 1) / 2) * gap * s;
    rect(ctx, wx - 9 * s, y - 12 * s, 18 * s, 24 * s, i < lit ? '#ffd75e' : '#33415e', 3 * s);
    ctx.strokeStyle = 'rgba(40,32,20,0.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(wx - 9 * s, y - 12 * s, 18 * s, 24 * s);
    line(ctx, wx, y - 12 * s, wx, y + 12 * s, 'rgba(40,32,20,0.45)', 1.6);
    if (i < lit) ellipse(ctx, wx, y, 20 * s, 22 * s, 'rgba(255,215,94,0.20)');
  }
}
function drawObservatory(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 92 * s);
  rect(ctx, x - 82 * s, y - 58 * s, 164 * s, 58 * s, o.c, 4 * s);
  rect(ctx, x - 82 * s, y - 58 * s, 164 * s, 10 * s, shade(o.c, -26));
  for (let i = 0; i < 5; i++) line(ctx, x - 82 * s, y - (44 - i * 11) * s, x + 82 * s, y - (44 - i * 11) * s, 'rgba(90,100,130,0.20)', 1.6);
  // dome with an open slit and the great telescope poking out
  ctx.beginPath(); ctx.arc(x, y - 56 * s, 56 * s, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = o.c2; ctx.fill();
  ctx.beginPath(); ctx.arc(x - 16 * s, y - 56 * s, 44 * s, Math.PI, Math.PI * 1.55);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 7 * s; ctx.stroke();
  poly(ctx, [[x + 6 * s, y - 112 * s], [x + 30 * s, y - 112 * s], [x + 38 * s, y - 56 * s], [x + 14 * s, y - 56 * s]], '#16213f');
  ctx.save(); ctx.translate(x + 22 * s, y - 84 * s); ctx.rotate(-0.62);
  rect(ctx, -8 * s, -46 * s, 16 * s, 58 * s, '#e8eef8', 6 * s);
  rect(ctx, -10 * s, -50 * s, 20 * s, 12 * s, '#33415e', 4 * s);
  circle(ctx, 0, -44 * s, 5.5 * s, '#7ee8fa');
  ctx.restore();
  circle(ctx, x, y - 116 * s, 5 * s, '#ffd75e');
  line(ctx, x, y - 112 * s, x, y - 122 * s, '#33415e', 2.4);
  litWindows(ctx, x - 34 * s, y - 26 * s, s, 2, Math.min(2, o.v || 2), 40);
  litWindows(ctx, x + 44 * s, y - 26 * s, s, 2, Math.max(0, (o.v || 2) - 2), 40);
  rect(ctx, x - 11 * s, y - 40 * s, 22 * s, 40 * s, '#5d4a34', 8 * s);
  circle(ctx, x + 6 * s, y - 20 * s, 2.6 * s, '#ffd75e');
  const tw = 0.6 + Math.sin(t * 2.6) * 0.4;
  circle(ctx, x, y - 116 * s, 9 * s, `rgba(255,215,94,${0.25 * tw})`);
}
function drawCabin(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 58 * s);
  rect(ctx, x - 50 * s, y - 52 * s, 100 * s, 52 * s, o.c, 3 * s);
  for (let i = 0; i < 4; i++) line(ctx, x - 50 * s, y - (40 - i * 12) * s, x + 50 * s, y - (40 - i * 12) * s, 'rgba(60,36,16,0.4)', 2.2);
  poly(ctx, [[x - 60 * s, y - 50 * s], [x, y - 88 * s], [x + 60 * s, y - 50 * s]], o.c2);
  poly(ctx, [[x, y - 88 * s], [x + 60 * s, y - 50 * s], [x, y - 50 * s]], 'rgba(0,0,0,0.16)');
  rect(ctx, x + 28 * s, y - 86 * s, 13 * s, 26 * s, '#7d7d88');
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.22 + i / 3) % 1;
    circle(ctx, x + (34 + ph * 16) * s, y - (92 + ph * 30) * s, (5 + ph * 8) * s,
      `rgba(240,244,250,${0.75 * (1 - ph)})`);
  }
  litWindows(ctx, x, y - 28 * s, s * 0.92, 3, o.v || 2, 34);
  rect(ctx, x - 10 * s, y - 34 * s, 20 * s, 34 * s, '#4a3220', 6 * s);
}
function drawHouse(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 56 * s);
  rect(ctx, x - 48 * s, y - 62 * s, 96 * s, 62 * s, o.c, 3 * s);
  rect(ctx, x + 26 * s, y - 96 * s, 13 * s, 30 * s, '#9a8a7a');
  poly(ctx, [[x - 58 * s, y - 60 * s], [x, y - 102 * s], [x + 58 * s, y - 60 * s]], o.c2);
  poly(ctx, [[x, y - 102 * s], [x + 58 * s, y - 60 * s], [x, y - 60 * s]], 'rgba(0,0,0,0.15)');
  litWindows(ctx, x, y - 38 * s, s * 0.9, 3, o.v || 2, 34);
  rect(ctx, x - 10 * s, y - 32 * s, 20 * s, 32 * s, '#5d4a34', 7 * s);
  circle(ctx, x + 5 * s, y - 16 * s, 2.4 * s, '#ffd75e');
}
function drawTower(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 40 * s);
  rect(ctx, x - 32 * s, y - 132 * s, 64 * s, 132 * s, o.c, 3 * s);
  for (let i = 0; i < 6; i++) line(ctx, x - 32 * s, y - (20 + i * 20) * s, x + 32 * s, y - (20 + i * 20) * s, 'rgba(120,100,70,0.28)', 1.8);
  poly(ctx, [[x - 42 * s, y - 130 * s], [x, y - 178 * s], [x + 42 * s, y - 130 * s]], o.c2);
  circle(ctx, x, y - 182 * s, 4.5 * s, '#ffd75e');
  // clock face; v is the hour it shows
  circle(ctx, x, y - 114 * s, 21 * s, '#fff8e6');
  ctx.beginPath(); ctx.arc(x, y - 114 * s, 21 * s, 0, TAU);
  ctx.strokeStyle = '#5d4a34'; ctx.lineWidth = 3.4 * s; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    circle(ctx, x + Math.sin(a) * 16.5 * s, y - 114 * s - Math.cos(a) * 16.5 * s, 1.7 * s, '#5d4a34');
  }
  const hourA = ((o.v || 12) % 12) / 12 * TAU;
  line(ctx, x, y - 114 * s, x + Math.sin(hourA) * 11 * s, y - 114 * s - Math.cos(hourA) * 11 * s, '#26304a', 3.6 * s);
  line(ctx, x, y - 114 * s, x, y - 129 * s, '#26304a', 2.6 * s);
  circle(ctx, x, y - 114 * s, 2.6 * s, '#e5484d');
  litWindows(ctx, x, y - 62 * s, s * 0.85, 1, 1);
  rect(ctx, x - 11 * s, y - 38 * s, 22 * s, 38 * s, '#5d4a34', 9 * s);
}
function drawStall(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 52 * s);
  rect(ctx, x - 46 * s, y - 34 * s, 92 * s, 34 * s, '#8a5a34', 3 * s);
  rect(ctx, x - 50 * s, y - 40 * s, 100 * s, 9 * s, '#a9713f', 3 * s);
  line(ctx, x - 46 * s, y - 34 * s, x - 46 * s, y - 66 * s, '#6b4a2c', 5 * s);
  line(ctx, x + 46 * s, y - 34 * s, x + 46 * s, y - 66 * s, '#6b4a2c', 5 * s);
  for (let i = 0; i < 6; i++) {
    const x0 = x - 56 * s + i * 18.7 * s;
    poly(ctx, [[x0, y - 64 * s], [x0 + 9 * s, y - 84 * s], [x0 + 18.7 * s, y - 64 * s],
      [x0 + 14 * s, y - 56 * s], [x0 + 4.7 * s, y - 56 * s]], i % 2 ? o.c2 : o.c);
  }
  const goods = ['#e5484d', '#f5821f', '#ffd75e', '#57c46a', '#8e5bd6', '#ff7eb6'];
  goods.forEach((c, i) => {
    const gx = x - 36 * s + i * 14.5 * s;
    circle(ctx, gx, y - 46 * s, 6.5 * s, c);
    circle(ctx, gx - 2 * s, y - 48 * s, 2 * s, 'rgba(255,255,255,0.55)');
  });
}
function drawFountain(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, jet = [0, 30, 46, 62][o.v || 2] * s;
  shadow(ctx, x, y, 58 * s);
  ellipse(ctx, x, y - 8 * s, 56 * s, 17 * s, '#8fa3c4');
  ellipse(ctx, x, y - 12 * s, 50 * s, 14 * s, '#b9d4f2');
  ellipse(ctx, x, y - 13 * s, 42 * s, 10 * s, '#7ec8f2');
  rect(ctx, x - 6 * s, y - 44 * s, 12 * s, 34 * s, '#8fa3c4');
  ellipse(ctx, x, y - 44 * s, 22 * s, 7 * s, '#a8bce0');
  for (const dir of [-1, -0.45, 0, 0.45, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 48 * s);
    ctx.quadraticCurveTo(x + dir * jet * 0.55, y - 48 * s - jet,
      x + dir * jet * 0.95, y - 16 * s);
    ctx.strokeStyle = 'rgba(190,230,255,0.85)'; ctx.lineWidth = 3 * s; ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const ph = (t * 0.9 + i / 8) % 1;
    const dir = [-1, -0.45, 0.45, 1][i % 4];
    circle(ctx, x + dir * jet * ph * 0.95, y - 48 * s - Math.sin(ph * Math.PI) * jet + ph * 30 * s,
      2.2 * s, 'rgba(220,242,255,0.9)');
  }
}
function drawTent(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 58 * s);
  poly(ctx, [[x - 58 * s, y], [x, y - 62 * s], [x + 58 * s, y]], o.c);
  poly(ctx, [[x, y - 62 * s], [x + 58 * s, y], [x + 8 * s, y]], o.c2);
  poly(ctx, [[x - 17 * s, y], [x + 2 * s, y - 40 * s], [x + 21 * s, y]], '#2c2348');
  poly(ctx, [[x - 17 * s, y], [x + 2 * s, y - 40 * s], [x - 2 * s, y]], '#ffd75e');
  line(ctx, x, y - 62 * s, x, y - 78 * s, '#6b4a2c', 3);
  poly(ctx, [[x, y - 78 * s], [x + 20 * s, y - 72 * s], [x, y - 66 * s]], '#e5484d');
  line(ctx, x - 58 * s, y, x - 72 * s, y + 4 * s, 'rgba(60,40,20,0.7)', 2);
  line(ctx, x + 58 * s, y, x + 72 * s, y + 4 * s, 'rgba(60,40,20,0.7)', 2);
}
function drawCampfire(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, k = (o.v === 1 ? 0.55 : 1) * s;
  ellipse(ctx, x, y - 2 * s, 34 * s, 10 * s, 'rgba(255,150,60,0.30)');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI;
    circle(ctx, x + Math.cos(a) * 26 * s, y - Math.sin(a) * 6 * s, 5.5 * s, '#7d8595');
  }
  line(ctx, x - 18 * s, y - 2 * s, x + 14 * s, y - 12 * s, '#6b4a2c', 6 * s);
  line(ctx, x + 18 * s, y - 2 * s, x - 14 * s, y - 12 * s, '#59391f', 6 * s);
  const flick = 1 + Math.sin(t * 9) * 0.09 + Math.sin(t * 23) * 0.05;
  const flame = (w, h, c, dx) => {
    ctx.beginPath();
    ctx.moveTo(x + dx - w * k, y - 8 * s);
    ctx.quadraticCurveTo(x + dx - w * k, y - h * 0.55 * k * flick, x + dx, y - h * k * flick);
    ctx.quadraticCurveTo(x + dx + w * k, y - h * 0.55 * k * flick, x + dx + w * k, y - 8 * s);
    ctx.closePath(); ctx.fillStyle = c; ctx.fill();
  };
  flame(17, 52, '#f5821f', 0);
  flame(11, 40, '#ffb347', -3 * s);
  flame(6, 27, '#ffe9a8', 2 * s);
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.55 + i / 5) % 1;
    circle(ctx, x + Math.sin(ph * 9 + i) * 12 * s, y - (30 + ph * 44) * s, 2 * s,
      `rgba(255,190,90,${0.9 * (1 - ph)})`);
  }
}

// ---------- instruments & props ----------
function drawFlagpole(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 14 * s);
  line(ctx, x, y, x, y - 84 * s, '#5d6a85', 4 * s);
  circle(ctx, x, y - 86 * s, 4 * s, '#ffd75e');
  const wave = Math.sin(t * 4.2 + x) * 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(x, y - 84 * s);
  ctx.quadraticCurveTo(x + dir * 20 * s, y - 88 * s + wave, x + dir * 40 * s, y - 80 * s + wave * 1.6);
  ctx.quadraticCurveTo(x + dir * 20 * s, y - 70 * s + wave, x, y - 64 * s);
  ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
  circle(ctx, x + dir * 15 * s, y - 76 * s + wave * 0.5, 5 * s, 'rgba(255,255,255,0.9)');
}
function drawTelescope(ctx, o) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 26 * s);
  line(ctx, x, y - 30 * s, x - 20 * s, y, '#4a4a55', 4 * s);
  line(ctx, x, y - 30 * s, x + 20 * s, y, '#4a4a55', 4 * s);
  line(ctx, x, y - 30 * s, x + 2 * s, y, '#3a3a45', 4 * s);
  ctx.save(); ctx.translate(x, y - 36 * s); ctx.rotate(dir * -0.55);
  rect(ctx, -30 * s, -8 * s, 62 * s, 16 * s, o.c, 7 * s);
  rect(ctx, 24 * s, -10 * s, 12 * s, 20 * s, '#33415e', 4 * s);
  circle(ctx, 34 * s, 0, 6 * s, '#7ee8fa');
  rect(ctx, -38 * s, -4 * s, 10 * s, 8 * s, '#33415e', 3 * s);
  ctx.restore();
}
function drawDish(ctx, o) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 34 * s);
  poly(ctx, [[x - 16 * s, y], [x - 4 * s, y - 34 * s], [x + 6 * s, y - 34 * s], [x + 18 * s, y]], '#7d8fb0');
  ctx.save(); ctx.translate(x, y - 42 * s); ctx.rotate(dir * -0.5);
  ctx.beginPath(); ctx.ellipse(0, 0, 42 * s, 30 * s, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -3 * s, 34 * s, 22 * s, 0, Math.PI * 0.1, Math.PI * 0.9);
  ctx.closePath(); ctx.fillStyle = shade('#c8d4e8', -34); ctx.fill();
  line(ctx, 0, 0, 0, -34 * s, '#5d6a85', 3.4 * s);
  circle(ctx, 0, -36 * s, 5 * s, '#e5484d');
  ctx.restore();
}
function drawCablecar(ctx, o, t) {
  const s = o.s;
  line(ctx, -10, o.y - 44 * s, PANEL_W + 10, o.y + 6 * s, '#4a5878', 3);
  line(ctx, -10, o.y - 36 * s, PANEL_W + 10, o.y + 14 * s, 'rgba(74,88,120,0.5)', 2);
  const gondola = (gx, c) => {
    const cableY = o.y - 44 * s + (gx + 10) / (PANEL_W + 20) * 50 * s;
    const sway = Math.sin(t * 0.9 + gx * 0.02) * 2.4;
    line(ctx, gx, cableY, gx + sway, cableY + 30 * s, '#4a5878', 4 * s);
    const x = gx + sway, y = cableY + 30 * s;
    rect(ctx, x - 27 * s, y, 54 * s, 42 * s, c, 9 * s);
    rect(ctx, x - 27 * s, y, 54 * s, 13 * s, shade(c, -30), 6 * s);
    rect(ctx, x - 20 * s, y + 16 * s, 17 * s, 17 * s, '#dff2ff', 3 * s);
    rect(ctx, x + 3 * s, y + 16 * s, 17 * s, 17 * s, '#dff2ff', 3 * s);
    circle(ctx, x - 11 * s, y + 26 * s, 5 * s, '#f2c49b');
    circle(ctx, x + 12 * s, y + 26 * s, 5 * s, '#c98d5f');
  };
  gondola(o.x - 104 * s, o.c);
  gondola(o.x + 104 * s, o.c2);
}
function drawWeatherStation(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 18 * s);
  line(ctx, x, y, x, y - 66 * s, '#5d6a85', 4.4 * s);
  rect(ctx, x - 15 * s, y - 46 * s, 30 * s, 22 * s, '#e8eef8', 3 * s);
  for (let i = 0; i < 3; i++) line(ctx, x - 11 * s, y - (40 - i * 6) * s, x + 11 * s, y - (40 - i * 6) * s, '#93a5c4', 2.4);
  // spinning wind cups
  ctx.save(); ctx.translate(x, y - 62 * s); ctx.rotate(t * 2.6);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(TAU / 3);
    line(ctx, 0, 0, 15 * s, 0, '#5d6a85', 2.6 * s);
    ctx.beginPath(); ctx.arc(17 * s, 0, 6.5 * s, -Math.PI / 2, Math.PI / 2);
    ctx.fillStyle = '#e5484d'; ctx.fill();
  }
  ctx.restore();
  // vane arrow pointing with (or against) the wind
  line(ctx, x - dir * 22 * s, y - 78 * s, x + dir * 22 * s, y - 78 * s, '#33415e', 3.4 * s);
  poly(ctx, [[x + dir * 30 * s, y - 78 * s], [x + dir * 16 * s, y - 85 * s], [x + dir * 16 * s, y - 71 * s]], '#ffd75e');
  poly(ctx, [[x - dir * 22 * s, y - 86 * s], [x - dir * 12 * s, y - 78 * s], [x - dir * 22 * s, y - 70 * s]], '#3a7bd5');
}
function drawLamp(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 13 * s);
  line(ctx, x, y, x, y - 52 * s, '#33415e', 4.4 * s);
  poly(ctx, [[x - 11 * s, y - 58 * s], [x, y - 70 * s], [x + 11 * s, y - 58 * s]], '#26304a');
  if (o.glow) {
    const flick = 0.85 + Math.sin(t * 5.3 + x) * 0.15;
    const g = ctx.createRadialGradient(x, y - 50 * s, 2, x, y - 50 * s, 44 * s);
    g.addColorStop(0, o.c + 'cc'); g.addColorStop(1, o.c + '00');
    ctx.save(); ctx.globalAlpha = 0.55 * flick;
    circle(ctx, x, y - 50 * s, 44 * s, g); ctx.restore();
  }
  circle(ctx, x, y - 50 * s, 9 * s, o.c);
  circle(ctx, x - 3 * s, y - 53 * s, 3 * s, 'rgba(255,255,255,0.85)');
  rect(ctx, x - 8 * s, y - 6 * s, 16 * s, 6 * s, '#26304a', 2);
}
function drawBunting(ctx, o, t) {
  const s = o.s, n = o.v || 9;
  const cols = ['#e5484d', '#ffd75e', '#12b5a5', '#3a7bd5', '#ff7eb6', '#f5821f'];
  const x0 = o.x - 205 * s, x1 = o.x + 205 * s, sag = 34 * s;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const u = i / 32, x = x0 + (x1 - x0) * u;
    const y = o.y + Math.sin(u * Math.PI) * sag;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.strokeStyle = 'rgba(40,36,60,0.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u;
    const y = o.y + Math.sin(u * Math.PI) * sag;
    const sway = Math.sin(t * 2.2 + i * 1.3) * 2.2;
    if (o.glow) {
      const g = ctx.createRadialGradient(x, y + 9 * s, 1, x, y + 9 * s, 17 * s);
      g.addColorStop(0, 'rgba(255,215,94,0.85)'); g.addColorStop(1, 'rgba(255,215,94,0)');
      circle(ctx, x, y + 9 * s, 17 * s, g);
      circle(ctx, x, y + 9 * s, 4.6 * s, '#ffe9a8');
    } else {
      poly(ctx, [[x - 11 * s, y], [x + 11 * s, y], [x + sway, y + 24 * s]], cols[i % cols.length]);
    }
  }
}
function drawKite(ctx, o, t) {
  const bob = Math.sin(t * 1.7 + o.x) * 5;
  const x = o.x, y = o.y + bob, s = o.s;
  ctx.beginPath();
  ctx.moveTo(x, y + 26 * s);
  ctx.quadraticCurveTo(x - 26 * s, y + 78 * s, x - 58 * s, y + 128 * s);
  ctx.strokeStyle = 'rgba(60,70,100,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  poly(ctx, [[x, y - 30 * s], [x + 23 * s, y], [x, y + 34 * s], [x - 23 * s, y]], o.c);
  poly(ctx, [[x, y - 30 * s], [x + 23 * s, y], [x, y]], o.c2);
  poly(ctx, [[x, y + 34 * s], [x - 23 * s, y], [x, y]], shade(o.c, -34));
  for (let i = 0; i < 4; i++) {
    const u = (i + 1) / 5;
    const tx = x - 26 * s * u * u - 8 * s * u, ty = y + (34 + i * 22) * s;
    poly(ctx, [[tx - 7 * s, ty], [tx + 7 * s, ty], [tx, ty + 9 * s]], i % 2 ? o.c2 : o.c);
  }
}
function drawBalloon(ctx, o, t) {
  const bob = Math.sin(t * 0.8 + o.x) * 6;
  const x = o.x, y = o.y + bob, s = o.s, stripes = o.v || 4;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + 34 * s);
  ctx.bezierCurveTo(x - 40 * s, y + 8 * s, x - 36 * s, y - 42 * s, x, y - 46 * s);
  ctx.bezierCurveTo(x + 36 * s, y - 42 * s, x + 40 * s, y + 8 * s, x, y + 34 * s);
  ctx.clip();
  rect(ctx, x - 42 * s, y - 48 * s, 84 * s, 84 * s, o.c2);
  for (let i = 0; i < stripes; i++) {
    const sx = x + (i - (stripes - 1) / 2) * (66 / stripes) * s;
    ellipse(ctx, sx, y - 6 * s, (30 / stripes) * s, 46 * s, o.c);
  }
  ellipse(ctx, x - 14 * s, y - 24 * s, 12 * s, 20 * s, 'rgba(255,255,255,0.30)');
  ctx.restore();
  line(ctx, x - 13 * s, y + 30 * s, x - 10 * s, y + 48 * s, '#6b4a2c', 2.2);
  line(ctx, x + 13 * s, y + 30 * s, x + 10 * s, y + 48 * s, '#6b4a2c', 2.2);
  rect(ctx, x - 12 * s, y + 48 * s, 24 * s, 17 * s, '#a9713f', 3 * s);
  circle(ctx, x, y + 46 * s, 5.5 * s, '#f2c49b');
}
function drawBoat(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y + Math.sin(t * 1.4 + x) * 2;
  poly(ctx, [[x - 38 * s, y], [x + 38 * s, y], [x + 26 * s, y + 16 * s], [x - 26 * s, y + 16 * s]], o.c);
  rect(ctx, x - 40 * s, y - 5 * s, 80 * s, 7 * s, shade(o.c, -36), 3 * s);
  line(ctx, x, y - 4 * s, x, y - 52 * s, '#6b4a2c', 3.6 * s);
  poly(ctx, [[x + 3 * s, y - 50 * s], [x + 3 * s, y - 8 * s], [x + 30 * s, y - 8 * s]], '#fff6e0');
  poly(ctx, [[x - 3 * s, y - 44 * s], [x - 3 * s, y - 8 * s], [x - 24 * s, y - 8 * s]], '#ffd75e');
  poly(ctx, [[x, y - 52 * s], [x + 16 * s, y - 47 * s], [x, y - 42 * s]], '#e5484d');
}
function drawSnowman(ctx, o) {
  const s = o.s, x = o.x, y = o.y;
  shadow(ctx, x, y, 30 * s);
  circle(ctx, x, y - 18 * s, 24 * s, '#ffffff');
  circle(ctx, x, y - 50 * s, 17 * s, '#ffffff');
  circle(ctx, x, y - 74 * s, 12.5 * s, '#ffffff');
  ellipse(ctx, x - 8 * s, y - 26 * s, 13 * s, 15 * s, 'rgba(170,200,235,0.35)');
  line(ctx, x - 14 * s, y - 54 * s, x - 34 * s, y - 68 * s, '#6b4a2c', 3.6 * s);
  line(ctx, x + 14 * s, y - 54 * s, x + 34 * s, y - 44 * s, '#6b4a2c', 3.6 * s);
  rect(ctx, x - 13 * s, y - 66 * s, 26 * s, 9 * s, o.c, 4 * s);
  rect(ctx, x + 5 * s, y - 60 * s, 9 * s, 20 * s, shade(o.c, -26), 4 * s);
  circle(ctx, x - 4.5 * s, y - 78 * s, 1.9 * s, '#26304a');
  circle(ctx, x + 4.5 * s, y - 78 * s, 1.9 * s, '#26304a');
  poly(ctx, [[x, y - 74 * s], [x + 15 * s, y - 71 * s], [x, y - 68 * s]], '#f5821f');
  circle(ctx, x, y - 50 * s, 2.4 * s, '#26304a');
  circle(ctx, x, y - 40 * s, 2.4 * s, '#26304a');
  rect(ctx, x - 11 * s, y - 92 * s, 22 * s, 5 * s, '#26304a', 2);
  rect(ctx, x - 8 * s, y - 106 * s, 16 * s, 15 * s, '#33415e', 2);
}

// ---------- creatures & people ----------
function drawBird(ctx, o, t) {
  const s = o.s, flap = Math.sin(t * 7 + o.x * 0.4) * 7 * s;
  const x = o.x + Math.sin(t * 0.6 + o.y) * 8, y = o.y + Math.cos(t * 1.1 + o.x) * 3;
  ctx.beginPath();
  ctx.moveTo(x - 17 * s, y - flap);
  ctx.quadraticCurveTo(x - 6 * s, y + 4 * s, x, y);
  ctx.quadraticCurveTo(x + 6 * s, y + 4 * s, x + 17 * s, y - flap);
  ctx.strokeStyle = o.c || '#33506e'; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round'; ctx.stroke();
  ellipse(ctx, x, y + 2 * s, 7 * s, 4.4 * s, o.c || '#33506e');
  circle(ctx, x + 7 * s, y, 3.6 * s, o.c || '#33506e');
  poly(ctx, [[x + 10 * s, y], [x + 16 * s, y + 1.6 * s], [x + 10 * s, y + 3 * s]], '#f5a623');
}
function drawOwl(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, blink = (t % 3.7) > 3.55 ? 0.15 : 1;
  line(ctx, x - 26 * s, y + 16 * s, x + 26 * s, y + 13 * s, '#6b4a2c', 5 * s);
  ellipse(ctx, x, y, 15 * s, 19 * s, o.c);
  ellipse(ctx, x, y + 6 * s, 9.5 * s, 12 * s, '#e8dcc2');
  poly(ctx, [[x - 13 * s, y - 14 * s], [x - 6 * s, y - 24 * s], [x - 2 * s, y - 13 * s]], o.c);
  poly(ctx, [[x + 13 * s, y - 14 * s], [x + 6 * s, y - 24 * s], [x + 2 * s, y - 13 * s]], o.c);
  circle(ctx, x - 6 * s, y - 8 * s, 6 * s, '#ffffff');
  circle(ctx, x + 6 * s, y - 8 * s, 6 * s, '#ffffff');
  ellipse(ctx, x - 6 * s, y - 8 * s, 3 * s, 3 * s * blink, '#26304a');
  ellipse(ctx, x + 6 * s, y - 8 * s, 3 * s, 3 * s * blink, '#26304a');
  poly(ctx, [[x - 3 * s, y - 2 * s], [x + 3 * s, y - 2 * s], [x, y + 3 * s]], '#f5a623');
  ellipse(ctx, x - 14 * s, y + 4 * s, 5 * s, 12 * s, shade(o.c, -30), 0.25);
  ellipse(ctx, x + 14 * s, y + 4 * s, 5 * s, 12 * s, shade(o.c, -30), -0.25);
}
function drawFox(ctx, o) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 30 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  // bushy tail with a white tip
  ctx.beginPath();
  ctx.moveTo(-18 * s, -16 * s);
  ctx.quadraticCurveTo(-44 * s, -26 * s, -46 * s, -6 * s);
  ctx.quadraticCurveTo(-34 * s, 2 * s, -16 * s, -4 * s);
  ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
  circle(ctx, -43 * s, -8 * s, 7 * s, '#ffffff');
  ellipse(ctx, 0, -15 * s, 24 * s, 13 * s, o.c);
  ellipse(ctx, 4 * s, -9 * s, 16 * s, 8 * s, '#fff1e0');
  for (const lx of [-15, -6, 12, 20]) rect(ctx, lx * s - 2.6 * s, -13 * s, 5.2 * s, 13 * s, shade(o.c, -42), 2);
  circle(ctx, 26 * s, -26 * s, 11.5 * s, o.c);
  poly(ctx, [[18 * s, -34 * s], [20 * s, -47 * s], [27 * s, -36 * s]], o.c);
  poly(ctx, [[28 * s, -36 * s], [34 * s, -47 * s], [36 * s, -33 * s]], o.c);
  poly(ctx, [[32 * s, -22 * s], [44 * s, -18 * s], [31 * s, -14 * s]], '#fff1e0');
  circle(ctx, 43 * s, -18.5 * s, 2.6 * s, '#26304a');
  circle(ctx, 29 * s, -28 * s, 2.2 * s, '#26304a');
  ctx.restore();
}
function drawDeer(ctx, o) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 32 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  for (const lx of [-20, -11, 14, 23]) {
    line(ctx, lx * s, -26 * s, lx * s, 0, shade(o.c, -30), 5 * s);
    rect(ctx, lx * s - 3.4 * s, -3.4 * s, 7 * s, 3.6 * s, '#4a3220');
  }
  ellipse(ctx, 0, -36 * s, 30 * s, 16 * s, o.c);
  ellipse(ctx, -2 * s, -29 * s, 20 * s, 9 * s, '#e8d0ae');
  const r = rng(7);
  for (let i = 0; i < 6; i++) circle(ctx, (-18 + r() * 34) * s, (-44 + r() * 13) * s, 2.6 * s, 'rgba(255,246,230,0.85)');
  poly(ctx, [[-28 * s, -44 * s], [-38 * s, -34 * s], [-27 * s, -30 * s]], '#fff6e0');
  ctx.save(); ctx.translate(26 * s, -44 * s); ctx.rotate(-0.5);
  rect(ctx, -6 * s, -26 * s, 13 * s, 30 * s, o.c, 6 * s);
  ctx.restore();
  ellipse(ctx, 42 * s, -66 * s, 12 * s, 8.5 * s, o.c, 0.35);
  poly(ctx, [[50 * s, -62 * s], [60 * s, -58 * s], [49 * s, -54 * s]], '#e8d0ae');
  circle(ctx, 59 * s, -58 * s, 2.6 * s, '#26304a');
  circle(ctx, 44 * s, -68 * s, 2.3 * s, '#26304a');
  ellipse(ctx, 34 * s, -72 * s, 7 * s, 3.6 * s, shade(o.c, -18), -0.6);
  for (const m of [0, 1]) {
    const bx = (38 - m * 6) * s, by = -74 * s;
    line(ctx, bx, by, bx - 4 * s, by - 20 * s, '#8a6a45', 3.2 * s);
    line(ctx, bx - 2 * s, by - 11 * s, bx - 12 * s, by - 17 * s, '#8a6a45', 2.6 * s);
    line(ctx, bx - 4 * s, by - 20 * s, bx - 13 * s, by - 26 * s, '#8a6a45', 2.6 * s);
    line(ctx, bx - 3 * s, by - 16 * s, bx + 4 * s, by - 25 * s, '#8a6a45', 2.6 * s);
  }
  ctx.restore();
}
function drawDog(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 26 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const wag = Math.sin(t * 9 + x) * 5 * s;
  ctx.beginPath();
  ctx.moveTo(-19 * s, -20 * s);
  ctx.quadraticCurveTo(-32 * s, -34 * s + wag, -28 * s, -42 * s + wag);
  ctx.strokeStyle = o.c; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.stroke();
  for (const lx of [-14, -5, 11, 19]) rect(ctx, lx * s - 2.6 * s, -14 * s, 5.2 * s, 14 * s, shade(o.c, -34), 2);
  ellipse(ctx, 0, -21 * s, 23 * s, 13 * s, o.c);
  ellipse(ctx, -6 * s, -26 * s, 10 * s, 7 * s, 'rgba(255,255,255,0.55)');
  circle(ctx, 25 * s, -32 * s, 11 * s, o.c);
  ellipse(ctx, 19 * s, -30 * s, 5 * s, 11 * s, shade(o.c, -46), 0.3);
  poly(ctx, [[31 * s, -30 * s], [43 * s, -26 * s], [30 * s, -21 * s]], shade(o.c, 26));
  circle(ctx, 42 * s, -26.5 * s, 2.8 * s, '#26304a');
  circle(ctx, 28 * s, -35 * s, 2.2 * s, '#26304a');
  rect(ctx, 15 * s, -27 * s, 7 * s, 12 * s, '#e5484d', 3);
  ctx.restore();
}
function drawDuck(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y + Math.sin(t * 2 + x) * 1.4, dir = o.flip ? -1 : 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  ellipse(ctx, 0, 3 * s, 19 * s, 4.6 * s, 'rgba(90,150,210,0.45)');
  ellipse(ctx, 0, -4 * s, 16 * s, 9.5 * s, o.c || '#ffffff');
  poly(ctx, [[-14 * s, -8 * s], [-24 * s, -15 * s], [-12 * s, -2 * s]], o.c || '#ffffff');
  ellipse(ctx, -2 * s, -6 * s, 9 * s, 5.4 * s, 'rgba(150,170,200,0.55)', -0.2);
  circle(ctx, 14 * s, -14 * s, 7.4 * s, o.c || '#ffffff');
  poly(ctx, [[20 * s, -15 * s], [30 * s, -12 * s], [20 * s, -9 * s]], '#f5821f');
  circle(ctx, 16 * s, -16 * s, 1.9 * s, '#26304a');
  ctx.restore();
}
function drawPerson(ctx, o, t) {
  const s = o.s, x = o.x, y = o.y, dir = o.flip ? -1 : 1;
  shadow(ctx, x, y, 17 * s);
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  if (o.v === 1) { // skier: skis and poles
    line(ctx, -20 * s, 1 * s, 26 * s, 1 * s, '#e5484d', 3.6 * s);
    line(ctx, -16 * s, 4.6 * s, 30 * s, 4.6 * s, '#3a7bd5', 3.6 * s);
    line(ctx, 12 * s, -26 * s, 24 * s, 0, '#5d6a85', 2.6 * s);
    line(ctx, -12 * s, -26 * s, -22 * s, 0, '#5d6a85', 2.6 * s);
  }
  rect(ctx, -9 * s, -20 * s, 7.4 * s, 20 * s, '#33415e', 3);
  rect(ctx, 2 * s, -20 * s, 7.4 * s, 20 * s, '#26304a', 3);
  rect(ctx, -11 * s, -3 * s, 10 * s, 4.4 * s, '#4a3220', 2);
  rect(ctx, 1 * s, -3 * s, 10 * s, 4.4 * s, '#4a3220', 2);
  // coat
  ctx.beginPath();
  ctx.moveTo(-12 * s, -16 * s);
  ctx.quadraticCurveTo(-14 * s, -42 * s, -8 * s, -48 * s);
  ctx.lineTo(9 * s, -48 * s);
  ctx.quadraticCurveTo(14 * s, -42 * s, 12 * s, -16 * s);
  ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
  rect(ctx, -12 * s, -22 * s, 24 * s, 5 * s, shade(o.c, -40));
  const swing = Math.sin(t * 2.1 + x * 0.05) * 3 * s;
  line(ctx, -11 * s, -44 * s, -17 * s, -24 * s + swing, shade(o.c, -24), 6.4 * s);
  line(ctx, 11 * s, -44 * s, 17 * s, -24 * s - swing, shade(o.c, -24), 6.4 * s);
  circle(ctx, -17 * s, -23 * s + swing, 3.8 * s, '#f2c49b');
  circle(ctx, 17 * s, -23 * s - swing, 3.8 * s, '#f2c49b');
  // scarf + head + bobble hat (c2)
  rect(ctx, -8 * s, -52 * s, 17 * s, 7 * s, o.c2, 3.4 * s);
  rect(ctx, 4 * s, -47 * s, 6.4 * s, 15 * s, shade(o.c2.startsWith('#') ? o.c2 : '#ffd75e', -28), 3 * s);
  circle(ctx, 0, -59 * s, 10 * s, '#f2c49b');
  ctx.beginPath(); ctx.arc(0, -61 * s, 10.4 * s, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = o.c2; ctx.fill();
  rect(ctx, -11 * s, -64 * s, 22 * s, 5.4 * s, shade(o.c2.startsWith('#') ? o.c2 : '#ffd75e', -30), 2.6 * s);
  circle(ctx, 0, -73 * s, 4 * s, '#ffffff');
  circle(ctx, -3.6 * s, -58 * s, 1.6 * s, '#26304a');
  circle(ctx, 3.8 * s, -58 * s, 1.6 * s, '#26304a');
  ctx.beginPath(); ctx.arc(0, -54.5 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#a86a45'; ctx.lineWidth = 1.8 * s; ctx.stroke();
  circle(ctx, -7 * s, -54 * s, 2.6 * s, 'rgba(255,140,140,0.6)');
  circle(ctx, 7.4 * s, -54 * s, 2.6 * s, 'rgba(255,140,140,0.6)');
  ctx.restore();
}

// ---------- scene assembly ----------
const PAINTERS = {
  sun: drawSun, moon: drawMoon, cloud: drawCloud, mountain: drawMountain, hill: drawHill,
  aurora: drawAurora, planet: drawPlanet, comet: drawComet, firework: drawFirework,
  pine: drawPine, roundTree: drawRoundTree, bush: drawBush, flowerPatch: drawFlowerPatch,
  mushroom: drawMushroom, rock: drawRock, fence: drawFence, path: drawPath, lake: drawLake,
  crates: drawCrates, bench: drawBench, sign: drawSign,
  observatory: drawObservatory, cabin: drawCabin, house: drawHouse, tower: drawTower,
  stall: drawStall, fountain: drawFountain, tent: drawTent, campfire: drawCampfire,
  flagpole: drawFlagpole, telescope: drawTelescope, dish: drawDish, cablecar: drawCablecar,
  weatherStation: drawWeatherStation, lamp: drawLamp, bunting: drawBunting, kite: drawKite,
  balloon: drawBalloon, boat: drawBoat, snowman: drawSnowman,
  bird: drawBird, owl: drawOwl, fox: drawFox, deer: drawDeer, dog: drawDog, duck: drawDuck,
  person: drawPerson,
};

function paintSky(ctx, level, t) {
  const p = level.palette;
  const g = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  g.addColorStop(0, p.sky[0]); g.addColorStop(0.72, p.sky[1]); g.addColorStop(1, p.ground);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  const r = rng(level.seed);
  if (p.night) {
    for (let i = 0; i < 130; i++) {
      const x = r() * PANEL_W, y = r() * 300, tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 2.7));
      circle(ctx, x, y, (i % 9 === 0 ? 2.1 : 1.25), `rgba(255,255,255,${0.85 * tw})`);
      if (i % 23 === 0) {
        line(ctx, x - 5, y, x + 5, y, `rgba(255,255,255,${0.5 * tw})`, 1.2);
        line(ctx, x, y - 5, x, y + 5, `rgba(255,255,255,${0.5 * tw})`, 1.2);
      }
    }
  }
  // ground band with a soft horizon curve
  ctx.beginPath();
  ctx.moveTo(0, 336);
  ctx.quadraticCurveTo(PANEL_W * 0.3, 322, PANEL_W * 0.55, 334);
  ctx.quadraticCurveTo(PANEL_W * 0.8, 344, PANEL_W, 334);
  ctx.lineTo(PANEL_W, PANEL_H); ctx.lineTo(0, PANEL_H); ctx.closePath();
  const gg = ctx.createLinearGradient(0, 330, 0, PANEL_H);
  gg.addColorStop(0, p.ground); gg.addColorStop(1, p.groundDark);
  ctx.fillStyle = gg; ctx.fill();
  // deterministic ground texture: grass blades, snow sparkle or town cobbles
  const gr = rng(level.seed * 3 + 5);
  for (let i = 0; i < 110; i++) {
    const x = gr() * PANEL_W, y = 342 + gr() * 112;
    if (p.night && p.ground.startsWith('#c')) {
      circle(ctx, x, y, 1.6, 'rgba(255,255,255,0.85)');
    } else if (level.id === 'terrace-town' || level.id === 'comet-festival') {
      ellipse(ctx, x, y, 9 + gr() * 8, 3.4, 'rgba(70,60,90,0.16)');
    } else if (level.id === 'snowy-summit') {
      circle(ctx, x, y, 1.7, 'rgba(255,255,255,0.95)');
      if (i % 6 === 0) ellipse(ctx, x, y, 16, 4.4, 'rgba(160,190,230,0.35)');
    } else {
      line(ctx, x, y, x - 2.4, y - 7, 'rgba(30,100,50,0.5)', 1.7);
      line(ctx, x + 3, y, x + 5.4, y - 6, 'rgba(30,100,50,0.4)', 1.7);
    }
  }
}

// Draw one panel (600x460) with its top-left corner at (ox, oy).
export function drawPanel(ctx, level, objects, t, ox, oy) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.beginPath(); ctx.roundRect(0, 0, PANEL_W, PANEL_H, 14); ctx.clip();
  paintSky(ctx, level, t);
  for (const o of objects) {
    const paint = PAINTERS[o.type];
    if (paint) paint(ctx, o, t);
  }
  // gentle vignette so the panels feel like framed pictures
  const v = ctx.createRadialGradient(300, 220, 240, 300, 230, 470);
  v.addColorStop(0, 'rgba(10,14,40,0)'); v.addColorStop(1, 'rgba(10,14,40,0.20)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(ox, oy, PANEL_W, PANEL_H, 14);
  ctx.strokeStyle = 'rgba(180,198,255,0.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
}
