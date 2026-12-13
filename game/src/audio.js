// Lantern Tide — every sound is synthesised with WebAudio. No audio files,
// no network: plucked-string music, water, splashes and a catch jingle.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let step = 0;

// A slow pentatonic drift in D: the lake at dusk, in notes.
const SCALE = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 880.0];
const MELODY = [0, 2, 4, 3, 2, 1, 2, 0, 4, 5, 4, 2, 3, 2, 1, -1];

export function audioReady() { return !!ctx; }
export function isMuted() { return muted; }

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
  startMusic();
  startWater();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.linearRampToValueAtTime(muted ? 0 : 0.55, ctx.currentTime + 0.15);
  return muted;
}

function pluck(freq, when, gain = 0.16, decay = 1.6) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;
  osc.connect(lp).connect(g).connect(master);
  osc.start(when);
  osc.stop(when + decay + 0.05);
}

function startMusic() {
  const tick = () => {
    if (!ctx) return;
    const note = MELODY[step % MELODY.length];
    if (note >= 0) pluck(SCALE[note], ctx.currentTime + 0.02, 0.11, 2.2);
    if (step % 8 === 0) pluck(SCALE[0] / 2, ctx.currentTime + 0.02, 0.09, 3.4);
    if (step % 16 === 8) pluck(SCALE[4] / 2, ctx.currentTime + 0.02, 0.07, 3.4);
    step++;
    musicTimer = setTimeout(tick, 640);
  };
  tick();
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  let s = 987654321; // seeded LCG: identical water noise every load
  for (let i = 0; i < data.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    const white = ((s >>> 0) / 4294967296) * 2 - 1;
    last = (last + 0.02 * white) / 1.02; // brown-ish: soft water, not static
    data[i] = last * 3.2;
  }
  return buf;
}

function startWater() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.022;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(lp).connect(g).connect(master);
  src.start();
  lfo.start();
}

// ---- one-shot effects -------------------------------------------------------
function tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function splashNoise(dur = 0.35, gain = 0.22, freq = 900) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.1);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, ctx.currentTime);
  bp.frequency.exponentialRampToValueAtTime(freq * 0.4, ctx.currentTime + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(bp).connect(g).connect(master);
  src.start();
}

export const sfx = {
  cast() { tone(520, 0.28, 'sine', 0.07, 180); },
  splash() { splashNoise(0.4, 0.25, 1100); },
  nibble() { tone(880, 0.09, 'sine', 0.06); },
  bite() { tone(1320, 0.16, 'square', 0.07); tone(1760, 0.22, 'square', 0.06, null, 0.09); },
  hook() { splashNoise(0.5, 0.3, 700); tone(300, 0.2, 'triangle', 0.14, 520); },
  reelClick() { tone(1900, 0.03, 'square', 0.025); },
  strain() { tone(140, 0.18, 'sawtooth', 0.05, 110); },
  snap() { tone(900, 0.3, 'sawtooth', 0.14, 120); splashNoise(0.3, 0.18, 600); },
  escape() { splashNoise(0.45, 0.2, 800); tone(420, 0.35, 'sine', 0.09, 210); },
  coin() { tone(1568, 0.12, 'square', 0.05); tone(2093, 0.24, 'square', 0.05, null, 0.08); },
  buy() { tone(784, 0.12, 'triangle', 0.14); tone(1047, 0.14, 'triangle', 0.14, null, 0.09); tone(1568, 0.3, 'triangle', 0.12, null, 0.18); },
  deny() { tone(220, 0.18, 'square', 0.06, 185); },
  caught(rarity = 0) {
    const base = [523.25, 659.25, 783.99, 1046.5];
    base.forEach((f, i) => pluck(f, ctx ? ctx.currentTime + i * 0.11 : 0, 0.16, 1.8));
    if (rarity >= 3) [1318.5, 1568, 2093].forEach((f, i) => pluck(f, ctx ? ctx.currentTime + 0.45 + i * 0.12 : 0, 0.14, 2.2));
  },
  dayEnd() { [392, 523.25, 659.25, 783.99].forEach((f, i) => pluck(f, ctx ? ctx.currentTime + i * 0.16 : 0, 0.13, 2.4)); },
};
