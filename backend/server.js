import http from 'node:http';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer } from 'ws';
import { WORLD_R, COLORS, DRINK_SPOTS, SHOP, CANDY, BUILD, BUILD_DIST, POWERS, CHAT_MAX, CHAT_CD, EMOTE_CD, QUICK, EMOTES, censor, DAY_PARTS, STORM_MS, dayPhase, isNight, blocked, sleighPos,
  WEAR, emoteOk, MODES, TEAM_MODES, MATCH_MODES, ringR, BASES, BASE_R, SACK_SLOW, STAR, FORT_PREP_R, FORT_WALLS, GIANT, SNOW_BASES, groundH, liftAt, BOARD } from './shared.js';

const PORT = process.env.PORT || 3000;
const PROD = process.env.NODE_ENV === 'production';
const DB_PATH = process.env.DB_PATH || fileURLToPath(new URL('./data/kasaba.db', import.meta.url));
const SLEIGH_FIRST_MS = +process.env.SLEIGH_FIRST_MS || 15000; // first flight after a room opens
const MAX_ROOM = 10; // team mode = 5 vs 5
const TEAM_COLORS = [0xe63946, 0x1d75d8];
const HIT_DAMAGE = 20, FREEZE_MS = 5000, DRINK_HEAL = 30, DRINK_CD = 1500;
// shared town clock (DAY_MS / DAY_SHIFT_MS let tests pin the time of day)
const DAY_MS = +process.env.DAY_MS || 1200000, DAY_SHIFT = +process.env.DAY_SHIFT_MS || 0, NIGHT_COLD = 1.25, NIGHT_DRINK = 1.3;
const night = (now) => isNight(dayPhase(now, DAY_MS, DAY_SHIFT));
let storm = { day: -1, at: 0, until: 0, w: [0, 0] };
function planStorm(now) { // once per night, at a random moment, for 60 s
  const day = Math.floor((now + DAY_SHIFT) / DAY_MS), nightStart = day * DAY_MS - DAY_SHIFT + DAY_PARTS.night * DAY_MS;
  const at = Math.round(nightStart + Math.random() * ((1 - DAY_PARTS.night) * DAY_MS - STORM_MS)), a = Math.random() * Math.PI * 2;
  storm = { day, at, until: at + STORM_MS, w: [+Math.cos(a).toFixed(3), +Math.sin(a).toFixed(3)] };
}
planStorm(Date.now());
const skyMsg = (now) => ({ t: 'sky', now, len: DAY_MS, shift: DAY_SHIFT, storm: { at: storm.at, until: storm.until, w: storm.w } });
const START_AMMO = 3, MAX_AMMO = 6, GATHER_MS = 550, THROW_CD = 350;
const GUN_CD = 700, GUN_MIN = 40, GUN_MAX = 65; // snow gun: no ammo, cooldown only; speed 40 (no charge) → 65 (full)
const MAX_SPEED = 11; // client runs at most 10 m/s
const SLEIGH_DUR = 24, GIFT_FALL = 2.5, GIFT_LIFE_MS = 60000;
const POWER_EVERY = +process.env.POWER_EVERY_MS || 45000, POWER_MAX = 3, GIFT_POWER = 0.3;
const env = process.env;
// match modes; the env overrides let tests run a whole match in seconds
const MATCH_MIN = +env.MATCH_MIN || 4, LOBBY_MS = +env.LOBBY_MS || 10000, RESULT_MS = +env.RESULT_MS || 15000;
const LAST_MS = +env.LAST_MS || 360000, RING_COLD = 10; // outside the ring: -10 warmth every second
const SACK_MS = +env.SACK_MS || 600000, SACK_WIN = 3, SACK_BACK_MS = 15000;
const SNOW_MS = +env.SNOW_MS || 300000, PACK_CD = 400;
const PREP_MS = +env.PREP_MS || 60000, ATTACK_MS = +env.ATTACK_MS || 240000, STAR_HP = +env.STAR_HP || 100, STAR_DMG = 5;
const scrypt = promisify(scryptCb);

