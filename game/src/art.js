// Lantern Tide — all art is drawn with canvas paths at runtime.
// No image files: sky, mountains, pier, angler, fish and lanterns are code.

export const W = 1280;
export const H = 720;
export const WATER_Y = 442;
export const PIER_END = 392;
export const ANGLER = { x: 318, feet: 428 };

const lerp = (a, b, t) => a + (b - a) * t;
export function mix(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}

// dusk: 0 = golden late afternoon, 1 = deep blue night with lanterns lit.
export function drawSky(ctx, dusk, t, rngStars) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, mix('#7fb2d9', '#141c3d', dusk));
  g.addColorStop(0.45, mix('#f2c98a', '#3d3566', dusk));
  g.addColorStop(0.78, mix('#f79d65', '#8a4a63', dusk));
  g.addColorStop(1, mix('#f9d976', '#c96f4a', dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Stars fade in as the day ends.
  if (dusk > 0.35) {
    ctx.fillStyle = '#ffffff';
    for (const s of rngStars) {
      const tw = 0.5 + 0.5 * Math.sin(t * 1.7 + s.p);
      ctx.globalAlpha = (dusk - 0.35) * 1.4 * tw * s.a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // The sun sinks; the moon climbs on the other side.
  const sunX = 1042, sunY = lerp(196, 448, dusk);
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,214,130,0.85)');
  glow.addColorStop(0.35, 'rgba(255,160,90,0.35)');
  glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = mix('#fff3c4', '#ffb36b', dusk);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  if (dusk > 0.25) {
    const mx = 176, my = lerp(292, 104, dusk);
    ctx.globalAlpha = Math.min(1, (dusk - 0.25) * 2);
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 84);
    halo.addColorStop(0, 'rgba(244,241,222,0.5)');
    halo.addColorStop(1, 'rgba(244,241,222,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(mx - 90, my - 90, 180, 180);
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,185,160,0.55)';
    for (const [dx, dy, r] of [[-8, -6, 5.5], [9, 4, 4.2], [-2, 12, 3.4], [12, -11, 3]]) {
      ctx.beginPath();
      ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function drawClouds(ctx, dusk, t) {
  ctx.fillStyle = mix('#ffffff', '#2c2a52', dusk * 0.85);
  const clouds = [
    { x: 180, y: 92, s: 1.15, v: 4 }, { x: 560, y: 64, s: 0.8, v: 6 },
    { x: 1010, y: 128, s: 1.3, v: 3 }, { x: 760, y: 168, s: 0.62, v: 8 },
    { x: 330, y: 196, s: 0.55, v: 7 },
  ];
  for (const c of clouds) {
    const x = ((c.x + t * c.v) % (W + 360)) - 180;
    ctx.globalAlpha = 0.5 - dusk * 0.22;
    for (const [dx, dy, r] of [[0, 0, 42], [44, 6, 32], [-46, 8, 30], [8, -16, 30]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * c.s, c.y + dy * c.s, r * c.s * 1.5, r * c.s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Distant birds heading home.
  ctx.strokeStyle = mix('#5a4a52', '#0d1126', dusk);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 263 + t * 26) % (W + 120)) - 60;
    const by = 108 + i * 22 + Math.sin(t * 2 + i) * 5;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

export function drawMountains(ctx, dusk) {
  const ridge = (base, amp, seed, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * amp * 0.28;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath();
    ctx.fill();
  };
  ridge(442, 150, 1.3, mix('#8a7ba8', '#232048', dusk));
  ridge(446, 96, 4.1, mix('#5f5484', '#191638', dusk));
  // Pine silhouettes on the near shore, right side.
  ctx.fillStyle = mix('#3c3a5e', '#100e28', dusk);
  for (let i = 0; i < 9; i++) {
    const x = 1130 + i * 19, hgt = 44 + ((i * 37) % 30);
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 8, WATER_Y - hgt);
    ctx.lineTo(x + 16, WATER_Y);
    ctx.closePath();
    ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWater(ctx, dusk, t, kelp, bubbles) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, mix('#3f7ea6', '#1d2a52', dusk));
  g.addColorStop(0.25, mix('#2f648c', '#16224a', dusk));
  g.addColorStop(1, mix('#173a5c', '#0a1230', dusk));
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path on the surface.
  ctx.fillStyle = 'rgba(255,205,120,0.5)';
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 6 + i * 5.6;
    const spread = 26 + i * 3.4;
    const x = 1042 + Math.sin(t * 1.6 + i * 2.7) * spread * 0.55 + Math.sin(i * 12.9) * spread * 0.4;
    const w = 12 + ((i * 29) % 34);
    ctx.globalAlpha = (0.34 - i * 0.005) * (1 - dusk * 0.55);
    ctx.fillRect(x - w / 2, y, w, 2.6);
  }
  ctx.globalAlpha = 1;

  // Gentle surface wavelets.
  ctx.strokeStyle = 'rgba(220,240,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = WATER_Y + 10 + i * 19;
    ctx.globalAlpha = 0.30 - i * 0.016;
    ctx.beginPath();
    for (let x = PIER_END - 60; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.02 + t * 1.8 + i * 1.9) * 2.4;
      if (x === PIER_END - 60) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Lake bed, stones and swaying kelp.
  ctx.fillStyle = mix('#24425e', '#0d1836', dusk);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 26 - Math.sin(x * 0.008 + 2) * 13);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = mix('#2e7d6b', '#17453f', dusk);
  ctx.lineCap = 'round';
  for (const k of kelp) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(k.x, H - 18);
    ctx.quadraticCurveTo(k.x + Math.sin(t * 0.9 + k.p) * 14, H - 18 - k.h * 0.55,
      k.x + Math.sin(t * 0.9 + k.p + 0.7) * 22, H - 18 - k.h);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(k.x + 9, H - 16);
    ctx.quadraticCurveTo(k.x + 9 + Math.cos(t * 0.8 + k.p) * 10, H - 16 - k.h * 0.4,
      k.x + 9 + Math.cos(t * 0.8 + k.p + 0.6) * 16, H - 16 - k.h * 0.72);
    ctx.stroke();
  }
  // Rising bubbles.
  ctx.strokeStyle = 'rgba(200,235,255,0.55)';
  ctx.lineWidth = 1.4;
  for (const b of bubbles) {
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(t * 2 + b.y * 0.05) * 3, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawLanternGlow(ctx, x, y, r, strength) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(255,196,96,${0.75 * strength})`);
  g.addColorStop(0.4, `rgba(255,160,70,${0.28 * strength})`);
  g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function lantern(ctx, x, y, t, dusk, scale = 1) {
  const sway = Math.sin(t * 1.3 + x * 0.05) * 2.2;
  ctx.save();
  ctx.translate(x + sway, y);
  ctx.scale(scale, scale);
  drawLanternGlow(ctx, 0, 14, 86, 0.35 + dusk * 0.85);
  ctx.strokeStyle = '#3a2c22';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -4); ctx.stroke();
  ctx.fillStyle = '#8a3b2e';
  roundRect(ctx, -11, -4, 22, 7, 3); ctx.fill();
  const body = ctx.createLinearGradient(0, 3, 0, 34);
  body.addColorStop(0, '#ffe3a1');
  body.addColorStop(0.5, '#ffb85c');
  body.addColorStop(1, '#f08a3c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 18, 13.5, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,80,30,0.65)';
  ctx.lineWidth = 1.4;
  for (const dx of [-8, -4, 0, 4, 8]) {
    ctx.beginPath();
    ctx.moveTo(dx, 4.5);
    ctx.quadraticCurveTo(dx * 1.45, 18, dx, 31.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a3b2e';
  roundRect(ctx, -9, 31, 18, 6, 3); ctx.fill();
  ctx.strokeStyle = '#c9563c';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, 37); ctx.lineTo(Math.sin(t * 2 + x) * 3, 52); ctx.stroke();
  ctx.restore();
}

export function drawPier(ctx, dusk, t) {
  // Grassy bank on the far left.
  ctx.fillStyle = mix('#4a6b4f', '#1e2c33', dusk);
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y + 40);
  ctx.quadraticCurveTo(60, 372, 150, 402);
  ctx.lineTo(210, 428);
  ctx.lineTo(0, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix('#5d8560', '#263a3a', dusk);
  for (let i = 0; i < 22; i++) {
    const x = 8 + i * 9, y = 414 - Math.sin(i * 1.3) * 14 - (i < 12 ? i * 1.6 : 18);
    ctx.beginPath();
    ctx.moveTo(x, y + 16);
    ctx.quadraticCurveTo(x + 2, y, x + 6, y - 8 - (i % 4) * 3);
    ctx.quadraticCurveTo(x + 7, y + 6, x + 9, y + 16);
    ctx.closePath();
    ctx.fill();
  }
  // Posts down into the water.
  ctx.fillStyle = mix('#5d4630', '#2e2118', dusk);
  for (const x of [120, 215, 305, 372]) ctx.fillRect(x, 428, 15, 118);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const x of [120, 215, 305, 372]) ctx.fillRect(x + 10, 428, 5, 118);
  // Deck planks.
  for (let i = 0; i < 11; i++) {
    const x = 96 + i * 27;
    ctx.fillStyle = mix(i % 2 ? '#8a6a48' : '#7d5f3e', i % 2 ? '#453322' : '#3c2c1e', dusk);
    roundRect(ctx, x, 416, 25, 15, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(40,26,14,0.55)';
    ctx.beginPath(); ctx.arc(x + 5, 423, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 20, 423, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Rope rail with hanging lanterns.
  ctx.strokeStyle = mix('#6d5136', '#33241a', dusk);
  ctx.lineWidth = 5;
  for (const x of [128, 232, 384]) { ctx.beginPath(); ctx.moveTo(x, 418); ctx.lineTo(x, 316); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(90,66,40,0.9)';
  ctx.lineWidth = 2.6;
  for (const [a, b] of [[128, 232], [232, 384]]) {
    ctx.beginPath();
    ctx.moveTo(a, 320);
    ctx.quadraticCurveTo((a + b) / 2, 352, b, 320);
    ctx.stroke();
  }
  lantern(ctx, 180, 338, t, dusk, 0.92);
  lantern(ctx, 308, 336, t + 1.4, dusk, 1.05);
  // Tackle crate and bucket beside the angler.
  ctx.fillStyle = mix('#7d5f3e', '#3c2c1e', dusk);
  roundRect(ctx, 238, 386, 46, 32, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,14,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(242, 390, 38, 24);
  ctx.beginPath(); ctx.moveTo(238, 402); ctx.lineTo(284, 402); ctx.stroke();
  ctx.fillStyle = mix('#b8563c', '#5e2c20', dusk);
  ctx.beginPath();
  ctx.moveTo(352, 398); ctx.lineTo(382, 398); ctx.lineTo(378, 428); ctx.lineTo(356, 428);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(230,230,230,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(367, 398, 14, Math.PI, Math.PI * 2); ctx.stroke();
}

// A fish drawn facing +x, centred on (x, y). scale ~ body length / 90.
export function drawFish(ctx, x, y, sp, scale, dir = 1, flap = 0, tilt = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * dir);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(flap) * 7;
  // Tail fin.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-58, -20 + wag, -62, -26 + wag);
  ctx.quadraticCurveTo(-52, 0, -62, 26 + wag);
  ctx.quadraticCurveTo(-58, 20 + wag, -34, 0);
  ctx.closePath();
  ctx.fill();
  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-14, -17);
  ctx.quadraticCurveTo(2, -34, 20, -16);
  ctx.quadraticCurveTo(2, -11, -14, -17);
  ctx.closePath();
  ctx.fill();
  // Body.
  const g = ctx.createLinearGradient(0, -22, 0, 22);
  g.addColorStop(0, sp.body);
  g.addColorStop(0.62, sp.body);
  g.addColorStop(1, sp.belly);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-40, 0);
  ctx.quadraticCurveTo(-18, -23, 16, -20);
  ctx.quadraticCurveTo(42, -14, 50, 0);
  ctx.quadraticCurveTo(42, 15, 14, 20);
  ctx.quadraticCurveTo(-18, 23, -40, 0);
  ctx.closePath();
  ctx.fill();
  // Belly sheen + scale arcs.
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-16 + i * 15, 2, 11, -0.9, 0.9);
    ctx.stroke();
  }
  // Species markings.
  if (sp.id === 'perch' || sp.id === 'king') {
    ctx.fillStyle = 'rgba(90,50,10,0.4)';
    for (const dx of [-18, -2, 14]) {
      ctx.beginPath();
      ctx.ellipse(dx, 0, 5, 17, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (sp.id === 'koi') {
    ctx.fillStyle = '#d95f4b';
    ctx.beginPath(); ctx.ellipse(2, -6, 15, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-24, 7, 9, 6, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  if (sp.id === 'trout' || sp.id === 'moonfish') {
    ctx.fillStyle = sp.id === 'trout' ? 'rgba(255,220,170,0.8)' : 'rgba(255,255,255,0.9)';
    for (const [dx, dy] of [[-22, -6], [-6, 4], [8, -9], [20, 3], [-14, 10], [28, -4]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (sp.id === 'catfish' || sp.id === 'sturgeon') {
    ctx.strokeStyle = sp.fin;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(46, 5 * s);
      ctx.quadraticCurveTo(64, 10 * s + wag * 0.4, 74, 4 * s);
      ctx.stroke();
    }
  }
  if (sp.id === 'king') {
    // A tiny crown of light: the whole point of the pier.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(18, -24); ctx.lineTo(22, -38); ctx.lineTo(29, -27);
    ctx.lineTo(36, -40); ctx.lineTo(41, -25); ctx.lineTo(46, -34); ctx.lineTo(46, -21);
    ctx.closePath(); ctx.fill();
  }
  // Pectoral fin, gill, eye, mouth.
  ctx.fillStyle = sp.fin;
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.ellipse(16, 10, 13, 6, 0.7 + Math.sin(flap) * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(28, 0, 15, -1.05, 1.05);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(38, -6, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c2430';
  ctx.beginPath(); ctx.arc(39.6, -6, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(40.6, -7.4, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(47, 4, 5, 0.5, 2.2);
  ctx.stroke();
  ctx.restore();
}

// The angler: straw hat, teal coat, scarf. rodTip is returned for the line.
// bend 0..1 pulls the rod tip down toward the water; lean -1..1 shifts stance.
export function drawAngler(ctx, dusk, t, rodAngle, bend, lean, charging) {
  const { x, feet } = ANGLER;
  const bob = Math.sin(t * 1.8) * 1.6;
  const hipX = x + lean * 7, hipY = feet - 58 + bob;
  const shoulderX = hipX + 6 + lean * 9, shoulderY = hipY - 46;
  ctx.save();
  ctx.lineCap = 'round';
  // Legs and boots.
  ctx.strokeStyle = mix('#3d4a63', '#1d2438', dusk);
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(hipX - 4, hipY); ctx.lineTo(x - 13, feet - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX + 6, hipY); ctx.lineTo(x + 19, feet - 4); ctx.stroke();
  ctx.fillStyle = mix('#4a3220', '#241708', dusk);
  roundRect(ctx, x - 24, feet - 9, 22, 9, 4); ctx.fill();
  roundRect(ctx, x + 10, feet - 9, 24, 9, 4); ctx.fill();
  // Coat.
  const coat = ctx.createLinearGradient(shoulderX, shoulderY, hipX, hipY + 16);
  coat.addColorStop(0, mix('#2e7d74', '#173f3c', dusk));
  coat.addColorStop(1, mix('#1f5a54', '#102c2a', dusk));
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 17, shoulderY + 2);
  ctx.quadraticCurveTo(shoulderX + 4, shoulderY - 10, shoulderX + 19, shoulderY + 4);
  ctx.quadraticCurveTo(hipX + 22, hipY + 8, hipX + 15, hipY + 22);
  ctx.lineTo(hipX - 18, hipY + 22);
  ctx.quadraticCurveTo(hipX - 22, hipY - 16, shoulderX - 17, shoulderY + 2);
  ctx.closePath();
  ctx.fill();
  // Scarf tails fluttering.
  ctx.strokeStyle = mix('#d95f4b', '#7e3325', dusk);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 8, shoulderY + 8);
  ctx.quadraticCurveTo(shoulderX - 30, shoulderY + 16 + Math.sin(t * 3.1) * 4,
    shoulderX - 38, shoulderY + 34 + Math.sin(t * 3.1 + 1) * 6);
  ctx.stroke();
  // Head and straw hat.
  const headX = shoulderX + 7, headY = shoulderY - 22;
  ctx.fillStyle = mix('#f0c297', '#a87a52', dusk);
  ctx.beginPath(); ctx.arc(headX, headY, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(headX + 8, headY - 1, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.8)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(headX + 7, headY + 5, 4.5, 0.15, 1.5); ctx.stroke();
  ctx.fillStyle = mix('#e8c97a', '#8a743c', dusk);
  ctx.beginPath(); ctx.ellipse(headX, headY - 11, 27, 7.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX - 2, headY - 16, 15, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = mix('#c9563c', '#6d2c1e', dusk);
  ctx.fillRect(headX - 17, headY - 15, 30, 5);
  // Arms to the rod grip.
  const gripX = shoulderX + 34, gripY = shoulderY + 26 + (charging ? Math.sin(t * 22) * 1.6 : 0);
  ctx.strokeStyle = mix('#2e7d74', '#173f3c', dusk);
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(shoulderX + 10, shoulderY + 12); ctx.lineTo(gripX - 8, gripY + 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX + 2, shoulderY + 16); ctx.lineTo(gripX + 10, gripY - 4); ctx.stroke();
  ctx.fillStyle = mix('#f0c297', '#a87a52', dusk);
  ctx.beginPath(); ctx.arc(gripX - 6, gripY + 7, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX + 11, gripY - 5, 6, 0, Math.PI * 2); ctx.fill();
  // Rod: a tapered curve from grip to tip, bending under load.
  const rodLen = 218;
  const tipX = gripX + Math.cos(rodAngle) * rodLen;
  const tipY = gripY + Math.sin(rodAngle) * rodLen + bend * 74;
  const midX = gripX + Math.cos(rodAngle) * rodLen * 0.55;
  const midY = gripY + Math.sin(rodAngle) * rodLen * 0.55 + bend * 20;
  ctx.strokeStyle = mix('#7a4a26', '#3d2410', dusk);
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(gripX - 16, gripY + 12); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(gripX - 14, gripY + 10); ctx.quadraticCurveTo(midX, midY - 2, tipX, tipY - 1); ctx.stroke();
  // Reel spool.
  ctx.fillStyle = '#c9a24b';
  ctx.beginPath(); ctx.arc(gripX + 2, gripY + 13, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a4632';
  ctx.beginPath(); ctx.arc(gripX + 2, gripY + 13, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  return { x: tipX, y: tipY, gripX, gripY };
}
