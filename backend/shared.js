// Shared by server.js and the browser: the town layout, the sleigh route and the shop must agree on both sides.
export const WORLD_R = 135; // the old town (r < 92) plus the outer ring road, houses and the frozen lake
export const COLORS = [0xe63946, 0x2a9d8f, 0xf4a261, 0x6a4c93, 0x1d75d8, 0x2b9348, 0xff70a6, 0xffbe0b];
export const SEASON = 'Kış Sezonu 2026';

const Q = Math.PI / 2;
const at = (a, r) => [+(Math.cos(a) * r).toFixed(3), +(Math.sin(a) * r).toFixed(3)];
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// angle = atan2(z, x). Four avenues lead from the plaza to the four landmarks.
export const AVENUES = [0, Q, 2 * Q, 3 * Q];
export const LANDMARKS = {
  wheel: { x: 70, z: 0, r: 10, name: '🎡 Dönme Dolap' },
  rink: { x: 0, z: 64, r: 11, name: '⛸️ Buz Pisti', walk: true },
  carousel: { x: -64, z: 0, r: 8.5, name: '🎠 Atlıkarınca' },
  castle: { x: 0, z: -74, r: 15, name: '🏰 Çikolata Şatosu' },
};
export const STANDS = [...[0, 1, 2, 3].map((i) => at(Q / 2 + i * Q, 12.5)), ...AVENUES.map((a) => at(a + 0.2, 50))];
export const TABLES = [0, 1, 2, 3].map((i) => at(i * Q, 9));
export const DRINK_SPOTS = [...STANDS, ...TABLES];
// the frozen lake in the outer district: walkable, slippery like the rink
export const LAKE = { x: 83, z: 83, r: 13 };
export const RING_ROAD = 98; // centre radius of the outer ring road (5 m wide)
// two steep snowy mountains past the ring road, each with a cable car from the town side up to its flat summit
export const MOUNTAINS = [1.5 * Q, -0.5 * Q].map((a, i) => ({ a, x: Math.cos(a) * 124, z: Math.sin(a) * 124, R: 34, H: 32, top: 6, seed: i * 2.1 }));
const smooth = (t) => t * t * (3 - 2 * t);
export function groundH(x, z) { // terrain height; 0 everywhere but the mountains
  let h = 0;
  for (const m of MOUNTAINS) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
    if (d > m.R * 1.13) continue;
    const R = m.R * (1 + 0.12 * Math.sin(5 * Math.atan2(dz, dx) + m.seed)); // ridges and gullies
    const f = 1 - smooth(Math.min(1, Math.max(0, (d - m.top) / (R - m.top))));
    h = Math.max(h, m.H * f + 0.7 * Math.sin(x * 0.45) * Math.sin(z * 0.45) * f * (1 - f) * 4); // moguls on the mid slope
  }
  return h;
}
export const LIFT_H = 3.2; // cable height at the stations: chairs load and unload at ground level
export const LIFTS = MOUNTAINS.map((m) => ({ x0: Math.cos(m.a) * 85, z0: Math.sin(m.a) * 85, x1: Math.cos(m.a) * 120, z1: Math.sin(m.a) * 120 }));
export function liftAt(x, z) { // the nearest cable car line: u runs 0 (bottom) → 1 (top), d is the distance from it
  let best = null;
  for (const [i, L] of LIFTS.entries()) {
    const lx = L.x1 - L.x0, lz = L.z1 - L.z0, u = Math.max(0, Math.min(1, ((x - L.x0) * lx + (z - L.z0) * lz) / (lx * lx + lz * lz)));
    const d = Math.hypot(x - L.x0 - lx * u, z - L.z0 - lz * u);
    if (!best || d < best.d) best = { i, u, d };
  }
  return best;
}
// a snowboard rider's speed on top of walking comes only from height lost (v² = 2gh), so the server can check it
export const BOARD = { g: 16 };
export const HOUSES = [
  ...Array.from({ length: 12 }, (_, i) => at(Math.PI / 12 + (i * Math.PI) / 6, 33)),
  ...Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).filter((a) => AVENUES.every((v) => angDiff(a, v) > 0.3)).map((a) => at(a, 80)),
  ...Array.from({ length: 26 }, (_, i) => Math.PI / 26 + (i * Math.PI) / 13).map((a) => at(a, 113)).filter(([x, z]) => Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 9),
].filter(([x, z]) => groundH(x, z) === 0 && MOUNTAINS.every((m) => Math.hypot(x - m.x, z - m.z) > m.R * 1.13 + 7) && liftAt(x, z).d > 9);
export const nearAvenue = (x, z, w = 7) => Math.hypot(x, z) > 20 && AVENUES.some((a) => {
  const along = x * Math.cos(a) + z * Math.sin(a);
  return along > 0 && Math.abs(-x * Math.sin(a) + z * Math.cos(a)) < w;
});

