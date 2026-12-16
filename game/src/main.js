// main.js — Starpeak Observatory game state, HUD, overlays and flow.
// The two panels are the same procedural scene (draw.js); the right one
// carries every difference from levels.js. Clicking either side rings a
// find on both. Keyboard crosshair, hints, combo scoring, a countdown
// with wrong-click penalties, six levels and three difficulties.

import { LEVELS, PANEL_W, PANEL_H, mutatedObjects } from './levels.js';
import { drawPanel } from './draw.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const PANEL_X = [14, 626];
const PANEL_Y = 22;

const DIFFICULTIES = {
  relaxed: { label: 'Relaxed', timeScale: 1.6, hints: 5, radius: 1.18, penalty: 2 },
  classic: { label: 'Classic', timeScale: 1, hints: 3, radius: 1, penalty: 4 },
  expert: { label: 'Expert', timeScale: 0.72, hints: 2, radius: 0.85, penalty: 6 },
};

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
let seed = Number(params.get('seed')) || 20261216;
let seedState = seed >>> 0;
function nextRandom() {
  seedState |= 0; seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const game = {
  mode: 'menu', // menu | playing | paused | won | failed
  levelIndex: 3,
  difficulty: 'classic',
  found: new Map(), // diffId -> timestamp found (for the pop animation)
  score: 0,
  campaignScore: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  timeLeft: 0,
  timeTotal: 1,
  hintDiff: null,
  hintUntil: 0,
  wrongMarks: [],
  shakeUntil: 0,
  finishing: false,
  completed: new Set(),
  frozen: false, // screenshot states hold one deterministic frame
  frozenT: 2.4,
  lastTickSecond: -1,
};
const crosshair = { x: 300, y: 230, side: 0, visible: false };
const hover = { x: -99, y: -99, side: -1 };

const level = () => LEVELS[game.levelIndex];
const diffs = () => level().diffs;
const remaining = () => diffs().length - game.found.size;
const settings = () => DIFFICULTIES[game.difficulty];

let toastTimer = 0;
function toast(message, ms = 1900) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateHud(pulseRemaining = false) {
  $('level-name').textContent = `${level().name} · ${settings().label}`;
  $('remaining-count').textContent = remaining();
  $('remaining-label').textContent = remaining() === 1 ? 'TO FIND!' : 'TO FIND';
  $('found-count').textContent = `${game.found.size} / ${diffs().length}`;
  $('found-pips').textContent =
    '●'.repeat(game.found.size) + '○'.repeat(remaining());
  $('time-count').textContent = formatTime(game.timeLeft);
  const frac = Math.max(0, Math.min(1, game.timeLeft / game.timeTotal));
  $('time-fill').style.width = `${frac * 100}%`;
  const low = game.timeLeft <= 20 && game.mode === 'playing';
  $('time-fill').classList.toggle('low', low);
  $('time-count').classList.toggle('low', low);
  $('score-count').textContent = game.score.toLocaleString('en-US');
  $('combo-label').textContent = game.combo >= 2 ? `🔥 combo ×${game.combo}` : '';
  $('hint-count').textContent = game.hintsLeft;
  $('btn-hint').disabled = game.hintsLeft <= 0 || game.mode !== 'playing';
  $('seed-label').textContent = `seed ${seed}`;
  if (pulseRemaining) {
    const box = $('remaining-box');
    box.classList.remove('pulse');
    void box.offsetWidth;
    box.classList.add('pulse');
  }
}

// ---------- overlays ----------
function setOverlay({ kicker, title, html, actions, menu = false }) {
  $('overlay-kicker').textContent = kicker;
  $('overlay-title').textContent = title;
  $('overlay-text').innerHTML = html;
  $('level-grid').style.display = menu ? '' : 'none';
  $('difficulty-row').style.display = menu ? '' : 'none';
  $('how-to').style.display = menu ? '' : 'none';
  const row = $('overlay-actions');
  row.innerHTML = '';
  for (const [label, fn, primary] of actions) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (primary) b.className = 'primary';
    b.addEventListener('click', () => { sfx.unlockAudio(); sfx.playClick(); fn(); });
    row.appendChild(b);
  }
  $('overlay').classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }

