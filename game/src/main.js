// Lantern Tide — a complete dusk fishing game in one canvas.
// Aim with the mouse, hold to charge the cast, release to throw, click the
// instant a fish bites, then hold/release (and lean with A/D) to win the
// reel duel without snapping the line. Sell the day's catch, upgrade your
// tackle in the shop, and fill the log book across ten-cast days.

import { SPECIES, RARITY, SHOP, CASTS_PER_DAY, pickSpecies, rollWeight, coinValue } from './data.js';
import { W, H, WATER_Y, PIER_END, ANGLER, drawSky, drawClouds, drawMountains, drawWater, drawPier, drawAngler, drawFish, drawLanternGlow, roundRect } from './art.js';
import { initAudio, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

// Deterministic seeded RNG (mulberry32): ?seed= replays the same lake.
let seed = (parseInt(params.get('seed') || '20261213', 10) >>> 0) || 1;
function rng() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rand = (a, b) => a + rng() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const stars = Array.from({ length: 130 }, () => ({ x: rng() * W, y: rng() * 300, r: rand(0.7, 1.9), p: rng() * 9, a: rand(0.35, 1) }));
const kelp = Array.from({ length: 26 }, (_, i) => ({ x: 430 + i * 33 + rand(-9, 9), h: rand(46, 128), p: rng() * 9 }));
const bubbles = Array.from({ length: 36 }, () => ({ x: rand(430, 1250), y: rand(WATER_Y + 30, H - 16), r: rand(1.4, 4.2), v: rand(7, 20) }));

const save = loadSave();
function loadSave() {
  const fresh = { coins: 25, day: 1, gear: { rod: 0, line: 0, lure: 0, lamp: 0 }, caught: {}, best: {}, totalCaught: 0, totalEarned: 0 };
  try {
    const raw = localStorage.getItem('lantern-tide-save');
    if (!raw) return fresh;
    const s = JSON.parse(raw);
    return { ...fresh, ...s, gear: { ...fresh.gear, ...(s.gear || {}) } };
  } catch { return fresh; }
}
function persist() {
  try { localStorage.setItem('lantern-tide-save', JSON.stringify(save)); } catch { /* private mode */ }
}

// ---- game state ------------------------------------------------------------
const S = {
  mode: 'title',           // title | aim | cast | wait | bite | reel | caught | dayend
  overlay: null,           // null | 'shop' | 'log' | 'help'
  t: 0,
  castsLeft: CASTS_PER_DAY,
  dayCatch: [],            // {species, kg, coins} this day
  dayEarned: 0,
  aimAngle: -0.72,         // radians from horizontal
  charge: 0, charging: false, chargeDir: 1,
  lure: null,              // {x,y,vx,vy} while flying / floating
  bobT: 0,
  biteIn: 0, biteWindow: 0, nibbleT: 0,
  hooked: null,            // {sp, kg, coins, x, y, dir, surge, surgeT, stamina, progress, tension}
  lean: 0,
  card: null, cardT: 0,
  message: '', messageT: 0,
  particles: [], ripples: [], floaters: [],
  mouse: { x: 900, y: 300, down: false },
  keys: {},
  shake: 0,
  jumpFish: null, jumpIn: 4,
  ambient: [],
};
for (let i = 0; i < 9; i++) {
  S.ambient.push({
    sp: SPECIES[Math.floor(rng() * 8)],
    x: rand(470, 1220), y: rand(WATER_Y + 55, H - 70),
    dir: rng() < 0.5 ? -1 : 1, speed: rand(14, 34), p: rng() * 9,
  });
}

function dusk() {
  // The sky deepens as the day's casts run out.
  return clamp(1 - S.castsLeft / CASTS_PER_DAY, 0, 1) * 0.92 + 0.06;
}
function say(text, seconds = 2.6) {
  S.message = text;
  S.messageT = seconds;
  statusEl.textContent = text;
}

// ---- particles, ripples, floating text ------------------------------------
function splash(x, y, n = 22, power = 1) {
  for (let i = 0; i < n; i++) {
    S.particles.push({
      x, y, vx: rand(-70, 70) * power, vy: rand(-190, -40) * power,
      life: rand(0.35, 0.8), age: 0, r: rand(1.6, 3.6),
      color: 'rgba(210,238,255,0.9)', grav: 520,
    });
  }
  S.ripples.push({ x, y: WATER_Y + 3, r: 6, age: 0, life: 1.15 });
}
function sparkle(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = rand(30, 130);
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rand(0.4, 0.9), age: 0, r: rand(1.8, 3.4), color, grav: 130 });
  }
}
function floater(x, y, text, color = '#ffe9a8', size = 26) {
  S.floaters.push({ x, y, text, color, size, age: 0, life: 1.7 });
}

// ---- input ------------------------------------------------------------------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointermove', (e) => { Object.assign(S.mouse, toGame(e)); });
canvas.addEventListener('pointerdown', (e) => {
  Object.assign(S.mouse, toGame(e));
  S.mouse.down = true;
  initAudio();
  press();
});
window.addEventListener('pointerup', () => {
  if (S.mouse.down) release();
  S.mouse.down = false;
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  S.keys[e.key.toLowerCase()] = true;
  initAudio();
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); S.mouse.down = true; press(); }
  if (k === 'b') toggleOverlay('shop');
  if (k === 'l' || k === 'tab') { e.preventDefault(); toggleOverlay('log'); }
  if (k === 'h' || k === '?') toggleOverlay('help');
  if (k === 'm') say(toggleMute() ? 'Sound off' : 'Sound on', 1.2);
  if (k === 'escape') S.overlay = null;
  if (S.overlay === 'shop' && ['1', '2', '3', '4'].includes(k)) buy(SHOP[Number(k) - 1]);
});
window.addEventListener('keyup', (e) => {
  S.keys[e.key.toLowerCase()] = false;
  if (e.key === ' ' || e.key === 'Enter') { S.mouse.down = false; release(); }
});