// is (x, z) inside something solid? (used for gift drops and decoration placement)
export function blocked(x, z, pad = 0) {
  const near = (px, pz, r) => Math.hypot(x - px, z - pz) < r + pad;
  return groundH(x, z) > 0.3 || near(0, 0, 5) || near(LAKE.x, LAKE.z, LAKE.r - 1) || HOUSES.some(([hx, hz]) => near(hx, hz, 6.5)) || STANDS.some(([sx, sz]) => near(sx, sz, 3.3)) ||
    Object.values(LANDMARKS).some((l) => !l.walk && near(l.x, l.z, l.r + 1));
}

// Santa's route: a straight pass across the town at angle a, shifted sideways by off; u runs 0 → 1
export const SLEIGH_H = 26;
export function sleighPos(a, off, u) {
  const s = -200 + 400 * u;
  return [Math.cos(a) * s - Math.sin(a) * off, SLEIGH_H + Math.sin(u * Math.PI * 4) * 2.5, Math.sin(a) * s + Math.cos(a) * off];
}

export const CANDY = { hit: 2, kill: 10, gift: 15 };
export const SHOP = [
  { id: 'santa', kind: 'hat', name: 'Noel Baba Şapkası', icon: '🎅', price: 40 },
  { id: 'rudolph', kind: 'hat', name: 'Rudolph Boynuzu', icon: '🦌', price: 70 },
  { id: 'elf', kind: 'hat', name: 'Elf Şapkası', icon: '🧝', price: 90 },
  { id: 'tophat', kind: 'hat', name: 'Kardan Adam Silindiri', icon: '🎩', price: 130 },
  { id: 'crown', kind: 'hat', name: 'Kış Kralı Tacı', icon: '👑', price: 300 },
  { id: 'gold', kind: 'ball', name: 'Altın Kartopu', icon: '🟡', price: 60 },
  { id: 'candy', kind: 'ball', name: 'Şeker Kamışı Topu', icon: '🍭', price: 80 },
  { id: 'ice', kind: 'ball', name: 'Buz Kristali', icon: '💎', price: 120 },
  { id: 'fire', kind: 'ball', name: 'Ateş Topu', icon: '🔥', price: 180 },
  { id: 'rainbow', kind: 'ball', name: 'Gökkuşağı Topu', icon: '🌈', price: 350 },
  // Faz 7
  { id: 'stripe', kind: 'scarf', name: 'Çizgili Atkı', icon: '🧣', price: 50 },
  { id: 'xmas', kind: 'scarf', name: 'Noel Desenli Atkı', icon: '🎄', price: 80 },
  { id: 'lit', kind: 'scarf', name: 'Işıklı Atkı', icon: '💡', price: 150 },
  { id: 'knit', kind: 'glove', name: 'Kırmızı Örgü Eldiven', icon: '🧤', price: 40 },
  { id: 'goldglove', kind: 'glove', name: 'Altın Eldiven', icon: '✨', price: 200 },
  { id: 'snowcape', kind: 'cape', name: 'Kar Pelerini', icon: '❄️', price: 120 },
  { id: 'santacape', kind: 'cape', name: 'Noel Baba Pelerini', icon: '🎅', price: 180 },
  { id: 'aurora', kind: 'cape', name: 'Kuzey Işığı Pelerini', icon: '🌌', price: 400 },
  { id: 'heart', kind: 'trail', name: 'Kalp İzi', icon: '❤️', price: 60 },
  { id: 'star', kind: 'trail', name: 'Yıldız İzi', icon: '⭐', price: 90 },
  { id: 'sweet', kind: 'trail', name: 'Şeker İzi', icon: '🍬', price: 110 },
  { id: 'rbtrail', kind: 'trail', name: 'Gökkuşağı İzi', icon: '🌈', price: 300 },
  { id: 'icegun', kind: 'gun', name: 'Buz Kristali Silah', icon: '💎', price: 100 },
  { id: 'candygun', kind: 'gun', name: 'Şeker Kamışı Silah', icon: '🍭', price: 150 },
  { id: 'goldgun', kind: 'gun', name: 'Altın Silah', icon: '🏆', price: 250 },
  { id: 'auroragun', kind: 'gun', name: 'Kuzey Işığı Silah', icon: '🌌', price: 450 },
  { id: 'angel', kind: 'emote', name: 'Kar Meleği', icon: '😇', price: 70 }, // emote ids match EMOTES keys
  { id: 'dance', kind: 'emote', name: 'Dans', icon: '💃', price: 90 },
  { id: 'salute', kind: 'emote', name: 'Selam', icon: '🫡', price: 50 },
];
export const WEAR = ['hat', 'ball', 'scarf', 'glove', 'cape', 'trail', 'gun']; // equippable kinds (emotes are just owned)
export const emoteOk = (k, owned) => !SHOP.some((i) => i.kind === 'emote' && i.id === k) || owned.includes(k); // wave, laugh, hoho are free