function buildLevelGrid() {
  const grid = $('level-grid');
  grid.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'level-card' + (game.completed.has(i) ? ' done' : '');
    b.innerHTML =
      `<b>${game.completed.has(i) ? '<span class="done-mark">✓</span> ' : ''}${lv.name.split('· ')[1]}</b>` +
      `<span>${lv.diffs.length} differences · ${formatTime(lv.time)}</span>`;
    b.addEventListener('click', () => { sfx.unlockAudio(); startLevel(i); });
    grid.appendChild(b);
  });
}

function showMenu() {
  game.mode = 'menu';
  buildLevelGrid();
  document.querySelectorAll('#difficulty-row button').forEach((b) =>
    b.classList.toggle('active', b.dataset.difficulty === game.difficulty));
  setOverlay({
    kicker: '✦ STARPEAK OBSERVATORY ✦',
    title: 'Spot the Difference',
    html: 'Six scenes on one mountain, each hiding <b>7–10 differences</b>. ' +
      'Ring them all before the clock runs out — wrong clicks cost time, ' +
      'hints are precious, and streaks build your combo.',
    actions: [[`▶ Play ${level().name.split('· ')[1]}`, () => startLevel(game.levelIndex), true]],
    menu: true,
  });
  updateHud();
}

function showPause() {
  setOverlay({
    kicker: level().name.toUpperCase(),
    title: 'Paused',
    html: `${game.found.size} of ${diffs().length} found · <b>${remaining()} to find</b> · ` +
      `${formatTime(game.timeLeft)} left. The mountain waits.`,
    actions: [
      ['▶ Keep looking', resumeGame, true],
      ['↻ Restart level', () => startLevel(game.levelIndex)],
      ['☰ All levels', showMenu],
    ],
  });
}

function starRating() {
  if (game.mistakes === 0 && game.hintsUsed === 0) return 3;
  if (game.mistakes <= 2 && game.hintsUsed <= 1) return 2;
  return 1;
}

function showWin(timeBonus) {
  const stars = starRating();
  const isLast = game.levelIndex === LEVELS.length - 1;
  const allDone = game.completed.size === LEVELS.length;
  setOverlay({
    kicker: level().name.toUpperCase() + ' — COMPLETE',
    title: allDone ? '🏆 Master of Starpeak!' : '🎉 Every difference found!',
    html: `<span class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>` +
      `<span class="big-score">${game.score.toLocaleString('en-US')} points</span>` +
      `Time bonus +${timeBonus} · best combo ×${Math.max(1, game.bestCombo)} · ` +
      `${game.mistakes} wrong click${game.mistakes === 1 ? '' : 's'} · ` +
      `${game.hintsUsed} hint${game.hintsUsed === 1 ? '' : 's'}<br>` +
      `Campaign total: <b>${game.campaignScore.toLocaleString('en-US')}</b>` +
      (allDone ? '<br>All six scenes cleared. The comet approves.' : ''),
    actions: isLast
      ? [['↻ Play again', () => startLevel(0), true], ['☰ All levels', showMenu]]
      : [[`▶ Next: ${LEVELS[game.levelIndex + 1].name.split('· ')[1]}`, () => startLevel(game.levelIndex + 1), true],
         ['↻ Replay level', () => startLevel(game.levelIndex)],
         ['☰ All levels', showMenu]],
  });
}

function showFail() {
  setOverlay({
    kicker: level().name.toUpperCase(),
    title: '🌙 Out of time',
    html: `You found <b>${game.found.size} of ${diffs().length}</b> — ` +
      `${remaining()} difference${remaining() === 1 ? '' : 's'} stayed hidden. ` +
      'Try Relaxed for a longer clock, or spend a hint earlier.',
    actions: [
      ['↻ Try again', () => startLevel(game.levelIndex), true],
      ['☰ All levels', showMenu],
    ],
  });
}

// ---------- level flow ----------
function startLevel(index) {
  game.levelIndex = index;
  game.mode = 'playing';
  game.found = new Map();
  game.score = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.mistakes = 0;
  game.hintsUsed = 0;
  game.hintsLeft = settings().hints;
  game.timeTotal = Math.round(level().time * settings().timeScale);
  game.timeLeft = game.timeTotal;
  game.hintDiff = null;
  game.wrongMarks = [];
  game.finishing = false;
  game.lastTickSecond = -1;
  crosshair.x = 300; crosshair.y = 230; crosshair.side = 0;
  hideOverlay();
  updateHud(true);
  toast(`${level().subtitle} — find ${diffs().length} differences!`, 2400);
}