// ================= database =================
if (DB_PATH !== ':memory:') await mkdir(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS profiles (key TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL,
  kills INTEGER DEFAULT 0, hits INTEGER DEFAULT 0, deaths INTEGER DEFAULT 0, candy INTEGER DEFAULT 0,
  owned TEXT DEFAULT '[]', hat TEXT DEFAULT '', ball TEXT DEFAULT '', created INTEGER);
CREATE TABLE IF NOT EXISTS wishes (key TEXT PRIMARY KEY, name TEXT NOT NULL, text TEXT NOT NULL, at INTEGER);`);
for (const col of [`badges TEXT DEFAULT '[]'`, `wear TEXT DEFAULT '{}'`]) try { db.exec(`ALTER TABLE profiles ADD COLUMN ${col}`); } catch {} // Faz 6/7; already there on later starts
const q = {
  get: db.prepare('SELECT * FROM profiles WHERE key = ?'),
  add: db.prepare('INSERT INTO profiles (key, name, salt, hash, created) VALUES (?, ?, ?, ?, ?)'),
  save: db.prepare('UPDATE profiles SET kills = ?, hits = ?, deaths = ?, candy = ?, owned = ?, hat = ?, ball = ?, badges = ?, wear = ? WHERE key = ?'),
  top: db.prepare('SELECT name, kills, hits, deaths FROM profiles ORDER BY kills DESC, hits DESC, created ASC LIMIT 20'),
  wish: db.prepare('INSERT INTO wishes (key, name, text, at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET text = excluded.text, at = excluded.at'),
  wishes: db.prepare('SELECT name, text FROM wishes ORDER BY at DESC LIMIT 60'),
};
const save = (p) => { const s = p.prof; q.save.run(s.kills, s.hits, s.deaths, s.candy, JSON.stringify(s.owned), s.hat, s.ball, JSON.stringify(s.badges), JSON.stringify({ scarf: s.scarf, glove: s.glove, cape: s.cape, trail: s.trail, gun: s.gun }), p.key); };
const profView = (p) => { const { kills, hits, deaths, candy, owned, badges } = p.prof; return { kills, hits, deaths, candy, owned, badges, ...Object.fromEntries(WEAR.map((k) => [k, p.prof[k]])) }; };
const wearOf = (p) => WEAR.slice(2).map((k) => p.prof[k]); // what others see: scarf, glove, cape, trail, gun
const clean = (s, max) => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);

// ================= http =================
// Backend sadece API ve WebSocket sunuyor
// Frontend Vercel'de deploy edilecek

// CORS: Sadece belirtilen frontend URL'lerinden isteklere izin ver
const ALLOWED_ORIGINS = [
  'https://chocolate-town.vercel.app',
  'https://christmas-game-snowball.vercel.app',
  'https://christmas-game-git-main-iambuvaks-projects.vercel.app',
  //'http://localhost:8000', // Local test için
  //'http://localhost:3000'  // Local test için
];

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  const origin = req.headers.origin;
  
  // CORS kontrolü: Sadece izin verilen origin'lere erişim ver
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  
  const head = { 
    'x-content-type-options': 'nosniff', 
    'referrer-policy': 'no-referrer',
    'access-control-allow-origin': allowedOrigin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'Content-Type, Authorization',
    'access-control-allow-credentials': 'true',
    'x-frame-options': 'DENY',
    'x-xss-protection': '1; mode=block',
    'strict-transport-security': 'max-age=31536000; includeSubDomains'
  };
  
  // OPTIONS preflight request (CORS)
  if (req.method === 'OPTIONS') {
    res.writeHead(204, head).end();
    return;
  }
  
  // Health check endpoint
  if (url === '/health') { 
    res.writeHead(200, { 'content-type': 'text/plain', ...head }).end('ok'); 
    return; 
  }
  
  // Leaderboard API
  if (url === '/api/leaderboard') {
    res.writeHead(200, { ...head, 'content-type': 'application/json', 'cache-control': 'no-store' })
      .end(JSON.stringify(q.top.all()));
    return;
  }
  
  // Root endpoint - info
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'content-type': 'application/json', ...head })
      .end(JSON.stringify({
        name: 'Çikolata Kasabası Backend',
        version: '1.0.0',
        status: 'running',
        websocket: 'wss://' + req.headers.host,
        allowedOrigins: ALLOWED_ORIGINS,
        endpoints: {
          health: '/health',
          leaderboard: '/api/leaderboard',
          websocket: 'ws://' + req.headers.host
        }
      }));
    return;
  }
  
  // 404 for everything else
  res.writeHead(404, { 'content-type': 'application/json', ...head })
    .end(JSON.stringify({ error: 'Not Found', message: 'Backend API only. Frontend is on Vercel.' }));
});

// ================= rooms =================
const wss = new WebSocketServer({ 
  server, 
  maxPayload: 1024,
  verifyClient: (info) => {
    // WebSocket CORS kontrolü: Sadece izin verilen origin'lerden bağlantı kabul et
    const origin = info.origin || info.req.headers.origin;
    if (ALLOWED_ORIGINS.includes(origin)) {
      return true;
    }
    console.log('❌ WebSocket bağlantısı reddedildi:', origin);
    return false;
  }
});
const rooms = new Map(); // code -> room
const online = new Map(); // profile key -> player (one session per profile)
const fails = new Map(); // profile key -> {n, until}: wrong-PIN lockout
let nextId = 1, nextGift = 1, nextBuild = 1, nextPower = 1;
const num = (v) => (Number.isFinite(v) ? v : 0);
const send = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const roomcast = (room, m, except) => { for (const p of room.players.values()) if (p !== except) send(p.ws, m); };
const isFrozen = (p) => Date.now() < p.frozenUntil;

const newRoom = (code, mode, isPublic) => ({ code, mode, isPublic, players: new Map(), teamScore: [0, 0], gifts: new Map(), sleigh: null, sleighAt: Date.now() + SLEIGH_FIRST_MS,
  builds: new Map(), powers: new Map(), powerAt: Date.now() + POWER_EVERY / 2, match: MATCH_MODES.includes(mode) ? { phase: 'lobby', until: 0, att: 0 } : null });
const buildView = (b) => ({ id: b.id, kind: b.kind, owner: b.owner, name: b.name, color: b.color, x: b.x, z: b.z, ry: b.ry, hp: b.hp, left: b.until - Date.now() });
const powerList = (room) => [...room.powers.values()];
// the player's active power-up, or '' (timed ones run out, counted ones get used up)
const pwOf = (p, now = Date.now()) => (p.pw && now < p.pw.until && p.pw.shots !== 0 ? p.pw.kind : '');
function grantPower(p, kind, now) {
  const P = POWERS[kind];
  p.pw = { kind, until: P.dur ? now + P.dur * 1000 : Infinity, shots: P.shots ?? -1 };
  send(p.ws, { t: 'power', kind, ms: P.dur ? P.dur * 1000 : 0, shots: P.shots ?? 0 });
}
function usePowerShot(p) { // counted power-ups lose a shot per throw
  if (p.pw.shots > 0 && --p.pw.shots === 0) send(p.ws, { t: 'power', kind: '' });
  else send(p.ws, { t: 'power', kind: p.pw.kind, ms: 0, shots: p.pw.shots });
}
// a spot on open snow: inside the town, clear of buildings and other builds
function freeSpot(room, x, z, pad) {
  return Math.hypot(x, z) < WORLD_R - 3 && !blocked(x, z, pad) && ![...room.builds.values()].some((b) => Math.hypot(b.x - x, b.z - z) < 1.8);
}
function spawnPower(room) {
  for (let tries = 0; tries < 40; tries++) {
    const M = room.match, maxR = room.mode === 'last' && M.phase === 'play' ? Math.min(WORLD_R - 14, ringR(Date.now() - M.start) - 2) : WORLD_R - 14; // Son Kalan: inside the ring
    const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * Math.max(0, maxR - 8), x = +(Math.cos(a) * r).toFixed(2), z = +(Math.sin(a) * r).toFixed(2);
    if (!freeSpot(room, x, z, 1.5)) continue;
    const kinds = Object.keys(POWERS), pw = { id: nextPower++, kind: kinds[Math.random() * kinds.length | 0], x, z };
    room.powers.set(pw.id, pw);
    roomcast(room, { t: 'powerup', pw });
    return;
  }
}
// every hit report must be backed by one of the thrower's recent throws: the one it names, else the oldest
function takeThrow(p, n, now) {
  let i = p.throws.findIndex((t) => now - t.at < 3000 && n != null && t.n === n);
  if (i < 0) i = p.throws.findIndex((t) => now - t.at < 3000);
  return i < 0 ? null : p.throws.splice(i, 1)[0];
}
function findRoom(mode, code) {
  if (code) {
    if (!rooms.has(code)) rooms.set(code, newRoom(code, mode, false));
    return rooms.get(code);
  }
  for (const r of rooms.values()) if (r.isPublic && r.mode === mode && r.players.size < MAX_ROOM) return r;
  let c; do c = Math.random().toString(36).slice(2, 7).toUpperCase(); while (rooms.has(c));
  const r = newRoom(c, mode, true);
  rooms.set(c, r);
  return r;
}

function spawnPoint(p) {
  const room = p.room, M = room.match;
  let x = 0, z = 0;
  for (let tries = 0; tries < 50; tries++) {
    const a = Math.random() * Math.PI * 2, u = Math.random(), disc = ([cx, cz], r) => [cx + Math.cos(a) * u * r, cz + Math.sin(a) * u * r];
    if (room.mode === 'sack') [x, z] = disc(BASES[p.team], 6);
    else if (room.mode === 'snow') [x, z] = [SNOW_BASES[p.team][0] + Math.cos(a) * (GIANT.r + 1.5 + u * 2.5), SNOW_BASES[p.team][1] + Math.sin(a) * (GIANT.r + 1.5 + u * 2.5)]; // around its snowman, inside packing reach
    else if (room.mode === 'fort' && p.team !== M.att) [x, z] = disc([STAR.x, STAR.z + 8], 5); // defenders by the star
    else if (room.mode === 'last' && M.phase === 'play') [x, z] = [Math.cos(a) * (WORLD_R - 18 + u * 12), Math.sin(a) * (WORLD_R - 18 + u * 12)]; // the town edge
    else { // the road ring (r 22.5–25.5) has no obstacles; teams spawn on opposite sides, fort attackers far from the star
      const b = room.mode === 'fort' ? Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.6
        : p.team >= 0 ? (p.team ? 0 : Math.PI) + (Math.random() - 0.5) * Math.PI * 0.8 : a;
      [x, z] = [Math.cos(b) * (22.5 + u * 3), Math.sin(b) * (22.5 + u * 3)];
    }
    if (!blocked(x, z, 0.8) && Math.hypot(x, z) < WORLD_R - 2) break;
  }
  p.x = x; p.z = z;
  p.budget = 0; p.e = 0; p.lastMove = Date.now(); p.ignoreMoveUntil = Date.now() + 400; // drop stale in-flight positions
}

// checks name + PIN; creates the profile on first use. Returns the DB row or an error string.
async function login(name, pin) {
  if (name.length < 2) return 'İsim en az 2 harf olmalı';
  if (!/^\d{4}$/.test(pin)) return 'PIN 4 rakam olmalı';
  const key = name.toLocaleLowerCase('tr');
  const f = fails.get(key) ?? { n: 0, until: 0 };
  if (f.until > Date.now()) return `Çok fazla hatalı PIN. ${Math.ceil((f.until - Date.now()) / 1000)} sn bekle`;
  const row = q.get.get(key);
  if (row) {
    // count the attempt before the async hash, so parallel guesses can't slip past the lockout
    if (++f.n >= 5) { f.n = 0; f.until = Date.now() + 60000; }
    fails.set(key, f);
    if (timingSafeEqual(await scrypt(pin, row.salt, 32), Buffer.from(row.hash, 'hex'))) { fails.delete(key); return row; }
    return 'PIN yanlış (bu isim başkasına ait olabilir)';
  }
  const salt = randomBytes(16).toString('hex'), hash = (await scrypt(pin, salt, 32)).toString('hex');
  try { q.add.run(key, name, salt, hash, Date.now()); } catch { return 'Tekrar dene'; } // same name registered a moment ago
  return q.get.get(key);
}

async function join(ws, m) {
  const fail = (msg) => { send(ws, { t: 'error', msg }); return null; };
  const row = await login(clean(m.name, 16), String(m.pin ?? ''));
  if (typeof row === 'string') return fail(row);
  if (ws.readyState !== 1) return null; // left while the PIN was being checked
  const old = online.get(row.key); // one session per profile: the newest login wins (also frees a reconnect's stale slot)
  if (old) { send(old.ws, { t: 'error', msg: 'Bu profille başka bir yerden girildi', kicked: true }); leave(old); old.ws.close(4000); }
  const mode = Object.hasOwn(MODES, m.mode) ? m.mode : 'ffa';
  const code = typeof m.room === 'string' ? m.room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) : '';
  const room = findRoom(mode, code); // after the kick: an emptied room is deleted
  if (room.players.size >= MAX_ROOM) return fail(`Oda dolu (${MAX_ROOM}/${MAX_ROOM})`);
  const p = { ws, id: nextId++, room, key: row.key, name: row.name, x: 0, z: 0, y: 0, b: 0, e: 0, ry: 0, g: 0, wp: 0, c: -1, gunAt: 0, chargeAt: 0, buildAt: 0, pw: null, score: 0, warmth: 100, ammo: START_AMMO,
    frozenUntil: 0, throws: [], chatAt: 0, emoteAt: 0, streak: 0, kills: [], avenge: 0, throwAt: 0, gatherAt: 0, packAt: 0, drinkAt: 0, wishAt: 0, team: -1,
    mp: 0, out: false, prof: { kills: row.kills, hits: row.hits, deaths: row.deaths, candy: row.candy, owned: JSON.parse(row.owned), hat: row.hat, ball: row.ball, badges: JSON.parse(row.badges || '[]'),
      scarf: '', glove: '', cape: '', trail: '', gun: '', ...JSON.parse(row.wear || '{}') } };
  if (TEAM_MODES.includes(room.mode)) {
    const n1 = [...room.players.values()].filter((o) => o.team === 1).length;
    p.team = n1 < room.players.size - n1 ? 1 : 0; // join the smaller team
    p.color = TEAM_COLORS[p.team];
  } else p.color = COLORS[Number.isInteger(m.color) && m.color >= 0 && m.color < COLORS.length ? m.color : 0];
  room.players.set(p.id, p);
  online.set(p.key, p);
  spawnPoint(p);
  const now = Date.now();
  if (room.mode === 'last' && room.match.phase === 'play') { p.out = true; p.frozenUntil = Infinity; } // late: watch until the next match
  send(ws, { t: 'joined', id: p.id, name: p.name, room: room.code, mode: room.mode, team: p.team, color: p.color, x: p.x, z: p.z, ammo: p.ammo,
    prof: profView(p), wishes: q.wishes.all().reverse(), gifts: giftList(room, now),
    builds: [...room.builds.values()].map(buildView), powers: powerList(room) });
  if (room.sleigh && now < room.sleigh.end) send(ws, sleighMsg(room, now, false));
  send(ws, skyMsg(now));
  if (room.match) send(ws, matchMsg(room, now));
  return p;
}

function leave(p) {
  if (p.gone) return;
  p.gone = true;
  clearTimeout(p.thaw);
  p.room.players.delete(p.id);
  if (online.get(p.key) === p) online.delete(p.key);
  if (!p.room.players.size) { rooms.delete(p.room.code); return; }
  if (p.room.match) { dropSack(p, Date.now()); checkLast(p.room, Date.now()); }
}

// ================= matches (Son Kalan, Çuval Kapma, Kale Savunması) =================
const live = (room) => room.match && (room.match.phase === 'play' || room.match.phase === 'prep');
const carrying = (p) => !!p.room.match?.sacks?.some((s) => s.by === p.id);
function matchMsg(room, now, ev) {
  const M = room.match;
  return { t: 'match', phase: M.phase, left: M.until ? M.until - now : 0, need: MATCH_MIN, el: M.start ? now - M.start : 0, score: M.score, round: M.round, att: M.att,
    star: M.star, starMax: STAR_HP, men: M.men, sacks: M.sacks?.map((s) => ({ team: s.team, x: +s.x.toFixed(2), z: +s.z.toFixed(2), by: s.by, home: s.home })), res: M.res, ev };
}
const matchcast = (room, ev) => roomcast(room, matchMsg(room, Date.now(), ev));
function clearBuildsOf(room) { for (const id of room.builds.keys()) roomcast(room, { t: 'unbuild', id }); room.builds.clear(); }
function respawn(p) {
  clearTimeout(p.thaw); spawnPoint(p);
  Object.assign(p, { warmth: 100, ammo: START_AMMO, frozenUntil: 0 });
  send(p.ws, { t: 'respawn', x: p.x, z: p.z, w: 100, ammo: p.ammo });
}
function startMatch(room, now) {
  const M = room.match;
  Object.assign(M, { phase: room.mode === 'fort' ? 'prep' : 'play', start: now, score: [0, 0], res: null,
    until: now + (room.mode === 'last' ? LAST_MS : room.mode === 'sack' ? SACK_MS : room.mode === 'snow' ? SNOW_MS : PREP_MS) });
  if (room.mode === 'snow') M.men = [GIANT.start, GIANT.start];
  if (room.mode === 'last') M.ringAt = now;
  if (room.mode === 'sack') M.sacks = [0, 1].map((team) => ({ team, x: BASES[team][0], z: BASES[team][1], by: 0, home: true, dropAt: 0 }));
  if (room.mode === 'fort') Object.assign(M, { round: 1, att: Math.random() < 0.5 ? 0 : 1, star: STAR_HP, walls: 0, rounds: [] });
  clearBuildsOf(room);
  for (const p of room.players.values()) { p.mp = 0; p.out = false; p.streak = 0; respawn(p); }
  matchcast(room, { k: 'start' });
}
// win: { id } for one player, { team } for a team, team -1 = draw
function endMatch(room, now, win) {
  const M = room.match, ps = [...room.players.values()], prize = room.mode === 'last' ? 40 : 30;
  const mvp = ps.reduce((a, b) => (b.mp > a.mp ? b : a), ps[0]);
  const winner = win.id ? room.players.get(win.id) : null;
  for (const p of ps) {
    if (winner ? p !== winner : p.team !== win.team) continue;
    p.prof.candy += prize;
    if (room.mode === 'last' && !p.prof.badges.includes('last')) p.prof.badges.push('last'); // "Son Kardan Adam"
    save(p); send(p.ws, { t: 'profile', prof: profView(p) });
  }
  Object.assign(M, { phase: 'result', until: now + RESULT_MS, res: { id: winner?.id ?? 0, name: winner?.name ?? '', team: winner ? -1 : win.team, mvp: mvp?.mp ? mvp.name : '', prize } });
  if (M.sacks) for (const s of M.sacks) s.by = 0;
  matchcast(room, { k: 'end' });
}
function checkLast(room, now) {
  if (room.mode !== 'last' || room.match.phase !== 'play') return;
  const alive = [...room.players.values()].filter((p) => !p.out);
  if (alive.length <= 1) endMatch(room, now, alive.length ? { id: alive[0].id } : { team: -1 });
}
function freeze(v, now) { // v's warmth hit 0
  dropSack(v, now);
  if (v.room.mode === 'last' && live(v.room)) { v.out = true; v.frozenUntil = Infinity; checkLast(v.room, now); return; } // one life
  v.frozenUntil = now + FREEZE_MS;
  v.thaw = setTimeout(() => respawn(v), FREEZE_MS);
}
function dropSack(p, now) {
  const s = p.room.match?.sacks?.find((s) => s.by === p.id);
  if (!s || p.room.match.phase !== 'play') return;
  Object.assign(s, { by: 0, home: false, dropAt: now, x: p.x, z: p.z });
  matchcast(p.room, { k: 'drop', team: s.team, name: p.name });
}
const sackHome = (s) => Object.assign(s, { by: 0, home: true, x: BASES[s.team][0], z: BASES[s.team][1] });
function fortRound(room, now, melted) {
  const M = room.match, won = melted ? M.att : 1 - M.att;
  M.rounds.push({ att: M.att, t: melted ? now - M.playAt : 0, dmg: STAR_HP - M.star });
  M.score[won]++;
  if (M.rounds.length === 2) {
    let team = M.score[0] > M.score[1] ? 0 : M.score[1] > M.score[0] ? 1 : -1;
    if (team < 0) { // 1–1: the fastest melt wins, else the most damage
      const [a, b] = M.rounds, ka = a.t ? -a.t : a.dmg - 1e6, kb = b.t ? -b.t : b.dmg - 1e6;
      team = ka > kb ? a.att : kb > ka ? b.att : -1;
    }
    return endMatch(room, now, { team });
  }
  Object.assign(M, { phase: 'prep', until: now + PREP_MS, round: 2, att: 1 - M.att, star: STAR_HP, walls: 0 }); // swap sides
  clearBuildsOf(room);
  for (const p of room.players.values()) respawn(p);
  matchcast(room, { k: melted ? 'melt' : 'hold', team: won });
}
function tickMatch(room, now) {
  const M = room.match, n = room.players.size;
  if (M.phase === 'lobby') {
    if (n < MATCH_MIN) { if (M.until) { M.until = 0; matchcast(room); } }
    else if (!M.until) { M.until = now + LOBBY_MS; matchcast(room); }
    else if (now >= M.until) startMatch(room, now);
    return;
  }
  if (M.phase === 'result') {
    if (now < M.until) return;
    Object.assign(M, { phase: 'lobby', until: 0 });
    if (n >= MATCH_MIN) startMatch(room, now); else matchcast(room);
    return;
  }
  if (room.mode === 'last') {
    if (now - M.ringAt >= 1000) {
      M.ringAt += 1000;
      const r = ringR(now - M.start);
      for (const p of room.players.values()) {
        if (p.out || isFrozen(p) || Math.hypot(p.x, p.z) <= r) continue;
        p.warmth = Math.max(0, p.warmth - RING_COLD);
        send(p.ws, { t: 'warmth', w: p.warmth, ring: 1 });
        if (p.warmth) continue;
        p.prof.deaths++; save(p);
        roomcast(room, { t: 'kill', victim: p.name, by: '🌨️ Kar Fırtınası' });
        send(p.ws, { t: 'hurt', w: 0, by: 'Kar Fırtınası', id: 0, from: [p.x, p.z], dist: 0, k: 'ring' });
        freeze(p, now);
        if (M.phase !== 'play') return;
      }
    }
    if (now >= M.until) { // time's up: the warmest one standing wins
      const alive = [...room.players.values()].filter((p) => !p.out).sort((a, b) => b.warmth - a.warmth);
      endMatch(room, now, alive.length ? { id: alive[0].id } : { team: -1 });
    }
  } else if (room.mode === 'sack') {
    for (const s of M.sacks) {
      if (s.by) {
        const c = room.players.get(s.by);
        s.x = c.x; s.z = c.z;
        if (Math.hypot(c.x - BASES[c.team][0], c.z - BASES[c.team][1]) < BASE_R) { // brought home: 1 point
          sackHome(s); M.score[c.team]++; c.mp += 3;
          matchcast(room, { k: 'cap', team: c.team, name: c.name });
          if (M.score[c.team] >= SACK_WIN) return endMatch(room, now, { team: c.team });
        }
        continue;
      }
      if (!s.home && now - s.dropAt > SACK_BACK_MS) { sackHome(s); matchcast(room, { k: 'back', team: s.team }); continue; }
      const p = [...room.players.values()].find((p) => !isFrozen(p) && Math.hypot(p.x - s.x, p.z - s.z) < 2.2 && (p.team !== s.team || !s.home));
      if (!p) continue;
      if (p.team !== s.team) { s.by = p.id; s.home = false; matchcast(room, { k: 'stolen', team: s.team, name: p.name }); }
      else { sackHome(s); p.mp++; matchcast(room, { k: 'back', team: s.team, name: p.name }); } // a teammate touched it: back home
    }
    if (now >= M.until) endMatch(room, now, { team: M.score[0] > M.score[1] ? 0 : M.score[1] > M.score[0] ? 1 : -1 });
  } else if (room.mode === 'snow' && now >= M.until) { // the buzzer: the taller snowman wins
    endMatch(room, now, { team: M.men[0] > M.men[1] ? 0 : M.men[1] > M.men[0] ? 1 : -1 });
  } else if (room.mode === 'fort' && now >= M.until) {
    if (M.phase === 'prep') { Object.assign(M, { phase: 'play', until: now + ATTACK_MS, playAt: now }); matchcast(room, { k: 'attack' }); }
    else fortRound(room, now, false); // the star held: defenders take the round
  }
}

// ================= santa =================
const giftList = (room, now, only) => [...room.gifts.values()].filter((g) => !only || only.includes(g))
  .map((g) => ({ id: g.id, x: g.x, z: g.z, in: +((g.landAt - now) / 1000).toFixed(2) }));
const sleighMsg = (room, now, withGifts = true) => {
  const s = room.sleigh;
  return { t: 'sleigh', a: s.a, off: s.off, dur: SLEIGH_DUR, el: +((now - s.start) / 1000).toFixed(2), gifts: withGifts ? giftList(room, now, s.gifts) : [] };
};
function startSleigh(room, now) {
  const a = Math.random() * Math.PI * 2, off = (Math.random() - 0.5) * 50, gifts = [];
  for (let k = 0; k < 3; k++) for (let tries = 0; tries < 40; tries++) {
    const u = 0.3 + Math.random() * 0.4, [x, , z] = sleighPos(a, off, u);
    if (Math.hypot(x, z) > WORLD_R - 6 || blocked(x, z, 1) || gifts.some((g) => Math.abs(g.u - u) < 0.05)) continue;
    const g = { id: nextGift++, u, x: +x.toFixed(2), z: +z.toFixed(2), landAt: now + (u * SLEIGH_DUR + GIFT_FALL) * 1000,
      power: Math.random() < GIFT_POWER ? Object.keys(POWERS)[Math.random() * 5 | 0] : '' };
    gifts.push(g); room.gifts.set(g.id, g);
    break;
  }
  room.sleigh = { a: +a.toFixed(4), off: +off.toFixed(2), start: now, end: now + SLEIGH_DUR * 1000, gifts };
  roomcast(room, sleighMsg(room, now));
  room.sleighAt = now + SLEIGH_DUR * 1000 + 35000 + Math.random() * 30000;
}

// ================= messages =================
// combo/streak callouts are decided here so a client cannot fake them
const STREAK_BONUS = { 5: ['storm', 5], 10: ['unstop', 15] };
function hitConfirmed(p, v, now, th = {}) {
  if (pwOf(v, now) === 'shield') { v.pw = null; send(v.ws, { t: 'power', kind: '', popped: true }); return; }
  v.warmth = Math.max(0, v.warmth - Math.round(HIT_DAMAGE * (th.dmg || 1) * (night(now) ? NIGHT_COLD : 1))); // nights are colder
  p.prof.hits++; p.prof.candy += CANDY.hit;
  const dist = th.from ? Math.hypot(v.x - th.from[0], v.z - th.from[1]) : 0, ev = [];
  if (th.full) ev.push('boom');
  if (dist > 25) ev.push('sniper');
  if (v.warmth === 0) {
    if (!p.room.firstKill) { p.room.firstKill = true; ev.unshift('first'); }
    p.kills = p.kills.filter((t) => now - t < 4000).concat(now);
    if (p.kills.length >= 3) ev.push('triple'); else if (p.kills.length === 2) ev.push('double');
    if (p.avenge === v.id) { ev.push('revenge'); p.avenge = 0; }
    const sb = STREAK_BONUS[++p.streak];
    if (sb) { ev.push(sb[0]); p.prof.candy += sb[1]; roomcast(p.room, { t: 'streak', id: p.id, name: p.name, n: p.streak }); }
    v.streak = 0; v.kills = []; v.avenge = p.id;
    p.score++; p.mp++; p.prof.kills++; p.prof.candy += CANDY.kill; v.prof.deaths++;
    save(v);
    if (p.room.mode === 'team') p.room.teamScore[p.team]++;
    roomcast(p.room, { t: 'kill', victim: v.name, by: p.name });
    freeze(v, now);
  }
  save(p);
  send(p.ws, { t: 'profile', prof: profView(p) });
  if (ev.length) send(p.ws, { t: 'combo', ev });
  send(v.ws, { t: 'hurt', w: v.warmth, by: p.name, id: p.id, from: [p.x, p.z], dist: Math.round(dist), k: th.gun ? 'gun' : undefined });
}

function handle(p, m, now) {
  const room = p.room;
  if (m.t === 's') {
    p.ry = num(m.ry); p.g = m.g ? 1 : 0; p.wp = m.wp ? 1 : 0;
    const c = m.c >= 0 ? Math.min(1, num(m.c)) : -1;
    if (p.c < 0 && c >= 0) p.chargeAt = now; // the gun started pulling snow
    p.c = c;
    p.y = Math.min(liftAt(p.x, p.z).d < 2 ? 7 : p.b && p.e > 100 ? 6 : 1.6, Math.max(0, num(m.y))); // over the ground: a cable car seat, board airtime at speed, else a jump
    p.b = m.b ? 1 : 0;
    if (isFrozen(p) || now < p.ignoreMoveUntil) return;
    // movement budget: allows network jitter, rejects speed hacks and teleports. A snowboard adds only the speed its drop allows
    const dts = (now - p.lastMove) / 1000, sp = MAX_SPEED * (pwOf(p, now) === 'speed' ? 1.4 : 1) * (carrying(p) ? SACK_SLOW : 1) + (p.b ? Math.sqrt(p.e) : 0);
    p.budget = Math.min(4 + sp * 0.2, p.budget + sp * dts); p.lastMove = now;
    let x = num(m.x), z = num(m.z), fixed = false;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > p.budget) { x = p.x + ((x - p.x) / d) * p.budget; z = p.z + ((z - p.z) / d) * p.budget; fixed = true; }
    p.budget -= Math.min(d, p.budget);
    const r = Math.hypot(x, z);
    if (r > WORLD_R) { x *= WORLD_R / r; z *= WORLD_R / r; fixed = true; }
    const M = room.match, ds = Math.hypot(x - STAR.x, z - STAR.z);
    if (room.mode === 'fort' && M.phase === 'prep' && p.team === M.att && ds < FORT_PREP_R) { // attackers wait in town during prep
      x = STAR.x + ((x - STAR.x) / ds) * FORT_PREP_R; z = STAR.z + ((z - STAR.z) / ds) * FORT_PREP_R; fixed = true;
    }
    p.e = p.b ? Math.max(0, p.e * Math.exp(-0.2 * dts) + 2 * BOARD.g * (groundH(p.x, p.z) - groundH(x, z))) : 0; // v² gained downhill, lost uphill and to friction
    p.x = x; p.z = z;
    if (fixed) send(p.ws, { t: 'pos', x, z });
  } else if (m.t === 'gather') {
    if (isFrozen(p) || p.ammo >= MAX_AMMO || now - p.gatherAt < GATHER_MS) { send(p.ws, { t: 'ammo', n: p.ammo }); return; }
    p.gatherAt = now; p.ammo++;
  } else if (m.t === 'throw') {
    if (!Array.isArray(m.p) || !Array.isArray(m.v)) return;
    const pos = m.p.slice(0, 3).map(num), v = m.v.slice(0, 3).map(num), gun = m.k === 'gun', speed = Math.hypot(...v);
    const bad = pos.length < 3 || v.length < 3 || isFrozen(p) || pos[1] < 0 || pos[1] > 3 + groundH(p.x, p.z) + p.y ||
      Math.hypot(pos[0] - p.x, pos[2] - p.z) > (gun ? 3.5 : 3) || speed > (gun ? GUN_MAX + 1 : 40) ||
      (gun ? now - p.gunAt < GUN_CD || carrying(p) : p.ammo <= 0 || now - p.throwAt < THROW_CD); // a sack carrier throws by hand only
    if (bad) { if (!gun) send(p.ws, { t: 'ammo', n: p.ammo }); return; }
    // a charged gun shot hits 1.5x. The charge is read from the launch speed but capped by the server's own clock:
    // a full charge needs ~1.5s since the pull started and since the previous gun shot (Süper Çekim skips the wait)
    const pw = pwOf(p, now);
    const maxC = pw === 'pull' ? 1 : Math.min(1, (now - Math.max(p.chargeAt, p.gunAt)) / 1500 + 0.15);
    const c = gun ? Math.min(maxC, Math.max(0, (speed - GUN_MIN) / (GUN_MAX - GUN_MIN))) : 0;
    if (gun) p.gunAt = now; else { p.ammo--; p.throwAt = now; }
    const big = pw === 'big', tri = pw === 'tri', dmg = (1 + 0.5 * c) * (big ? 2 : 1);
    const nums = tri ? [m.n, m.n + 1, m.n + 2] : [m.n]; // a triple throw backs three hits
    p.throws = p.throws.filter((t) => now - t.at < 3000).concat(nums.map((n) => ({ at: now, n, dmg, gun, full: gun && c >= 0.95, from: [pos[0], pos[2]] }))).slice(-9);
    if (big || (gun && pw === 'pull')) usePowerShot(p);
    const size = (gun ? 1 + 0.6 * c : 1) * (big ? 2 : 1);
    roomcast(room, { t: 'throw', id: p.id, p: pos, v, s: p.prof.ball, k: gun ? 'gun' : undefined, z: size !== 1 ? +size.toFixed(2) : undefined, tri: tri ? 1 : undefined }, p);
  } else if (m.t === 'hit') {
    // the thrower reports what its snowball hit; the server checks it is plausible and owns the result
    const v = room.players.get(m.victim);
    if (!v || v === p || isFrozen(v) || isFrozen(p) || Math.hypot(v.x - p.x, v.z - p.z) > 60) return;
    if (p.team >= 0 && v.team === p.team) return; // no friendly fire
    const th = takeThrow(p, m.n, now);
    if (th) hitConfirmed(p, v, now, th);
  } else if (m.t === 'hits') { // a snowball hit the Noel Yıldızı
    const M = room.match;
    if (room.mode !== 'fort' || M.phase !== 'play' || p.team !== M.att || isFrozen(p) || Math.hypot(STAR.x - p.x, STAR.z - p.z) > 70) return;
    const th = takeThrow(p, m.n, now);
    if (!th) return;
    const d = Math.min(M.star, STAR_DMG * th.dmg);
    M.star -= d; p.mp += d / STAR_DMG;
    roomcast(room, { t: 'star', hp: M.star, by: p.id });
    if (M.star <= 0.01) fortRound(room, now, true);
  } else if (m.t === 'pack') { // Kardan Adam: add a snowball to the team's giant snowman
    const M = room.match, B = SNOW_BASES[p.team];
    if (room.mode !== 'snow' || M.phase !== 'play' || isFrozen(p) || now - p.packAt < PACK_CD || Math.hypot(B[0] - p.x, B[1] - p.z) > GIANT.r + GIANT.reach) return;
    if (p.ammo < 1) return send(p.ws, { t: 'ammo', n: p.ammo });
    p.ammo--; p.packAt = now; p.mp += 0.5;
    M.men[p.team] = Math.min(GIANT.max, M.men[p.team] + GIANT.pack);
    send(p.ws, { t: 'ammo', n: p.ammo });
    roomcast(room, { t: 'men', men: M.men, team: p.team, by: p.id, d: 1 });
    if (M.men[p.team] >= GIANT.max) { matchcast(room, { k: 'built', team: p.team, name: p.name }); endMatch(room, now, { team: p.team }); }
  } else if (m.t === 'hitm') { // a snowball hit the enemy giant snowman
    const M = room.match, team = m.team === 1 ? 1 : 0, B = SNOW_BASES[team];
    if (room.mode !== 'snow' || M.phase !== 'play' || team === p.team || isFrozen(p) || Math.hypot(B[0] - p.x, B[1] - p.z) > 70) return;
    const th = takeThrow(p, m.n, now);
    if (!th) return;
    const d = Math.min(M.men[team], GIANT.dmg * th.dmg);
    M.men[team] -= d; p.mp += d / GIANT.dmg;
    roomcast(room, { t: 'men', men: M.men, team, by: p.id, d: -1 });
  } else if (m.t === 'hitb') { // a snowball hit a wall or snowman
    const b = room.builds.get(m.id);
    if (!b || Math.hypot(b.x - p.x, b.z - p.z) > 70) return;
    const th = takeThrow(p, m.n, now);
    if (!th) return;
    b.hp -= th.dmg;
    if (b.hp <= 0.01) { room.builds.delete(b.id); roomcast(room, { t: 'unbuild', id: b.id, broke: true }); }
    else roomcast(room, { t: 'bhp', id: b.id, hp: b.hp });
  } else if (m.t === 'build') {
    const B = Object.hasOwn(BUILD, m.kind) && BUILD[m.kind]; // hasOwn: "constructor" etc. would turn ammo into NaN
    if (!B || isFrozen(p) || now - p.buildAt < 800) return;
    const fail = (msg) => send(p.ws, { t: 'buildfail', msg });
    const M = room.match, free = room.mode === 'fort' && M.phase === 'prep' && p.team !== M.att && m.kind === 'wall'; // defenders' prep walls
    if (free && M.walls >= FORT_WALLS) return fail(`Takımın ${FORT_WALLS} siperin hepsini ördü`);
    if (!free && p.ammo < B.cost) return fail(`${B.cost} kartopu lazım`);
    const mine = [...room.builds.values()].filter((b) => b.ownerKey === p.key && b.kind === m.kind && !b.free);
    if (!free && mine.length >= B.max) return fail(m.kind === 'wall' ? `En fazla ${B.max} siper` : 'Zaten bir kardan adamın var');
    const x = +(p.x - Math.sin(p.ry) * BUILD_DIST).toFixed(2), z = +(p.z - Math.cos(p.ry) * BUILD_DIST).toFixed(2);
    if (!freeSpot(room, x, z, 0.5) || Math.hypot(x, z) < 6 || (room.mode === 'fort' && Math.hypot(x - STAR.x, z - STAR.z) < STAR.r + 1.5) ||
      (room.mode === 'snow' && SNOW_BASES.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < GIANT.r + 1.5))) return fail('Buraya yapılamaz');
    if (free) M.walls++; else p.ammo -= B.cost;
    p.buildAt = now;
    send(p.ws, { t: 'ammo', n: p.ammo });
    const b = { id: nextBuild++, kind: m.kind, owner: p.id, ownerKey: p.key, name: p.name, color: p.color, x, z, ry: +p.ry.toFixed(3), hp: B.hp, until: free ? M.until + ATTACK_MS : now + B.life, free };
    room.builds.set(b.id, b);
    roomcast(room, { t: 'build', b: buildView(b) });
  } else if (m.t === 'pickp') {
    const pw = room.powers.get(m.id);
    if (!pw || isFrozen(p) || Math.hypot(pw.x - p.x, pw.z - p.z) > 3.2) return;
    room.powers.delete(pw.id);
    grantPower(p, pw.kind, now);
    roomcast(room, { t: 'power-taken', id: pw.id, by: p.name, kind: pw.kind });
  } else if (m.t === 'drink') {
    if (isFrozen(p) || now - p.drinkAt < DRINK_CD || p.warmth >= 100) return;
    if (!DRINK_SPOTS.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 4)) return;
    p.drinkAt = now;
    p.warmth = Math.min(100, p.warmth + Math.round(DRINK_HEAL * (night(now) ? NIGHT_DRINK : 1))); // and cocoa is worth more
    send(p.ws, { t: 'warmth', w: p.warmth, drink: true });
  } else if (m.t === 'pick') {
    const g = room.gifts.get(m.id);
    if (!g || now < g.landAt - 300 || isFrozen(p) || Math.hypot(g.x - p.x, g.z - p.z) > 3.2) return;
    room.gifts.delete(g.id);
    p.prof.candy += CANDY.gift; save(p);
    if (g.power) grantPower(p, g.power, now);
    send(p.ws, { t: 'profile', prof: profView(p) });
    roomcast(room, { t: 'gift-taken', id: g.id, by: p.name, me: false }, p);
    send(p.ws, { t: 'gift-taken', id: g.id, by: p.name, me: true });
  } else if (m.t === 'buy' || m.t === 'equip') {
    const s = p.prof, item = SHOP.find((i) => i.id === m.id);
    if (m.t === 'buy') {
      if (item && !s.owned.includes(item.id) && s.candy >= item.price) { s.candy -= item.price; s.owned.push(item.id); if (item.kind !== 'emote') s[item.kind] = item.id; save(p); }
    } else if (WEAR.includes(m.kind)) {
      if (!m.id) s[m.kind] = '';
      else if (item?.kind === m.kind && s.owned.includes(item.id)) s[m.kind] = item.id;
      save(p);
    }
    send(p.ws, { t: 'profile', prof: profView(p) });
  } else if (m.t === 'chat') {
    // m.q picks a quick message (Z/X/C); team modes talk to the team unless m.all
    const text = censor(Number.isInteger(m.q) && QUICK[m.q] ? QUICK[m.q] : clean(m.text, CHAT_MAX));
    if (!text || now - p.chatAt < CHAT_CD) return;
    p.chatAt = now;
    const tm = p.team >= 0 && !m.all, out = { t: 'chat', id: p.id, name: p.name, team: p.team, tm: tm ? 1 : undefined, text };
    for (const o of room.players.values()) if (!tm || o.team === p.team) send(o.ws, out);
  } else if (m.t === 'emote') {
    if (!Object.hasOwn(EMOTES, m.k) || !emoteOk(m.k, p.prof.owned) || isFrozen(p) || now - p.emoteAt < EMOTE_CD) return;
    p.emoteAt = now;
    roomcast(room, { t: 'emote', id: p.id, k: m.k });
  } else if (m.t === 'wish') {
    const text = clean(m.text, 80);
    if (text.length < 3 || now - p.wishAt < 10000 || Math.hypot(p.x, p.z) > 15) return; // must stand at the big tree
    p.wishAt = now;
    q.wish.run(p.key, p.name, text, now);
    for (const r of rooms.values()) roomcast(r, { t: 'wish', w: { name: p.name, text } });
  }
}

wss.on('connection', (ws) => {
  let p = null, joining = false, tokens = 40, last = Date.now();
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', async (raw) => {
    const now = Date.now();
    tokens = Math.min(40, tokens + (now - last) * 0.04); last = now; // ~40 messages/s
    if (--tokens < 0) { if (tokens < -200) ws.terminate(); return; }
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!p) {
      if (m.t !== 'join' || joining) return;
      joining = true;
      p = await join(ws, m);
      joining = false;
      if (p && ws.readyState !== 1) leave(p);
      return;
    }
    if (!p.gone) handle(p, m, now);
  });
  ws.on('close', () => p && leave(p));
});

// drop dead connections (closed laptop, lost wifi) so ghosts leave the room
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 10000);

setInterval(() => {
  const now = Date.now();
  if (storm.day !== Math.floor((now + DAY_SHIFT) / DAY_MS)) { planStorm(now); for (const room of rooms.values()) roomcast(room, skyMsg(now)); }
  for (const room of rooms.values()) {
    if (now >= room.sleighAt) startSleigh(room, now);
    for (const g of room.gifts.values()) if (now > g.landAt + GIFT_LIFE_MS) room.gifts.delete(g.id);
    for (const b of room.builds.values()) if (now > b.until) { room.builds.delete(b.id); roomcast(room, { t: 'unbuild', id: b.id }); }
    if (now >= room.powerAt) { room.powerAt = now + POWER_EVERY; if (room.powers.size < POWER_MAX) spawnPower(room); }
    if (room.match) tickMatch(room, now);
    const list = [...room.players.values()].map((p) => ({ id: p.id, name: p.name, color: p.color, team: p.team, hat: p.prof.hat, wr: wearOf(p),
      x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: p.y, b: p.b, ry: +p.ry.toFixed(3), g: p.g, wp: p.wp, c: p.c, pw: pwOf(p, now), score: p.score, w: p.warmth, f: now < p.frozenUntil ? 1 : 0 }));
    roomcast(room, { t: 'players', list, ts: room.teamScore });
  }
}, 50);

const onListenError = (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`Port ${PORT} kullanımda. Başka bir port dene:  PORT=3002 npm start`);
  process.exit(1);
};
server.on('error', onListenError);
wss.on('error', onListenError); // ws re-emits the http server's error
server.listen(PORT, () => {
  console.log(`Çikolata Kasabası: http://localhost:${PORT}`);
  for (const nets of Object.values(networkInterfaces()))
    for (const n of nets) if (n.family === 'IPv4' && !n.internal) console.log(`Arkadaşların için: http://${n.address}:${PORT}`);
});
