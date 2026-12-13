// Lantern Tide — species, rarity tiers and the tackle shop catalogue.
// Every name, colour and price here is original to this game.

export const RARITY = [
  { name: 'Common',    color: '#b8c7d9', stars: 1 },
  { name: 'Uncommon',  color: '#7fd08a', stars: 2 },
  { name: 'Rare',      color: '#5fb6e8', stars: 3 },
  { name: 'Epic',      color: '#c58ae8', stars: 4 },
  { name: 'Legendary', color: '#f2c14e', stars: 5 },
];

// depth: 0 = hugs the surface, 1 = lives on the lake bed.
// far:   0 = bites close to the pier, 1 = only out in the deep middle.
// fight: how hard it pulls during the reel duel (0..1).
export const SPECIES = [
  { id: 'minnow',   name: 'Copper Minnow',    rarity: 0, body: '#d98a4b', belly: '#f4cf9e', fin: '#a85f2c', size: 0.55, kg: [0.1, 0.5],   coins: 6,   depth: 0.15, far: 0.1, fight: 0.15, blurb: 'A pocketful of sunset scales. The pier cats adore them.' },
  { id: 'perch',    name: 'Lantern Perch',    rarity: 0, body: '#e8b64c', belly: '#f7e3ac', fin: '#c07f2a', size: 0.75, kg: [0.3, 1.2],   coins: 11,  depth: 0.35, far: 0.25, fight: 0.3,  blurb: 'Its flank stripes glow faintly when the lamps come on.' },
  { id: 'dace',     name: 'Mist Dace',        rarity: 0, body: '#9db8c8', belly: '#e6f0f4', fin: '#6d8ea3', size: 0.7,  kg: [0.2, 0.9],   coins: 9,   depth: 0.25, far: 0.35, fight: 0.28, blurb: 'Vanishes into morning fog, reappears on your hook.' },
  { id: 'bream',    name: 'Amber Bream',      rarity: 1, body: '#c98f3d', belly: '#eed9a8', fin: '#96631f', size: 1.0,  kg: [0.8, 2.6],   coins: 24,  depth: 0.55, far: 0.4,  fight: 0.45, blurb: 'Slow, round and proud of both. Tastes of honey and smoke.' },
  { id: 'trout',    name: 'Ember Trout',      rarity: 1, body: '#b85c48', belly: '#f2c9a0', fin: '#7e3a2e', size: 1.05, kg: [0.7, 2.4],   coins: 30,  depth: 0.3,  far: 0.55, fight: 0.6,  blurb: 'Leaps at dusk like a spark trying to get back to the fire.' },
  { id: 'pike',     name: 'Reed Pike',        rarity: 2, body: '#5f8f5a', belly: '#d8e6b8', fin: '#3c6339', size: 1.35, kg: [1.8, 5.5],   coins: 58,  depth: 0.45, far: 0.5,  fight: 0.75, blurb: 'An ambush with teeth. Mind your fingers, mind your line.' },
  { id: 'koi',      name: 'Paper Koi',        rarity: 2, body: '#f0e6da', belly: '#ffffff', fin: '#d95f4b', size: 1.1,  kg: [1.2, 4.0],   coins: 72,  depth: 0.2,  far: 0.65, fight: 0.55, blurb: 'White as a festival lantern, with one red seal on its side.' },
  { id: 'catfish',  name: 'Mudbell Catfish',  rarity: 2, body: '#5a5f7d', belly: '#a8adc4', fin: '#3c405c', size: 1.45, kg: [2.5, 8.0],   coins: 66,  depth: 0.9,  far: 0.45, fight: 0.7,  blurb: 'Rings the lake bed like a bell nobody else can hear.' },
  { id: 'eel',      name: 'Glass Eel',        rarity: 3, body: '#8fd8d2', belly: '#e2fbf6', fin: '#4fa8a2', size: 1.25, kg: [0.9, 3.2],   coins: 130, depth: 0.75, far: 0.7,  fight: 0.8,  blurb: 'You can watch its heart beat. It watches yours back.' },
  { id: 'sturgeon', name: 'Old Sturgeon',     rarity: 3, body: '#6d7a8a', belly: '#c4cdd6', fin: '#46525f', size: 1.7,  kg: [6.0, 16.0],  coins: 170, depth: 0.95, far: 0.8,  fight: 0.9,  blurb: 'Older than the pier, older than the village, still unimpressed.' },
  { id: 'moonfish', name: 'Moonmoth Fish',    rarity: 4, body: '#d9d3f2', belly: '#ffffff', fin: '#9a8ad8', size: 1.15, kg: [1.5, 4.5],   coins: 320, depth: 0.1,  far: 0.9,  fight: 0.85, blurb: 'Only surfaces when the moon does. Sells for a small fortune.' },
  { id: 'king',     name: 'The Lantern King', rarity: 4, body: '#f2c14e', belly: '#fff3cf', fin: '#c07f1a', size: 1.9,  kg: [8.0, 22.0],  coins: 600, depth: 0.6,  far: 1.0,  fight: 1.0,  blurb: 'Every lantern on the pier was lit for this one fish.' },
];