function resumeGame() {
  if (game.mode !== 'paused') return;
  game.mode = 'playing';
  hideOverlay();
  updateHud();
}

function pauseGame() {
  if (game.mode !== 'playing' || game.finishing) return;
  game.mode = 'paused';
  showPause();
  updateHud();
}

function winLevel() {
  game.mode = 'won';
  const timeBonus = Math.round(game.timeLeft) * 5;
  game.score += timeBonus;
  game.campaignScore += game.score;
  game.completed.add(game.levelIndex);
  sfx.playWin();
  updateHud(true);
  showWin(timeBonus);
}

function failLevel() {
  game.mode = 'failed';
  game.timeLeft = 0;
  sfx.playFail();
  updateHud();
  showFail();
}

// ---------- guessing, hints ----------
function guess(x, y, side) {
  if (game.mode !== 'playing' || game.finishing) return;
  const radiusScale = settings().radius;
  let best = null;
  let bestDist = Infinity;
  for (const d of diffs()) {
    if (game.found.has(d.id)) continue;
    const dist = Math.hypot(x - d.cx, y - d.cy);
    if (dist <= Math.max(26, d.r * radiusScale) && dist < bestDist) {
      best = d; bestDist = dist;
    }
  }
  if (best) {
    game.found.set(best.id, performance.now());
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    const points = 100 + (game.combo - 1) * 25;
    game.score += points;
    if (game.hintDiff && game.hintDiff.id === best.id) game.hintDiff = null;
    sfx.playFind(game.combo - 1);
    toast(remaining() === 0
      ? `✓ ${best.label} — that's all of them!`
      : `✓ ${best.label}  +${points} · ${remaining()} to find`);
    updateHud(true);
    if (remaining() === 0) {
      game.finishing = true;
      setTimeout(winLevel, game.frozen ? 0 : 750);
    }
    return;
  }
  const already = diffs().some((d) =>
    game.found.has(d.id) && Math.hypot(x - d.cx, y - d.cy) <= d.r);
  if (already) {
    toast('Already ringed — keep looking!');
    return;
  }
  game.mistakes += 1;
  game.combo = 0;
  game.timeLeft = Math.max(0, game.timeLeft - settings().penalty);
  game.wrongMarks.push({ x, y, side, at: performance.now() });
  game.shakeUntil = performance.now() + 260;
  sfx.playWrong();
  toast(`✗ Not a difference — −${settings().penalty} seconds`);
  updateHud();
  if (game.timeLeft <= 0) failLevel();
}

function useHint() {
  if (game.mode !== 'playing' || game.finishing) return;
  const open = diffs().filter((d) => !game.found.has(d.id));
  if (!open.length) return;
  if (game.hintsLeft <= 0) {
    toast('No hints left — trust your eyes!');
    return;
  }
  game.hintsLeft -= 1;
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - 30);
  game.hintDiff = open[Math.floor(nextRandom() * open.length)];
  game.hintUntil = performance.now() + 2800;
  sfx.playHint();
  toast('💡 A difference hides inside the amber ring (−30)');
  updateHud();
}

// ---------- rendering ----------
function ringMarker(x, y, r, colour, width, dashed = false) {
  ctx.save();
  if (dashed) ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
  ctx.restore();
}