// ---- Faz 2: snow builds and power-ups (server enforces, client draws) ----
export const BUILD = {
  wall: { cost: 3, hp: 6, max: 3, hold: 1, life: 90000 }, // 2.5m wide, 1.3m high, 0.6m deep
  man: { cost: 4, hp: 3, max: 1, hold: 2, life: 90000 },  // decoy snowman
};
export const WALL = { w: 2.5, h: 1.3, d: 0.6 };
export const BUILD_DIST = 2.2; // built this far in front of the player
// is point (x, y, z) inside build b, grown by pad? walls are rotated boxes, snowmen are cylinders
export function inBuild(b, x, y, z, pad = 0) {
  const dx = x - b.x, dz = z - b.z;
  if (b.kind === 'man') return y < 2.6 && Math.hypot(dx, dz) < 0.75 + pad;
  const c = Math.cos(b.ry), s = Math.sin(b.ry);
  return y < WALL.h && Math.abs(dx * c - dz * s) < WALL.w / 2 + pad && Math.abs(dx * s + dz * c) < WALL.d / 2 + pad;
}
export const POWERS = {
  big: { name: 'Dev Kartopu', icon: '🔴', shots: 3, color: 0xff4040 },
  tri: { name: 'Üçlü Atış', icon: '🔱', dur: 10, color: 0xffc83a },
  shield: { name: 'Isı Kalkanı', icon: '🔥', dur: 8, color: 0xff8a1a },
  speed: { name: 'Hız Botu', icon: '👟', dur: 10, color: 0x4af0a0 },
  pull: { name: 'Süper Çekim', icon: '🧲', shots: 3, color: 0x6ad8ff },
};
export const TRI_SPREAD = 0.12; // radians between the three balls of a triple throw

