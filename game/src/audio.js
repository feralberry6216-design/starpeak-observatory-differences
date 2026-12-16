// audio.js — tiny WebAudio synth for Starpeak Observatory. No audio files:
// every sound is a few oscillators, created lazily on the first user gesture
// so the page never tries to play sound before the browser allows it.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.16, type = 'sine', gain = 0.16, slide = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
export function unlockAudio() { ensureContext(); }

// A find chimes higher as the combo grows — the hunt literally climbs a scale.
export function playFind(combo) {
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
  const base = scale[Math.min(combo, scale.length - 1)];
  tone(base, { dur: 0.22, gain: 0.18 });
  tone(base * 1.5, { at: 0.07, dur: 0.26, gain: 0.13 });
  tone(base * 2, { at: 0.14, dur: 0.3, gain: 0.08 });
}

export function playWrong() {
  tone(160, { dur: 0.22, type: 'sawtooth', gain: 0.07, slide: -70 });
  tone(110, { at: 0.05, dur: 0.24, type: 'triangle', gain: 0.1, slide: -40 });
}

export function playHint() {
  tone(1567.98, { dur: 0.3, gain: 0.09 });
  tone(2093, { at: 0.12, dur: 0.36, gain: 0.07 });
}

export function playClick() {
  tone(880, { dur: 0.07, type: 'triangle', gain: 0.08 });
}

export function playTick() {
  tone(1250, { dur: 0.05, type: 'square', gain: 0.035 });
}

export function playWin() {
  [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51].forEach((f, i) =>
    tone(f, { at: i * 0.13, dur: 0.34, gain: 0.15 }));
  tone(261.63, { dur: 1.1, type: 'triangle', gain: 0.08 });
}

export function playFail() {
  [392, 349.23, 311.13, 261.63].forEach((f, i) =>
    tone(f, { at: i * 0.2, dur: 0.36, type: 'triangle', gain: 0.13 }));
}