function drawMarkers(now) {
  for (const side of [0, 1]) {
    const ox = PANEL_X[side];
    for (const d of diffs()) {
      if (!game.found.has(d.id)) continue;
      const age = Math.min(1, (now - game.found.get(d.id)) / 380);
      const pop = 1 + (1 - age) * 0.9 * Math.sin(age * Math.PI * 0.5);
      const r = Math.max(22, d.r * 0.72) * pop;
      const x = ox + d.cx, y = PANEL_Y + d.cy;
      ringMarker(x, y, r + 3.5, 'rgba(255,255,255,0.95)', 7);
      ringMarker(x, y, r + 3.5, '#22c55e', 4.2);
      const bx = x + r * 0.72, by = y - r * 0.72;
      ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#22c55e'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 5.5, by); ctx.lineTo(bx - 1.5, by + 4.5); ctx.lineTo(bx + 6, by - 4.5);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
    }
    if (game.hintDiff && now < game.hintUntil) {
      const d = game.hintDiff;
      const pulse = 1 + Math.sin(now / 160) * 0.07;
      const x = ox + d.cx, y = PANEL_Y + d.cy;
      ringMarker(x, y, Math.max(34, d.r + 14) * pulse, 'rgba(255,255,255,0.9)', 7, true);
      ringMarker(x, y, Math.max(34, d.r + 14) * pulse, '#f5a623', 4, true);
    }
  }
  game.wrongMarks = game.wrongMarks.filter((m) => now - m.at < 750);
  for (const m of game.wrongMarks) {
    const fade = 1 - (now - m.at) / 750;
    for (const side of [0, 1]) {
      const x = PANEL_X[side] + m.x, y = PANEL_Y + m.y;
      ctx.save();
      ctx.globalAlpha = (side === m.side ? 1 : 0.4) * fade;
      ctx.strokeStyle = '#ff4545'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 13, y - 13); ctx.lineTo(x + 13, y + 13);
      ctx.moveTo(x + 13, y - 13); ctx.lineTo(x - 13, y + 13);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawCrosshair() {
  if (!crosshair.visible || game.mode !== 'playing') return;
  for (const side of [0, 1]) {
    const x = PANEL_X[side] + crosshair.x, y = PANEL_Y + crosshair.y;
    const active = side === crosshair.side;
    ctx.save();
    ctx.globalAlpha = active ? 1 : 0.38;
    ringMarker(x, y, 17, active ? '#22d3ee' : '#a5f3fc', 3);
    ctx.strokeStyle = active ? '#22d3ee' : '#a5f3fc'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 26, y); ctx.lineTo(x - 9, y);
    ctx.moveTo(x + 9, y); ctx.lineTo(x + 26, y);
    ctx.moveTo(x, y - 26); ctx.lineTo(x, y - 9);
    ctx.moveTo(x, y + 9); ctx.lineTo(x, y + 26);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHover() {
  if (hover.side < 0 || game.mode !== 'playing' || crosshair.visible) return;
  ringMarker(PANEL_X[hover.side] + hover.x, PANEL_Y + hover.y, 15,
    'rgba(255,255,255,0.75)', 2.4);
}

function panelLabel(x, text) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 12, PANEL_Y + 12, 104, 30, 9);
  ctx.fillStyle = 'rgba(13,19,48,0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(180,198,255,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#eef2ff';
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 64, PANEL_Y + 28);
  ctx.restore();
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (game.mode === 'playing' && !game.frozen && !game.finishing) {
    game.timeLeft -= dt;
    const whole = Math.ceil(game.timeLeft);
    if (whole <= 10 && whole >= 1 && whole !== game.lastTickSecond) {
      game.lastTickSecond = whole;
      sfx.playTick();
    }
    if (game.timeLeft <= 0) failLevel();
    else updateHud();
  }
  const t = game.frozen ? game.frozenT : now / 1000;
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#1b2650'); bg.addColorStop(1, '#0d1330');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (now < game.shakeUntil) {
    const k = (game.shakeUntil - now) / 260;
    ctx.translate(Math.sin(now / 18) * 5 * k, Math.cos(now / 23) * 3 * k);
  }
  drawPanel(ctx, level(), level().objects, t, PANEL_X[0], PANEL_Y);
  drawPanel(ctx, level(), mutatedObjects(level()), t, PANEL_X[1], PANEL_Y);
  panelLabel(PANEL_X[0], 'PICTURE A');
  panelLabel(PANEL_X[1], 'PICTURE B');
  drawMarkers(game.frozen ? performance.now() + 10000 : now);
  drawHover();
  drawCrosshair();
  ctx.restore();
  requestAnimationFrame(frame);
}