// ---- Faz 4: chat & emotes ----
export const CHAT_MAX = 80, CHAT_CD = 3000, EMOTE_CD = 1500;
export const QUICK = ['Arkanda!', 'Yardım!', 'Saldır!']; // Z, X, C
export const EMOTES = { // k -> icon, name, seconds
  wave: { icon: '👋', name: 'El salla', dur: 2.5 },
  dance: { icon: '💃', name: 'Dans', dur: 4 },
  laugh: { icon: '😂', name: 'Gül', dur: 2.5 },
  hoho: { icon: '🎅', name: 'Ho ho ho', dur: 2.5 },
  angel: { icon: '😇', name: 'Kar meleği', dur: 4 },
  salute: { icon: '🫡', name: 'Selam', dur: 2.5 },
};
// shortcut: a small fixed list, whole words or word starts; misses creative spellings
const BAD = ['amk', 'aq', 'oç', 'piç', 'sik', 'göt', 'mk'], BAD_ROOT = ['orospu', 'siktir', 'sikiş', 'yarrak', 'amına', 'ananı', 'pezevenk', 'kahpe', 'gavat', 'şerefsiz'];
export function censor(text) {
  return text.replace(/[\p{L}\p{N}]+/gu, (w) => {
    const l = w.toLocaleLowerCase('tr');
    return BAD.includes(l) || BAD_ROOT.some((r) => l.startsWith(r)) ? '*'.repeat(w.length) : w;
  });
}

// ---- Faz 5: day–night ----
// one day = len ms of server time; phase 0..1: dawn 0–.1, day .1–.45, dusk .45–.55, night .55–1
export const DAY_PARTS = { dawn: 0, day: 0.1, dusk: 0.45, night: 0.55 };
export const STORM_MS = 60000;
export const dayPhase = (now, len, shift = 0) => (((now + shift) % len) + len) % len / len;
export const isNight = (ph) => ph >= DAY_PARTS.night;
export const clockText = (ph) => { const h = (5 + ph * 24) % 24; return `${String(h | 0).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; };

// ---- Faz 6: match modes (lobby → play → result). Team modes split the room red vs blue ----
export const MODES = { ffa: '🎯 Herkes Tek', team: '⚔️ Takım 5v5', last: '☃️ Son Kalan', sack: '🎁 Çuval Kapma', fort: '🏰 Kale Savunması', snow: '⛄ Kardan Adam' };
export const TEAM_MODES = ['team', 'sack', 'fort', 'snow'], MATCH_MODES = ['last', 'sack', 'fort', 'snow'];
// Son Kalan: the storm ring starts at the town edge and shrinks 18 m (over 5 s) every 30 s, down to 10 m
export const RING = { r0: WORLD_R - 4, min: 10, step: 30000, dr: 18, shrink: 5000 };
export function ringR(el) { // el: ms since the match started
  const k = Math.floor(el / RING.step);
  return k < 1 ? RING.r0 : Math.max(RING.min, RING.r0 - RING.dr * (k - 1 + Math.min(1, (el - k * RING.step) / RING.shrink)));
}
// Çuval Kapma: red's base is the castle gate, blue's the carousel; each team's sack rests at its base
export const BASES = [[0, -54], [-50, 0]], BASE_R = 5, SACK_SLOW = 0.75;
// Kale Savunması: the Noel Yıldızı stands at the castle gate; attackers wait FORT_PREP_R away during prep
export const STAR = { x: 0, z: -54, r: 1.2, h: 3.2 }, FORT_PREP_R = 45, FORT_WALLS = 8;
// Kardan Adam: each team stacks a giant snowman at its base (opposite sides of the plaza ring road) with R; enemy snowballs knock snow off.
// A finished snowman (hp = max) wins at once; at the buzzer the taller one wins.
export const SNOW_BASES = [at(0.625, 24), at(0.625 + Math.PI, 24)]; // between two plaza lamp posts
export const GIANT = { max: 100, start: 10, pack: 5, dmg: 4, r: 1.9, h: 6, reach: 4.5 };
// how much of each ball stands at hp: [base, body, head], each 0..1
export const giantParts = (hp) => [0, 1, 2].map((i) => Math.max(0, Math.min(1, (hp / GIANT.max) * 3 - i)));