export const SHOP = [
  { id: 'rod',  name: 'Rod',  icon: 'rod',  tiers: ['Bamboo Rod', 'Cedar Rod', 'Carbon Rod', 'Lantern Rod'],
    desc: ['Reels in at a gentle pace.', 'Reels 25% faster.', 'Reels 55% faster.', 'Reels 90% faster. It hums.'],
    price: [0, 60, 160, 380] },
  { id: 'line', name: 'Line', icon: 'line', tiers: ['Twine Line', 'Braided Line', 'Silk Line', 'Moonthread Line'],
    desc: ['Snaps if tension maxes out.', 'Tolerates 30% more tension.', 'Tolerates 65% more tension.', 'Nearly unbreakable. Nearly.'],
    price: [0, 50, 140, 330] },
  { id: 'lure', name: 'Lure', icon: 'lure', tiers: ['Bread Crust', 'Copper Spoon', 'Firefly Jig', 'Moonmoth Lure'],
    desc: ['Common fish, mostly.', 'Rarer fish notice you.', 'Epic fish come looking.', 'Legendaries circle below.'],
    price: [0, 70, 190, 450] },
  { id: 'lamp', name: 'Lamp', icon: 'lamp', tiers: ['Candle Jar', 'Oil Lamp', 'Storm Lantern', 'Tide Lantern'],
    desc: ['A little light on the pier.', 'Fish bite sooner.', 'Fish bite much sooner.', 'The whole lake leans in.'],
    price: [0, 45, 120, 300] },
];

export const CASTS_PER_DAY = 10;

// Pick the species that bites: distance cast and lure tier pull the pool
// toward far-water rarities; depth of the bobber favours matching fish.
export function pickSpecies(rng, far01, lureTier, dusk01) {
  const weights = SPECIES.map((sp) => {
    let w = Math.pow(0.32, sp.rarity) * (1 + lureTier * 0.55 * sp.rarity);
    const farFit = 1 - Math.abs(sp.far - far01);
    w *= 0.25 + farFit * farFit * 1.6;
    if (sp.id === 'moonfish' || sp.id === 'king') w *= 0.25 + dusk01 * 1.5; // night fish
    if (sp.id === 'trout') w *= 0.7 + dusk01 * 0.7;                        // dusk leaper
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollWeight(rng, sp) {
  // Skewed toward small fish; the monsters are earned, not given.
  const t = Math.pow(rng(), 1.6);
  return sp.kg[0] + (sp.kg[1] - sp.kg[0]) * t;
}

export function coinValue(sp, kg) {
  const span = sp.kg[1] - sp.kg[0];
  const frac = span > 0 ? (kg - sp.kg[0]) / span : 0;
  return Math.max(1, Math.round(sp.coins * (0.55 + frac * 1.15)));
}