function toggleOverlay(name) {
  S.overlay = S.overlay === name ? null : name;
}

const BUTTONS = [
  { id: 'shop', label: 'Shop  B', x: 1052, y: 18, w: 98, h: 40 },
  { id: 'log', label: 'Log  L', x: 1160, y: 18, w: 98, h: 40 },
  { id: 'help', label: '?', x: 996, y: 18, w: 44, h: 40 },
];
function hitButton(x, y) {
  return BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

function press() {
  const { x, y } = S.mouse;
  if (S.overlay === 'shop') { shopClick(x, y); return; }
  if (S.overlay) { S.overlay = null; return; }
  const btn = hitButton(x, y);
  if (btn) { toggleOverlay(btn.id === 'help' ? 'help' : btn.id); return; }
  if (S.mode === 'title') { startDay(); return; }
  if (S.mode === 'dayend') { startDay(); return; }
  if (S.mode === 'caught') { dismissCard(); return; }
  if (S.mode === 'aim') { S.charging = true; S.charge = 0; S.chargeDir = 1; return; }
  if (S.mode === 'bite') { hookFish(); return; }
  if (S.mode === 'wait') { say('Wait for the bite… watch the bobber.', 1.4); return; }
  // reel: holding is read from S.mouse.down each frame
}

function release() {
  if (S.mode === 'aim' && S.charging) castLine();
  S.charging = false;
}

function startDay() {
  S.castsLeft = CASTS_PER_DAY;
  S.dayCatch = [];
  S.dayEarned = 0;
  S.mode = 'aim';
  S.lure = null;
  S.hooked = null;
  say(`Day ${save.day} on Lantern Lake. ${CASTS_PER_DAY} casts before dark — make them count.`, 3.4);
}

function rodTipApprox() {
  return { x: ANGLER.x + 190, y: ANGLER.feet - 205 };
}

function castLine() {
  const power = 0.22 + S.charge * 0.78;
  const tip = rodTipApprox();
  const speed = 430 + power * 560;
  const a = S.aimAngle;
  S.lure = { x: tip.x, y: tip.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, flying: true };
  S.mode = 'cast';
  S.castsLeft--;
  sfx.cast();
}

function lureLanded() {
  S.lure.flying = false;
  S.lure.y = WATER_Y + 2;
  splash(S.lure.x, WATER_Y, 26, 1);
  sfx.splash();
  S.mode = 'wait';
  S.bobT = 0;
  const lamp = save.gear.lamp;
  S.biteIn = rand(2.2, 5.2) * (1 - lamp * 0.16);
  S.nibbleT = rand(0.9, 1.8);
  const far = clamp((S.lure.x - 500) / 680, 0, 1);
  floater(S.lure.x, WATER_Y - 34, far > 0.72 ? 'Deep water…' : far > 0.4 ? 'Good spot.' : 'Close in.', '#cfe8ff', 21);
}

function startBite() {
  S.mode = 'bite';
  S.biteWindow = 0.85;
  splash(S.lure.x, WATER_Y, 18, 0.8);
  sfx.bite();
  S.shake = Math.max(S.shake, 3);
}

function hookFish() {
  const far = clamp((S.lure.x - 500) / 680, 0, 1);
  const sp = pickSpecies(rng, far, save.gear.lure, dusk());
  const kg = rollWeight(rng, sp);
  S.hooked = {
    sp, kg, coins: coinValue(sp, kg),
    x: S.lure.x, y: WATER_Y + 58 + sp.depth * 120,
    dir: rng() < 0.5 ? -1 : 1,
    progress: 0.12, tension: 0.25,
    stamina: 0.55 + sp.fight * 0.75 + kg / sp.kg[1] * 0.35,
    surge: 0, surgeT: rand(1.1, 2.0), surgeWarn: 0,
    flap: 0, clickT: 0,
  };
  S.mode = 'reel';
  splash(S.lure.x, WATER_Y, 34, 1.25);
  sfx.hook();
  say('Hooked! Hold to reel — ease off when it surges!', 2.4);
}

function fishEscaped(reason) {
  const h = S.hooked;
  if (h) splash(h.x, WATER_Y, 30, 1.1);
  if (reason === 'snap') { sfx.snap(); say('The line snapped! A stronger line would hold that one.', 3); }
  else { sfx.escape(); say('It slipped the hook and vanished into the dusk.', 3); }
  S.hooked = null;
  S.lure = null;
  S.shake = Math.max(S.shake, 5);
  afterCast();
}

function landFish() {
  const h = S.hooked;
  const entry = { sp: h.sp, kg: h.kg, coins: h.coins };
  S.dayCatch.push(entry);
  S.dayEarned += h.coins;
  save.coins += h.coins;
  save.totalCaught++;
  save.totalEarned += h.coins;
  save.caught[h.sp.id] = (save.caught[h.sp.id] || 0) + 1;
  const isBest = !save.best[h.sp.id] || h.kg > save.best[h.sp.id];
  if (isBest) save.best[h.sp.id] = h.kg;
  persist();
  S.card = { ...entry, isBest, isNew: save.caught[h.sp.id] === 1 };
  S.cardT = 0;
  S.mode = 'caught';
  S.hooked = null;
  S.lure = null;
  splash(ANGLER.x + 120, WATER_Y, 40, 1.35);
  sparkle(ANGLER.x + 120, WATER_Y - 70, RARITY[h.sp.rarity].color, h.sp.rarity >= 3 ? 42 : 20);
  sfx.caught(h.sp.rarity);
  setTimeout(() => sfx.coin(), 420);
  say(`Caught a ${h.sp.name}! ${h.kg.toFixed(2)} kg — ${h.coins} coins.`, 3.2);
}

function dismissCard() {
  S.card = null;
  afterCast();
}

function afterCast() {
  if (S.castsLeft <= 0) {
    S.mode = 'dayend';
    sfx.dayEnd();
    say(`Night falls. Day ${save.day} earned ${S.dayEarned} coins from ${S.dayCatch.length} fish.`, 4);
    save.day++;
    persist();
  } else {
    S.mode = 'aim';
    S.charge = 0;
  }
}

function buy(item) {
  const tier = save.gear[item.id];
  if (tier >= 3) { sfx.deny(); say(`${item.name} is already the finest there is.`, 1.8); return; }
  const price = item.price[tier + 1];
  if (save.coins < price) { sfx.deny(); say(`Need ${price} coins for the ${item.tiers[tier + 1]} — you have ${save.coins}.`, 2.2); return; }
  save.coins -= price;
  save.gear[item.id] = tier + 1;
  persist();
  sfx.buy();
  say(`Bought the ${item.tiers[tier + 1]}! ${item.desc[tier + 1]}`, 2.8);
}

const SHOP_CARDS = SHOP.map((item, i) => ({ item, x: 118 + i * 268, y: 196, w: 244, h: 330 }));
function shopClick(x, y) {
  const card = SHOP_CARDS.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  if (card) buy(card.item);
  else S.overlay = null;
}

// ---- update -----------------------------------------------------------------
function update(dt) {
  S.t += dt;
  if (S.messageT > 0) S.messageT -= dt;
  S.shake = Math.max(0, S.shake - dt * 14);
  for (const b of bubbles) {
    b.y -= b.v * dt;
    if (b.y < WATER_Y + 14) { b.y = H - 20; b.x = rand(440, 1240); }
  }
  for (const f of S.ambient) {
    f.x += f.dir * f.speed * dt;
    f.p += dt * 6;
    if (f.x > 1245) f.dir = -1;
    if (f.x < 445) f.dir = 1;
  }
  // A trout leaps now and then, just to tease you.
  S.jumpIn -= dt;
  if (!S.jumpFish && S.jumpIn <= 0) {
    S.jumpFish = { x: rand(620, 1150), age: 0, sp: SPECIES[4] };
    S.jumpIn = rand(5, 11);
  }
  if (S.jumpFish) {
    S.jumpFish.age += dt;
    if (S.jumpFish.age > 0.95) { splash(S.jumpFish.x + 60, WATER_Y, 16, 0.7); S.jumpFish = null; }
  }
  S.particles = S.particles.filter((p) => {
    p.age += dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.age < p.life;
  });
  S.ripples = S.ripples.filter((r) => { r.age += dt; r.r += dt * 64; return r.age < r.life; });
  S.floaters = S.floaters.filter((f) => { f.age += dt; f.y -= dt * 26; return f.age < f.life; });

  const leanTarget = (S.keys['a'] || S.keys['arrowleft'] ? -1 : 0) + (S.keys['d'] || S.keys['arrowright'] ? 1 : 0);
  S.lean = lerp(S.lean, leanTarget, Math.min(1, dt * 8));

  if (S.overlay) return;

  if (S.mode === 'aim') {
    // Aim follows the mouse; charging sweeps the power bar back and forth.
    const tip = rodTipApprox();
    const wanted = Math.atan2(S.mouse.y - tip.y, Math.max(60, S.mouse.x - tip.x));
    S.aimAngle = clamp(wanted, -1.25, -0.12);
    if (S.charging) {
      S.charge += S.chargeDir * dt * 0.85;
      if (S.charge >= 1) { S.charge = 1; S.chargeDir = -1; }
      if (S.charge <= 0) { S.charge = 0; S.chargeDir = 1; }
    }
  } else if (S.mode === 'cast' && S.lure) {
    const l = S.lure;
    l.vy += 760 * dt;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    if (l.y >= WATER_Y && l.vy > 0) {
      if (l.x < PIER_END + 26) { say('That landed on the pier boards. Cast past the lanterns!', 2.2); S.lure = null; afterCast(); }
      else lureLanded();
    }
    if (l.x > W - 24) { l.x = W - 24; lureLanded(); }
  } else if (S.mode === 'wait') {
    S.bobT += dt;
    S.nibbleT -= dt;
    if (S.nibbleT <= 0) {
      S.nibbleT = rand(0.8, 1.9);
      S.ripples.push({ x: S.lure.x + rand(-16, 16), y: WATER_Y + 3, r: 4, age: 0, life: 0.9 });
      sfx.nibble();
    }
    S.biteIn -= dt;
    if (S.biteIn <= 0) startBite();
  } else if (S.mode === 'bite') {
    S.biteWindow -= dt;
    if (S.biteWindow <= 0) {
      say('Too slow — it spat the hook and left.', 2.4);
      sfx.escape();
      S.lure = null;
      afterCast();
    }
  } else if (S.mode === 'reel' && S.hooked) {
    updateReel(dt);
  } else if (S.mode === 'caught') {
    S.cardT += dt;
  }
}

function updateReel(dt) {
  const h = S.hooked;
  const rodPower = 1 + save.gear.rod * 0.3;
  const lineStrength = 1 + save.gear.line * 0.34;
  h.flap += dt * (7 + h.sp.fight * 7);

  // Surge cycle: calm, a warning shiver, then a hard run.
  h.surgeT -= dt;
  if (h.surgeWarn > 0) {
    h.surgeWarn -= dt;
    if (h.surgeWarn <= 0) { h.surge = rand(0.75, 1.25); h.surgeT = rand(1.5, 2.6); }
  } else if (h.surge > 0) {
    h.surge -= dt;
  } else if (h.surgeT <= 0 && h.stamina > 0.12) {
    h.surgeWarn = 0.55;
    h.dir = rng() < 0.72 ? -h.dir : h.dir;
    floater(h.x, h.y - 56, 'It is about to run!', '#ffd28a', 22);
  }
  const surging = h.surge > 0;
  const leanBonus = S.lean !== 0 && Math.sign(S.lean) === -h.dir ? 1 : 0;

  if (S.mouse.down) {
    const reelRate = 0.13 * rodPower * (surging ? 0.34 : 1) * (1 + leanBonus * 0.35);
    h.progress += reelRate * dt * (1.25 - h.sp.fight * 0.45);
    h.tension += dt * (0.26 + h.sp.fight * 0.38) * (surging ? 1.85 : 1) * (1 - leanBonus * 0.3);
    h.stamina -= dt * 0.16 * rodPower;
    h.clickT -= dt;
    if (h.clickT <= 0) { h.clickT = 0.09; sfx.reelClick(); }
    if (h.tension > 0.78 * lineStrength && rng() < dt * 3) sfx.strain();
  } else {
    h.tension -= dt * 1.02;
    h.progress -= dt * (surging ? 0.075 : 0.018) * (0.5 + h.sp.fight);
    h.stamina -= dt * 0.035;
  }
  if (surging) h.tension += dt * 0.16 * h.sp.fight;
  h.tension = clamp(h.tension, 0, 1.3);
  h.progress = clamp(h.progress, 0, 1);

  // The fish swims its fight out across the lake toward the pier.
  const targetX = lerp(S.lure ? S.lure.x : 900, ANGLER.x + 128, h.progress);
  h.x = lerp(h.x, targetX + Math.sin(S.t * 1.7) * 26 * (surging ? 2 : 1), Math.min(1, dt * 2.2));
  if (surging && rng() < dt * 2.2) splash(h.x, WATER_Y, 10, 0.7);
  h.y = WATER_Y + 52 + h.sp.depth * 105 * (1 - h.progress * 0.75) + Math.sin(S.t * 2.6) * 9;

  if (h.tension >= lineStrength) { fishEscaped('snap'); return; }
  if (h.progress <= 0.015 && S.t > 1) { /* slack line: it can still be saved */ }
  if (h.progress >= 1 || (h.stamina <= 0 && h.progress > 0.82)) landFish();
}

// ---- rendering --------------------------------------------------------------
function text(str, x, y, size = 20, color = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,30,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(16,22,44,${alpha})`;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLine(tip) {
  ctx.strokeStyle = 'rgba(240,246,255,0.85)';
  ctx.lineWidth = 1.7;
  if (S.mode === 'aim' || S.mode === 'title' || S.mode === 'dayend') {
    // Lure dangles from the rod tip, swaying.
    const sway = Math.sin(S.t * 1.6) * 7;
    const lx = tip.x + sway, ly = tip.y + 58;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + sway * 0.4, tip.y + 34, lx, ly);
    ctx.stroke();
    drawBobber(lx, ly);
    return;
  }
  if (S.lure && (S.mode === 'cast' || S.mode === 'wait' || S.mode === 'bite')) {
    const l = S.lure;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    const sag = S.mode === 'cast' ? 8 : 46;
    ctx.quadraticCurveTo((tip.x + l.x) / 2, Math.min(tip.y, l.y) + sag, l.x, l.y);
    ctx.stroke();
    if (S.mode !== 'cast') drawBobber(l.x, bobberY());
    else drawBobber(l.x, l.y);
    return;
  }
  if (S.mode === 'reel' && S.hooked) {
    const h = S.hooked;
    const taut = clamp(h.tension, 0, 1);
    ctx.strokeStyle = taut > 0.8 ? 'rgba(255,120,110,0.95)' : 'rgba(240,246,255,0.9)';
    ctx.lineWidth = 1.7 + taut * 0.9;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    const mx = (tip.x + h.x) / 2, my = Math.min(tip.y, h.y) + (1 - taut) * 60 - 6;
    ctx.quadraticCurveTo(mx, my, h.x + h.dir * -34 * h.sp.size, h.y - 4);
    ctx.stroke();
  }
}

function bobberY() {
  if (!S.lure) return WATER_Y;
  let y = WATER_Y + Math.sin(S.t * 2.4) * 2.6;
  if (S.mode === 'bite') y += 13 + Math.sin(S.t * 30) * 3;
  else if (S.mode === 'wait' && S.nibbleT < 0.16) y += 5;
  return y;
}

function drawBobber(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#f4f1de';
  ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath(); ctx.arc(0, -1.5, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a48';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -17); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(0, -19, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAimGuide(tip) {
  if (S.mode !== 'aim') return;
  const power = S.charging ? 0.22 + S.charge * 0.78 : 0.55;
  const speed = 430 + power * 560;
  let x = tip.x, y = tip.y;
  let vx = Math.cos(S.aimAngle) * speed, vy = Math.sin(S.aimAngle) * speed;
  ctx.fillStyle = 'rgba(255,240,200,0.85)';
  for (let i = 0; i < 26; i++) {
    const dt = 0.075;
    vy += 760 * dt;
    x += vx * dt;
    y += vy * dt;
    if (y > WATER_Y) break;
    if (i % 2 === 0) {
      ctx.globalAlpha = 0.85 - i * 0.028;
      ctx.beginPath();
      ctx.arc(x, y, 3.4 - i * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (S.charging) {
    const bx = ANGLER.x - 86, by = ANGLER.feet - 196;
    panel(bx - 8, by - 30, 196, 58, 0.72);
    text('CAST POWER', bx + 90, by - 15, 15, '#ffe9a8', 'center', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, bx, by, 180, 15, 7); ctx.fill();
    const grad = ctx.createLinearGradient(bx, 0, bx + 180, 0);
    grad.addColorStop(0, '#7fd08a');
    grad.addColorStop(0.65, '#f2c14e');
    grad.addColorStop(1, '#e85d4b');
    ctx.fillStyle = grad;
    roundRect(ctx, bx, by, 180 * S.charge, 15, 7); ctx.fill();
  }
}

function drawHUD() {
  panel(16, 14, 430, 52, 0.66);
  // Coin purse.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(44, 40, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c98f1a';
  ctx.beginPath(); ctx.arc(44, 40, 9, 0, Math.PI * 2); ctx.fill();
  text('¢', 44, 41, 15, '#fff3cf', 'center', 900);
  text(`${save.coins}`, 66, 41, 24, '#ffe9a8');
  text(`Day ${save.day}`, 150, 41, 21, '#ffffff');
  // Casts left as little bobbers.
  for (let i = 0; i < CASTS_PER_DAY; i++) {
    const x = 238 + i * 20;
    ctx.globalAlpha = i < S.castsLeft ? 1 : 0.22;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(x, 43, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath(); ctx.arc(x, 42, 6, Math.PI, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  text(`🐟 ${S.dayCatch.length} today · ${S.dayEarned}¢`, 150, 88, 18, '#cfe8ff');
  for (const b of BUTTONS) {
    const hover = S.mouse.x >= b.x && S.mouse.x <= b.x + b.w && S.mouse.y >= b.y && S.mouse.y <= b.y + b.h;
    ctx.fillStyle = hover ? 'rgba(242,193,78,0.92)' : 'rgba(16,22,44,0.72)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.7)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 18, hover ? '#2b2118' : '#ffe9a8', 'center', 800);
  }
  if (S.messageT > 0 && S.message) {
    const w = Math.min(880, 34 + S.message.length * 10.4);
    panel(W / 2 - w / 2, H - 58, w, 42, 0.78);
    text(S.message, W / 2, H - 37, 20, '#ffffff', 'center', 700);
  }
}

function drawReelMeters() {
  const h = S.hooked;
  if (!h) return;
  const x = 392, y = 96, w = 496;
  panel(x - 16, y - 42, w + 32, 118, 0.74);
  text(`${h.sp.name}  ·  ${h.kg.toFixed(2)} kg`, x + w / 2, y - 20, 21, RARITY[h.sp.rarity].color, 'center', 800);
  // Progress: fish silhouette travelling toward the pier.
  text('REEL', x, y + 12, 14, '#cfe8ff', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 52, y + 4, w - 52, 16, 8); ctx.fill();
  ctx.fillStyle = '#5fb6e8';
  roundRect(ctx, x + 52, y + 4, (w - 52) * h.progress, 16, 8); ctx.fill();
  // Tension: green to red, with the snap point marked.
  const lineStrength = 1 + save.gear.line * 0.34;
  text('LINE', x, y + 42, 14, '#cfe8ff', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 52, y + 34, w - 52, 16, 8); ctx.fill();
  const tFrac = clamp(h.tension / lineStrength, 0, 1);
  const grad = ctx.createLinearGradient(x + 52, 0, x + w, 0);
  grad.addColorStop(0, '#7fd08a');
  grad.addColorStop(0.62, '#f2c14e');
  grad.addColorStop(1, '#e85d4b');
  ctx.fillStyle = grad;
  roundRect(ctx, x + 52, y + 34, (w - 52) * tFrac, 16, 8); ctx.fill();
  if (tFrac > 0.82) text('⚠ EASE OFF!', x + w / 2, y + 68, 19, '#ff9d8a', 'center', 900);
  else if (h.surge > 0) text('It is running — let it tire!', x + w / 2, y + 68, 18, '#ffd28a', 'center', 800);
  else text(S.mouse.down ? 'Reeling… lean A/D against its run' : 'HOLD mouse / Space to reel', x + w / 2, y + 68, 17, '#e8f2ff', 'center', 700);
  // Direction arrow over the fish.
  const ax = h.x, ay = h.y - 52 * h.sp.size;
  ctx.fillStyle = h.surgeWarn > 0 ? '#ffd28a' : 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(ax + h.dir * 20, ay);
  ctx.lineTo(ax - h.dir * 8, ay - 10);
  ctx.lineTo(ax - h.dir * 8, ay + 10);
  ctx.closePath();
  ctx.fill();
}

function starsRow(cx, y, rarity) {
  const r = RARITY[rarity];
  for (let i = 0; i < 5; i++) {
    text('★', cx + (i - 2) * 30, y, 25, i < r.stars ? r.color : 'rgba(255,255,255,0.22)', 'center', 900);
  }
}

function drawCaughtCard() {
  const c = S.card;
  if (!c) return;
  const pop = clamp(S.cardT * 3.2, 0, 1);
  const ease = 1 - Math.pow(1 - pop, 3);
  const w = 520, hgt = 400;
  const x = W / 2 - w / 2, y = 128 + (1 - ease) * 46;
  ctx.save();
  ctx.globalAlpha = ease;
  panel(x, y, w, hgt, 0.94);
  ctx.strokeStyle = RARITY[c.sp.rarity].color;
  ctx.lineWidth = 3.5;
  roundRect(ctx, x, y, w, hgt, 18);
  ctx.stroke();
  if (c.isNew) {
    ctx.fillStyle = '#e85d4b';
    roundRect(ctx, W / 2 - 82, y + 16, 164, 34, 17); ctx.fill();
    text('★ NEW SPECIES! ★', W / 2, y + 34, 16, '#ffffff', 'center', 900);
  }
  text(c.sp.name, W / 2, y + 78, 36, '#ffffff', 'center', 900);
  text(RARITY[c.sp.rarity].name.toUpperCase(), W / 2, y + 110, 17, RARITY[c.sp.rarity].color, 'center', 900);
  starsRow(W / 2, y + 138, c.sp.rarity);
  // The fish itself, swimming in its card.
  const swimX = W / 2 + Math.sin(S.t * 1.4) * 26;
  drawFish(ctx, swimX, y + 214, c.sp, 1.55 * c.sp.size, 1, S.t * 9, Math.sin(S.t * 1.4) * 0.06); // the prize, swimming
  text(`${c.kg.toFixed(2)} kg${c.isBest ? '  ·  personal best!' : ''}`, W / 2, y + 284, 24, '#ffe9a8', 'center', 800);
  text(`+${c.coins} coins`, W / 2, y + 316, 27, '#f2c14e', 'center', 900);
  // Blurb, wrapped by hand into two centred lines.
  const words = c.sp.blurb.split(' ');
  let line1 = '', line2 = '';
  for (const word of words) {
    if ((line1 + ' ' + word).trim().length <= 44 && !line2) line1 = (line1 + ' ' + word).trim();
    else line2 = (line2 + ' ' + word).trim();
  }
  text(line1, W / 2, y + 338, 18, '#cfe8ff', 'center', 600);
  if (line2) text(line2, W / 2, y + 362, 18, '#cfe8ff', 'center', 600);
  ctx.restore();
  if (S.cardT > 0.7) text('Click to cast again', W / 2, y + hgt + 34, 19, '#ffffff', 'center', 700);
}

function drawShopIcon(kind, x, y, tier) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  if (kind === 'rod') {
    ctx.strokeStyle = ['#b08954', '#8a5a34', '#4a5568', '#f2c14e'][tier];
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-42, 40); ctx.quadraticCurveTo(6, -6, 46, -44); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,246,255,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(46, -44); ctx.quadraticCurveTo(52, -6, 44, 26); ctx.stroke();
    ctx.fillStyle = '#c9a24b';
    ctx.beginPath(); ctx.arc(-26, 28, 10, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'line') {
    ctx.strokeStyle = ['#cbb894', '#d9d3f2', '#f4f1de', '#ffe9a8'][tier];
    ctx.lineWidth = 3 + tier;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const px = -48 + i * 4, py = Math.sin(i * 0.75) * 22;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    drawBobber(52, -8);
  } else if (kind === 'lure') {
    drawFish(ctx, 0, 0, SPECIES[9], 0.85, 1, S.t * 6, 0.2);
    ctx.strokeStyle = 'rgba(240,246,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(38, -8); ctx.lineTo(58, -44); ctx.stroke();
    ctx.strokeStyle = '#c9a24b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-2, 26, 9, 0.4, 4.4); ctx.stroke();
  } else {
    drawLanternGlow(ctx, 0, 0, 74, 0.8);
    ctx.fillStyle = '#8a3b2e';
    roundRect(ctx, -17, -34, 34, 10, 4); ctx.fill();
    const g = ctx.createLinearGradient(0, -24, 0, 30);
    g.addColorStop(0, '#ffe3a1'); g.addColorStop(1, '#f08a3c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 2, 21, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a3b2e';
    roundRect(ctx, -14, 26, 28, 9, 4); ctx.fill();
  }
  ctx.restore();
}

function drawShop() {
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(76, 92, W - 152, 548, 0.96);
  text('TACKLE SHOP', W / 2, 140, 38, '#ffe9a8', 'center', 900);
  text(`You have ${save.coins} coins · click a card (or press 1–4) to upgrade · Esc to close`, W / 2, 174, 18, '#cfe8ff', 'center', 600);
  SHOP_CARDS.forEach((card, i) => {
    const item = card.item;
    const tier = save.gear[item.id];
    const maxed = tier >= 3;
    const price = maxed ? null : item.price[tier + 1];
    const afford = !maxed && save.coins >= price;
    const hover = S.mouse.x >= card.x && S.mouse.x <= card.x + card.w && S.mouse.y >= card.y && S.mouse.y <= card.y + card.h;
    ctx.fillStyle = hover && afford ? 'rgba(58,72,120,0.95)' : 'rgba(28,36,68,0.95)';
    roundRect(ctx, card.x, card.y, card.w, card.h, 16);
    ctx.fill();
    ctx.strokeStyle = afford ? 'rgba(242,193,78,0.85)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    text(`${i + 1}`, card.x + 24, card.y + 26, 17, '#8fa8c8', 'center', 900);
    drawShopIcon(item.icon, card.x + card.w / 2, card.y + 92, tier);
    text(item.tiers[tier], card.x + card.w / 2, card.y + 162, 22, '#ffffff', 'center', 900);
    // Tier pips.
    for (let p = 0; p < 4; p++) {
      ctx.fillStyle = p <= tier ? '#f2c14e' : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.arc(card.x + card.w / 2 + (p - 1.5) * 24, card.y + 190, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    text(item.desc[tier], card.x + card.w / 2, card.y + 222, 16.5, '#cfe8ff', 'center', 600);
    if (maxed) {
      text('FINEST THERE IS', card.x + card.w / 2, card.y + 282, 19, '#7fd08a', 'center', 900);
    } else {
      text(`Next: ${item.tiers[tier + 1]}`, card.x + card.w / 2, card.y + 256, 17, '#ffe9a8', 'center', 700);
      ctx.fillStyle = afford ? '#f2c14e' : 'rgba(255,255,255,0.16)';
      roundRect(ctx, card.x + 52, card.y + 272, card.w - 104, 40, 20);
      ctx.fill();
      text(`${price} coins`, card.x + card.w / 2, card.y + 293, 20, afford ? '#2b2118' : '#aebdd4', 'center', 900);
    }
  });
  text('Better tackle, rarer fish, bigger days. The Lantern King is still out there…', W / 2, 606, 18, '#8fa8c8', 'center', 600);
}

function drawLog() {
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(96, 74, W - 192, 578, 0.96);
  const found = SPECIES.filter((sp) => save.caught[sp.id]).length;
  text('LOG BOOK', W / 2, 118, 36, '#ffe9a8', 'center', 900);
  text(`${found} of ${SPECIES.length} species · ${save.totalCaught} fish landed all-time · ${save.totalEarned} coins earned · today: ${S.dayCatch.length} fish, ${S.dayEarned} coins`, W / 2, 150, 17.5, '#cfe8ff', 'center', 600);
  SPECIES.forEach((sp, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 132 + col * 352, y = 182 + row * 108;
    const n = save.caught[sp.id] || 0;
    ctx.fillStyle = 'rgba(28,36,68,0.9)';
    roundRect(ctx, x, y, 332, 96, 13);
    ctx.fill();
    ctx.strokeStyle = n ? RARITY[sp.rarity].color : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (n) drawFish(ctx, x + 66, y + 48, sp, 0.72 * sp.size, 1, S.t * 6 + i, 0);
    else {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.ellipse(x + 66, y + 48, 40, 15, 0, 0, Math.PI * 2); ctx.fill();
      text('?', x + 66, y + 49, 30, 'rgba(255,255,255,0.5)', 'center', 900);
    }
    text(n ? sp.name : '???', x + 128, y + 28, 19, n ? '#ffffff' : '#8fa8c8', 'left', 800);
    text(RARITY[sp.rarity].name, x + 128, y + 52, 15, RARITY[sp.rarity].color, 'left', 800);
    text(n ? `caught ×${n} · best ${save.best[sp.id].toFixed(2)} kg` : 'not yet landed', x + 128, y + 74, 15, '#cfe8ff', 'left', 600);
  });
  text('Press L or Esc to close', W / 2, 630, 16, '#8fa8c8', 'center', 600);
}

function drawHelp() {
  ctx.fillStyle = 'rgba(8,12,28,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(316, 108, 648, 504, 0.96);
  text('HOW TO FISH', W / 2, 158, 36, '#ffe9a8', 'center', 900);
  const lines = [
    ['Aim', 'Move the mouse — the dotted arc is your cast.'],
    ['Cast', 'Hold mouse / Space to charge power, release to throw.'],
    ['Far = rare', 'Deep water and a better lure draw rarer species.'],
    ['Bite!', 'When the bobber plunges and “!” flashes, click fast.'],
    ['Reel duel', 'Hold to reel. Tension climbs — ease off or it snaps.'],
    ['Surges', 'A shiver and arrow warn of a run: release, let it tire.'],
    ['Lean', 'A/D or ←/→ against its run to reel faster, safer.'],
    ['Day', `${CASTS_PER_DAY} casts from gold afternoon to lantern-lit night.`],
    ['Shop / Log', 'B opens the tackle shop, L the log book, M mutes.'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 208 + i * 42;
    text(k, 372, y, 19, '#f2c14e', 'left', 900);
    text(v, 512, y, 18.5, '#e8f2ff', 'left', 600);
  });
  text('Click or press Esc to close', W / 2, 588, 16, '#8fa8c8', 'center', 600);
}

function drawTitle() {
  const bobY = Math.sin(S.t * 1.5) * 5;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 96px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20,16,48,0.55)';
  ctx.fillText('LANTERN TIDE', W / 2 + 4, 150 + bobY + 4);
  const grad = ctx.createLinearGradient(0, 96, 0, 176);
  grad.addColorStop(0, '#fff3cf');
  grad.addColorStop(0.55, '#f2c14e');
  grad.addColorStop(1, '#e8843c');
  ctx.fillStyle = grad;
  ctx.fillText('LANTERN TIDE', W / 2, 150 + bobY);
  ctx.restore();
  text('a dusk fishing game · twelve fish · one legend', W / 2, 208 + bobY, 23, '#ffffff', 'center', 700);
  panel(452, 238, 688, 128, 0.72);
  text('Aim with the mouse · hold to charge · release to cast', 796, 272, 20, '#e8f2ff', 'center', 700);
  text('Click the bite, then hold & release to win the reel duel', 796, 304, 20, '#e8f2ff', 'center', 700);
  text('Sell the day, upgrade your tackle, fill the log book', 796, 336, 20, '#e8f2ff', 'center', 700);
  const pulse = 0.72 + Math.sin(S.t * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  text(save.totalCaught > 0 ? `▶  Click to fish — Day ${save.day} awaits` : '▶  Click to start fishing', W / 2, 412, 28, '#ffe9a8', 'center', 900);
  ctx.globalAlpha = 1;
}

function drawDayEnd() {
  panel(356, 108, 568, 470, 0.95);
  text('🌙  DAY COMPLETE', W / 2, 160, 38, '#ffe9a8', 'center', 900);
  text(`The lanterns dim. Here is what the day was worth:`, W / 2, 200, 18, '#cfe8ff', 'center', 600);
  const rows = S.dayCatch.slice(-7);
  if (!rows.length) text('No fish today. The lake keeps its secrets… this time.', W / 2, 268, 20, '#e8f2ff', 'center', 700);
  rows.forEach((c, i) => {
    const y = 242 + i * 40;
    drawFish(ctx, 452, y, c.sp, 0.5 * c.sp.size, 1, S.t * 6 + i, 0);
    text(c.sp.name, 512, y, 19, RARITY[c.sp.rarity].color, 'left', 800);
    text(`${c.kg.toFixed(2)} kg`, 716, y, 18, '#e8f2ff', 'right', 600);
    text(`${c.coins}¢`, 820, y, 19, '#f2c14e', 'right', 900);
  });
  const best = S.dayCatch.reduce((a, c) => (!a || c.coins > a.coins ? c : a), null);
  text(`Day total: ${S.dayCatch.length} fish · ${S.dayEarned} coins${best ? ` · best: ${best.sp.name}` : ''}`, W / 2, 540 - 8, 21, '#ffffff', 'center', 900);
  text('Click for a new day — or press B to shop first', W / 2, 596, 18, '#8fa8c8', 'center', 600);
}

function render() {
  const dk = S.mode === 'title' ? 0.42 : dusk();
  ctx.save();
  if (S.shake > 0) ctx.translate(rand(-S.shake, S.shake), rand(-S.shake, S.shake));
  drawSky(ctx, dk, S.t, stars);
  drawClouds(ctx, dk, S.t);
  drawMountains(ctx, dk);
  drawWater(ctx, dk, S.t, kelp, bubbles);
  // Ambient fish under the surface, dimmer with depth.
  for (const f of S.ambient) {
    drawFish(ctx, f.x, f.y + Math.sin(S.t * 1.3 + f.p) * 6, f.sp, 0.62 * f.sp.size, f.dir, f.p, 0, 0.5);
  }
  // Leaping trout.
  if (S.jumpFish) {
    const a = S.jumpFish.age / 0.95;
    const jx = S.jumpFish.x + a * 120;
    const jy = WATER_Y - Math.sin(a * Math.PI) * 92;
    drawFish(ctx, jx, jy, S.jumpFish.sp, 0.95, 1, S.t * 14, (a - 0.5) * 1.5);
  }
  // Ripples.
  for (const r of S.ripples) {
    ctx.strokeStyle = `rgba(220,240,255,${0.55 * (1 - r.age / r.life)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawPier(ctx, dk, S.t);
  // Fireflies once it is properly dusk.
  if (dk > 0.45) {
    for (let i = 0; i < 22; i++) {
      const fx = 120 + ((i * 173 + S.t * (9 + i % 5)) % 1080);
      const fy = 330 + Math.sin(S.t * 0.9 + i * 2.4) * 52 + (i % 4) * 18;
      ctx.globalAlpha = (dk - 0.45) * (0.5 + 0.5 * Math.sin(S.t * 2.6 + i * 3.1));
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(fx, fy, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Rod angle follows the mode: aim, cast follow-through, or straining reel.
  let rodAngle = -0.62, bend = 0.06;
  if (S.mode === 'aim') { rodAngle = S.aimAngle + 0.34 - S.charge * 0.22; bend = 0.08 + S.charge * 0.3; }
  if (S.mode === 'cast') { rodAngle = -0.28; bend = 0.12; }
  if (S.mode === 'wait' || S.mode === 'bite') { rodAngle = -0.5; bend = S.mode === 'bite' ? 0.42 : 0.14; }
  if (S.mode === 'reel' && S.hooked) { rodAngle = -0.46; bend = 0.25 + clamp(S.hooked.tension, 0, 1) * 0.75; }
  if (S.mode === 'caught') { rodAngle = -0.95; bend = 0.18; }
  const tip = drawAngler(ctx, dk, S.t, rodAngle, bend, S.lean, S.charging);
  drawAimGuide(tip);
  drawLine(tip);
  // The hooked fish, thrashing on the line.
  if (S.mode === 'reel' && S.hooked) {
    const h = S.hooked;
    drawFish(ctx, h.x, h.y, h.sp, 0.92 * h.sp.size, h.dir, h.flap, Math.sin(S.t * 3.2) * 0.14);
    if (h.y < WATER_Y + 66) {
      ctx.strokeStyle = 'rgba(220,240,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(h.x, WATER_Y + 4, 44 * h.sp.size, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (S.mode === 'bite') {
    const bx = S.lure.x, by = WATER_Y - 74 + Math.sin(S.t * 16) * 5;
    ctx.fillStyle = '#e85d4b';
    ctx.beginPath(); ctx.arc(bx, by, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    text('!', bx, by + 2, 38, '#ffffff', 'center', 900);
  }
  // Particles and floating text.
  for (const p of S.particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of S.floaters) {
    ctx.globalAlpha = 1 - (f.age / f.life) ** 2;
    text(f.text, f.x, f.y, f.size, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHUD();
  if (S.mode === 'reel') drawReelMeters();
  if (S.mode === 'title') drawTitle();
  if (S.mode === 'caught') drawCaughtCard();
  if (S.mode === 'dayend') drawDayEnd();
  if (S.overlay === 'shop') drawShop();
  if (S.overlay === 'log') drawLog();
  if (S.overlay === 'help') drawHelp();
}

// ---- screenshot poses (?shot=title|reel|caught|shop) ------------------------
// Real renders of this same code, posed deterministically for the dossier.
function setupShot() {
  if (!SHOT) return;
  save.coins = 486;
  save.day = 4;
  save.gear = { rod: 2, line: 2, lure: 2, lamp: 1 };
  S.castsLeft = 6;
  S.dayCatch = [
    { sp: SPECIES[4], kg: 1.84, coins: 41 },
    { sp: SPECIES[5], kg: 3.92, coins: 88 },
    { sp: SPECIES[6], kg: 2.61, coins: 104 },
  ];
  S.dayEarned = 233;
  for (const sp of SPECIES.slice(0, 9)) {
    save.caught[sp.id] = 2 + (sp.rarity * 2);
    save.best[sp.id] = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * 0.62;
  }
  save.totalCaught = 37;
  save.totalEarned = 1486;
  if (SHOT === 'title') {
    S.mode = 'title';
    S.jumpFish = { x: 838, age: 0.42, sp: SPECIES[4] };
  } else if (SHOT === 'reel') {
    S.mode = 'reel';
    S.lure = { x: 968, y: WATER_Y + 2, flying: false };
    const sp = SPECIES[8]; // Glass Eel, mid-duel
    S.hooked = {
      sp, kg: 2.47, coins: 196, x: 872, y: WATER_Y + 74, dir: 1,
      progress: 0.46, tension: 0.62, stamina: 0.7,
      surge: 0, surgeT: 2, surgeWarn: 0.4, flap: 2.2, clickT: 0,
    };
    S.mouse.down = true;
    splash(872, WATER_Y, 26, 1);
    say('Hooked! Hold to reel — ease off when it surges!', 9);
  } else if (SHOT === 'caught') {
    S.mode = 'caught';
    S.castsLeft = 3;
    const sp = SPECIES[10]; // Moonmoth Fish under a risen moon
    S.card = { sp, kg: 3.86, coins: 438, isBest: true, isNew: true };
    S.cardT = 1.2;
    S.dayCatch.push({ sp, kg: 3.86, coins: 438 });
    S.dayEarned += 438;
    sparkle(ANGLER.x + 120, WATER_Y - 70, '#f2c14e', 30);
    say('Caught a Moonmoth Fish! 3.86 kg — 438 coins.', 9);
  } else if (SHOT === 'shop') {
    S.mode = 'aim';
    S.overlay = 'shop';
    S.mouse.x = 640; S.mouse.y = 360;
  } else if (SHOT === 'log') {
    S.mode = 'aim';
    S.overlay = 'log';
  }
}

setupShot();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else { S.t += dt; S.particles = S.particles.filter((p) => { p.age += dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.age < p.life; }); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