// ---------- input ----------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (canvas.width / rect.width);
  const y = (event.clientY - rect.top) * (canvas.height / rect.height);
  for (const side of [0, 1]) {
    const px = x - PANEL_X[side], py = y - PANEL_Y;
    if (px >= 0 && px <= PANEL_W && py >= 0 && py <= PANEL_H) return { x: px, y: py, side };
  }
  return null;
}
canvas.addEventListener('pointerdown', (event) => {
  sfx.unlockAudio();
  const p = canvasPoint(event);
  if (!p) return;
  crosshair.visible = false;
  guess(p.x, p.y, p.side);
});
canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  if (p) { hover.x = p.x; hover.y = p.y; hover.side = p.side; }
  else hover.side = -1;
});
canvas.addEventListener('pointerleave', () => { hover.side = -1; });

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
};
window.addEventListener('keydown', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'Tab') {
    event.preventDefault();
    crosshair.side = 1 - crosshair.side;
    crosshair.visible = true;
    return;
  }
  if (MOVE_KEYS[key] && game.mode === 'playing') {
    event.preventDefault();
    const step = event.shiftKey ? 4 : 15;
    crosshair.x = Math.max(8, Math.min(PANEL_W - 8, crosshair.x + MOVE_KEYS[key][0] * step));
    crosshair.y = Math.max(8, Math.min(PANEL_H - 8, crosshair.y + MOVE_KEYS[key][1] * step));
    crosshair.visible = true;
    sfx.unlockAudio();
    return;
  }
  if ((key === 'Enter' || key === ' ') && game.mode === 'playing') {
    event.preventDefault();
    sfx.unlockAudio();
    crosshair.visible = true;
    guess(crosshair.x, crosshair.y, crosshair.side);
    return;
  }
  if (key === 'h') { sfx.unlockAudio(); useHint(); }
  else if (key === 'p' || key === 'Escape') {
    if (game.mode === 'playing') pauseGame();
    else if (game.mode === 'paused') resumeGame();
  } else if (key === 'r' && game.mode !== 'menu') startLevel(game.levelIndex);
  else if (key === 'm') toggleMute();
});

function toggleMute() {
  sfx.setMuted(!sfx.isMuted());
  $('btn-mute').textContent = sfx.isMuted() ? '🔇 Muted' : '🔊 Sound';
}
$('btn-hint').addEventListener('click', () => { sfx.unlockAudio(); useHint(); });
$('btn-pause').addEventListener('click', () => {
  sfx.unlockAudio();
  if (game.mode === 'playing') pauseGame();
  else if (game.mode === 'paused') resumeGame();
});
$('btn-restart').addEventListener('click', () => { sfx.unlockAudio(); startLevel(game.levelIndex); });
$('btn-mute').addEventListener('click', () => { sfx.unlockAudio(); toggleMute(); });
$('btn-menu').addEventListener('click', () => { sfx.unlockAudio(); showMenu(); });
document.querySelectorAll('#difficulty-row button').forEach((b) => {
  b.addEventListener('click', () => {
    game.difficulty = b.dataset.difficulty;
    document.querySelectorAll('#difficulty-row button').forEach((x) =>
      x.classList.toggle('active', x === b));
    toast(`${settings().label}: ${settings().hints} hints, ` +
      `${Math.round(settings().timeScale * 100)}% clock, −${settings().penalty}s per mistake`);
  });
});

// ---------- deterministic screenshot states (?shot=cover|play|hint|win) ----------
function setupShot(name) {
  game.frozen = true;
  const presets = {
    cover: { level: 3, found: 4, score: 1450, combo: 3, hints: 2, time: 132 },
    play: { level: 1, found: 3, score: 980, combo: 2, hints: 3, time: 104 },
    hint: { level: 4, found: 4, score: 1210, combo: 0, hints: 1, time: 118 },
    win: { level: 5, found: 10, score: 2680, combo: 5, hints: 2, time: 74 },
  };
  const preset = presets[name] || presets.cover;
  const levelParam = Number(params.get('level'));
  if (levelParam >= 1 && levelParam <= LEVELS.length) preset.level = levelParam - 1;
  startLevel(preset.level);
  $('toast').classList.remove('show'); // keep the frame clean for the camera
  const now = performance.now();
  diffs().slice(0, preset.found).forEach((d, i) =>
    game.found.set(d.id, now - 4000 + i * 300));
  game.score = preset.score;
  game.combo = preset.combo;
  game.bestCombo = Math.max(preset.combo, 4);
  game.hintsLeft = preset.hints;
  game.timeLeft = preset.time;
  if (name === 'hint') {
    game.hintDiff = diffs().find((d) => d.id === 'flag-direction') || diffs()[preset.found];
    game.hintUntil = now + 60_000;
  } else if (name === 'win') {
    game.completed.add(game.levelIndex);
    game.campaignScore = 9120;
    game.mistakes = 1;
    game.hintsUsed = 1;
    game.mode = 'won';
    showWin(370);
  }
  updateHud();
}

if (shotMode) setupShot(shotMode);
else {
  startLevel(3); // a living night scene behind the menu
  showMenu();
}
requestAnimationFrame(frame);
