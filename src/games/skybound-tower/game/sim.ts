// Pure game simulation: no React, no three.js. The scene only draws this state.
export const HALF = 6; // half tower width (walls at ±HALF)
export const FH = 2.6; // floor spacing
export const G = 40;
export const JUMP = 15;
export const SPEEDJ = 0.7; // extra jump velocity per unit of horizontal speed
export const MAXV = 12;
export const PW = 0.35; // player half width
export const VIEW_HALF = 7.5;

export type Mode = "classic" | "time" | "endless" | "challenge" | "survival";
export type PType =
  | "normal" | "ice" | "moving" | "breaking" | "bouncy"
  | "speed" | "cloud" | "vanish" | "spring" | "spike";
export type PowerKind =
  | "jump" | "speed" | "double" | "shield" | "magnet"
  | "slow" | "super" | "dash" | "life" | "protect";
export type CoinKind = "silver" | "gold" | "diamond" | "crystal" | "key";

export const COIN_VALUE: Record<CoinKind, number> = { silver: 1, gold: 3, diamond: 10, crystal: 5, key: 0 };

export const POWER_INFO: Record<PowerKind, { name: string; color: string; dur: number }> = {
  jump: { name: "Jump Boost", color: "#4ade80", dur: 10 },
  speed: { name: "Speed Boost", color: "#f97316", dur: 10 },
  double: { name: "Double Jump", color: "#38bdf8", dur: 15 },
  shield: { name: "Shield", color: "#facc15", dur: 0 },
  magnet: { name: "Magnet", color: "#f43f5e", dur: 12 },
  slow: { name: "Slow Motion", color: "#a78bfa", dur: 8 },
  super: { name: "Super Bounce", color: "#ec4899", dur: 0 },
  dash: { name: "Air Dash", color: "#22d3ee", dur: 12 },
  life: { name: "Extra Life", color: "#ef4444", dur: 0 },
  protect: { name: "Combo Protection", color: "#eab308", dur: 15 },
};

export interface Plat {
  id: number; floor: number; x: number; y: number; w: number; type: PType;
  baseX: number; baseY: number; amp: number; speed: number; phase: number; axis: "x" | "y";
  timer: number; gone: boolean; dx: number; side: number;
}
export interface Coin { id: number; x: number; y: number; kind: CoinKind; taken: boolean }
export interface Power { id: number; x: number; y: number; kind: PowerKind; taken: boolean }
export interface Hazard { id: number; x: number; y: number; vx: number; vy: number; rot: number; alive: boolean }
export interface GEvent {
  t: "jump" | "hijump" | "wall" | "land" | "coin" | "power" | "break" | "combo" | "hurt"
    | "over" | "shield" | "dash" | "spring" | "text" | "win" | "life";
  x: number; y: number; text?: string; big?: number;
}
export interface Input { left: boolean; right: boolean; down: boolean; jumpPressed: boolean }
export interface Challenge { kind: "floor" | "coins" | "combo"; target: number; label: string }

export const CHALLENGES: Challenge[] = [
  { kind: "floor", target: 100, label: "Reach floor 100" },
  { kind: "coins", target: 40, label: "Collect 40 coins in one run" },
  { kind: "combo", target: 20, label: "Land a 20-floor combo" },
  { kind: "floor", target: 150, label: "Reach floor 150" },
  { kind: "combo", target: 30, label: "Land a 30-floor combo" },
];
export function dailyChallenge(date = new Date()): Challenge {
  const day = Math.floor(date.getTime() / 86400000);
  return CHALLENGES[day % CHALLENGES.length]!;
}

export function comboLabel(floors: number): string {
  if (floors >= 80) return "MEGA COMBO!";
  if (floors >= 50) return "INCREDIBLE!";
  if (floors >= 30) return "AMAZING COMBO!";
  if (floors >= 18) return "SUPER JUMP!";
  if (floors >= 10) return "AWESOME!";
  return "GREAT!";
}

function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(mode: Mode, opts: { challenge?: Challenge | undefined; seed?: number } = {}) {
  const s = {
    mode, rng: mulberry(opts.seed ?? Math.floor(Math.random() * 1e9)),
    time: 0, camTime: 0, over: false, won: false,
    p: { x: 0, y: 0, vx: 0, vy: 0, ground: true, plat: -1, coyote: 0, jumpBuf: 0, wall: 0, wallSide: 0,
      usedDouble: false, invuln: 0, spin: 0, face: 1, landT: 0, hurtT: 0, ice: false },
    plats: [] as Plat[], coins: [] as Coin[], powers: [] as Power[], hazards: [] as Hazard[],
    events: [] as GEvent[],
    nextFloor: 0, camY: 4, camStarted: false, lastFloor: 0, maxFloor: 0,
    combo: { floors: 0, jumps: 0, timer: 0 }, bestCombo: 0, comboScore: 0, score: 0,
    coinsGot: 0, coinValue: 0, keys: 0, jumps: 0, lives: 1, timeLeft: mode === "time" ? 90 : 0,
    pw: { jump: 0, speed: 0, double: 0, shield: 0, magnet: 0, slow: 0, super: 0, dash: 0, life: 0, protect: 0 } as Record<PowerKind, number>,
    hazardT: mode === "survival" ? 3 : 6, idc: 1, challenge: (opts.challenge ?? null) as Challenge | null,
  };
  generate(s);
  return s;
}
export type Game = ReturnType<typeof createGame>;

function pickType(s: Game, f: number): PType {
  const k = s.mode === "survival" ? 3 : 1;
  const pool: [PType, number][] = [["normal", 10]];
  const add = (t: PType, at: number, w: number) => { if (f * k > at) pool.push([t, w]); };
  add("ice", 15, 3); add("moving", 25, 3); add("breaking", 35, 2); add("bouncy", 45, 1.5);
  add("speed", 55, 2); add("cloud", 65, 1.5); add("vanish", 75, 2); add("spring", 85, 1); add("spike", 95, 1.6);
  const last = s.plats[s.plats.length - 1];
  const total = pool.reduce((a, b) => a + b[1], 0);
  let r = s.rng() * total;
  for (const [t, w] of pool) {
    r -= w;
    if (r <= 0) return t === "spike" && last?.type === "spike" ? "normal" : t;
  }
  return "normal";
}

function genFloor(s: Game, f: number) {
  const y = f * FH;
  const r = s.rng;
  let w: number, x: number, type: PType;
  if (f === 0 || f % 50 === 0) { w = HALF * 2; x = 0; type = "normal"; }
  else {
    w = Math.max(2, 5.5 - f * 0.016) * (0.85 + r() * 0.3);
    type = pickType(s, f);
    x = -HALF + w / 2 + r() * (HALF * 2 - w);
  }
  const moving = type === "moving";
  const axis = moving && r() < 0.35 ? "y" : "x";
  const p: Plat = {
    id: s.idc++, floor: f, x: moving && axis === "x" ? 0 : x, y, w, type,
    baseX: moving && axis === "x" ? 0 : x, baseY: y,
    amp: moving ? (axis === "x" ? HALF - w / 2 - 0.2 : 0.6) : 0,
    speed: 0.8 + Math.min(f, 300) * 0.003, phase: r() * 6.28, axis,
    timer: 0, gone: false, dx: 0, side: r() < 0.5 ? -1 : 1,
  };
  s.plats.push(p);
  if (f > 0 && type !== "spike" && r() < 0.4) {
    const n = 1 + Math.floor(r() * 3);
    const roll = r();
    const kind: CoinKind = f > 30 && roll < 0.05 ? "diamond" : f > 20 && roll < 0.1 ? "crystal" : f > 40 && roll < 0.12 ? "key" : roll < 0.4 ? "gold" : "silver";
    for (let i = 0; i < n; i++) s.coins.push({ id: s.idc++, x: p.x + (i - (n - 1) / 2) * 0.7, y: y + 1.1, kind, taken: false });
  }
  // Hard-to-reach diamond near the walls
  if (f > 10 && f % 13 === 0) s.coins.push({ id: s.idc++, x: (r() < 0.5 ? -1 : 1) * (HALF - 0.5), y: y + 1.6, kind: "diamond", taken: false });
  if (f > 6 && r() < 0.07) {
    const kinds = Object.keys(POWER_INFO) as PowerKind[];
    s.powers.push({ id: s.idc++, x: p.x, y: y + 1.2, kind: kinds[Math.floor(r() * kinds.length)]!, taken: false });
  }
}

function generate(s: Game) {
  while (s.nextFloor * FH < s.camY + 22) genFloor(s, s.nextFloor++);
  const cut = s.camY - 14;
  s.plats = s.plats.filter((p) => p.y > cut);
  s.coins = s.coins.filter((c) => c.y > cut && !c.taken);
  s.powers = s.powers.filter((c) => c.y > cut && !c.taken);
  s.hazards = s.hazards.filter((h) => h.alive && h.y > cut);
}

function emit(s: Game, e: GEvent) { s.events.push(e); }

function endCombo(s: Game) {
  const c = s.combo;
  if (c.jumps >= 2 && c.floors >= 4) {
    const pts = c.floors * c.floors;
    s.comboScore += pts;
    s.bestCombo = Math.max(s.bestCombo, c.floors);
    emit(s, { t: "combo", x: s.p.x, y: s.p.y, text: comboLabel(c.floors), big: c.floors });
  }
  c.floors = 0; c.jumps = 0; c.timer = 0;
}

function comboMistake(s: Game) {
  if (s.combo.jumps === 0) return;
  if (s.pw.protect > 0) {
    s.pw.protect = 0; s.combo.timer = 3;
    emit(s, { t: "text", x: s.p.x, y: s.p.y, text: "PROTECTED!" });
    return;
  }
  endCombo(s);
}

export function damage(s: Game) {
  const p = s.p;
  if (p.invuln > 0) return;
  if (s.pw.shield > 0) { s.pw.shield = 0; p.invuln = 1; emit(s, { t: "shield", x: p.x, y: p.y }); return; }
  p.hurtT = 0.5;
  if (s.lives > 1) { s.lives--; p.invuln = 2; emit(s, { t: "hurt", x: p.x, y: p.y }); return; }
  finish(s, false);
}

function finish(s: Game, won: boolean) {
  if (s.over) return;
  endCombo(s);
  s.over = true; s.won = won;
  emit(s, { t: won ? "win" : "over", x: s.p.x, y: s.p.y });
}

function respawn(s: Game) {
  const p = s.p;
  const cand = s.plats.filter((q) => !q.gone && q.type !== "spike" && q.y > s.camY - 3).sort((a, b) => a.y - b.y)[0];
  if (cand) { p.x = cand.x; p.y = cand.y + 0.01; }
  else { p.y = s.camY; }
  p.vx = 0; p.vy = 6; p.ground = false; p.invuln = 2.5;
  emit(s, { t: "life", x: p.x, y: p.y, text: "SAVED!" });
}

export function collect(s: Game, kind: PowerKind) {
  const info = POWER_INFO[kind];
  if (kind === "life") s.lives++;
  else if (kind === "shield") s.pw.shield = 1;
  else if (kind === "super") s.pw.super = 1;
  else s.pw[kind] = info.dur;
}

export function step(s: Game, dtRaw: number, input: Input) {
  if (s.over) return;
  const dt = Math.min(dtRaw, 0.05);
  const p = s.p;
  const slow = s.pw.slow > 0 ? 0.5 : 1;
  s.time += dt;
  for (const k of Object.keys(s.pw) as PowerKind[]) {
    if (k !== "shield" && k !== "super" && k !== "life" && s.pw[k] > 0) s.pw[k] = Math.max(0, s.pw[k] - dt);
  }
  p.invuln = Math.max(0, p.invuln - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.landT = Math.max(0, p.landT - dt);

  // Platforms motion
  for (const q of s.plats) {
    if (q.type === "moving") {
      const ox = q.x;
      const v = q.baseX + Math.sin(q.phase + s.time * q.speed * slow) * q.amp;
      if (q.axis === "x") { q.x = v; q.dx = q.x - ox; }
      else { q.y = q.baseY + Math.sin(q.phase + s.time * q.speed * 1.5 * slow) * q.amp; q.dx = 0; }
    }
    if (q.timer > 0) {
      q.timer -= dt;
      if (q.timer <= 0 && !q.gone) { q.gone = true; emit(s, { t: "break", x: q.x, y: q.y }); }
    }
  }

  // Horizontal movement
  const maxV = MAXV * (s.pw.speed > 0 ? 1.35 : 1);
  const accel = p.ground ? (p.ice ? 14 : 48) : 30;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) { p.vx += dir * accel * dt; p.face = dir; }
  else p.vx *= Math.exp(-(p.ground ? (p.ice ? 0.6 : 9) : 0.4) * dt);
  if (Math.abs(p.vx) > maxV) p.vx *= Math.exp(-6 * dt);

  // Jump
  if (input.jumpPressed) p.jumpBuf = 0.13;
  p.jumpBuf -= dt; p.coyote -= dt; p.wall -= dt;
  const jumpMul = s.pw.jump > 0 ? 1.25 : 1;
  if (p.jumpBuf > 0 && (p.ground || p.coyote > 0)) {
    const sp = Math.abs(p.vx);
    let vy = (JUMP + sp * SPEEDJ) * jumpMul;
    if (s.pw.super > 0) { vy *= 1.9; s.pw.super = 0; emit(s, { t: "spring", x: p.x, y: p.y, text: "SUPER BOUNCE!" }); }
    p.vy = vy; p.ground = false; p.coyote = 0; p.jumpBuf = 0; p.usedDouble = false; s.jumps++;
    const hi = sp > MAXV * 0.8;
    if (hi) p.spin = 1;
    emit(s, { t: hi ? "hijump" : "jump", x: p.x, y: p.y });
  } else if (p.jumpBuf > 0 && !p.ground && p.wall > 0) {
    p.vx = -p.wallSide * Math.max(Math.abs(p.vx), 10);
    p.vy = Math.max(p.vy, (JUMP * 0.95 + Math.abs(p.vx) * 0.45) * jumpMul);
    p.face = -p.wallSide; p.wall = 0; p.jumpBuf = 0; p.spin = 1; s.jumps++;
    if (s.combo.jumps > 0) { s.combo.floors += 1; s.combo.timer = 3; }
    emit(s, { t: "wall", x: p.x, y: p.y, text: "WALL JUMP!" });
  } else if (p.jumpBuf > 0 && !p.ground && s.pw.double > 0 && !p.usedDouble) {
    p.vy = JUMP * 0.95 * jumpMul; p.usedDouble = true; p.jumpBuf = 0; s.jumps++;
    emit(s, { t: "jump", x: p.x, y: p.y });
  } else if (p.jumpBuf > 0 && !p.ground && s.pw.dash > 0) {
    p.vx = p.face * 20; p.vy = Math.max(p.vy, 3); p.jumpBuf = 0;
    emit(s, { t: "dash", x: p.x, y: p.y });
  }

  // Gravity
  if (!p.ground) p.vy -= G * (input.down && p.vy < 0 ? 2.2 : 1) * dt;

  const prevY = p.y;
  p.x += p.vx * dt;
  if (p.ground && p.plat >= 0) {
    const q = s.plats.find((z) => z.id === p.plat);
    if (q) { p.x += q.dx; p.y = q.y; }
  }
  if (!p.ground) p.y += p.vy * dt;

  // Walls
  const lim = HALF - PW;
  if (Math.abs(p.x) > lim) {
    const side = Math.sign(p.x);
    p.x = side * lim;
    if (!p.ground) {
      p.wall = 0.18; p.wallSide = side;
      if (Math.abs(p.vx) > 6) {
        p.vx = -p.vx * 0.92; p.face = -side;
        emit(s, { t: "wall", x: p.x, y: p.y });
      } else p.vx = 0;
    } else p.vx = -p.vx * 0.5;
  }

  // Support check
  if (p.ground) {
    const q = s.plats.find((z) => z.id === p.plat);
    if (!q || q.gone || Math.abs(p.x - q.x) > q.w / 2 + PW) { p.ground = false; p.coyote = 0.08; p.vy = 0; p.plat = -1; }
  }

  // Landing
  if (!p.ground && p.vy <= 0) {
    for (const q of s.plats) {
      if (q.gone) continue;
      if (prevY >= q.y - 0.05 && p.y <= q.y && Math.abs(p.x - q.x) <= q.w / 2 + PW) {
        land(s, q); break;
      }
    }
  }

  // Combo timer
  if (s.combo.jumps > 0) {
    s.combo.timer -= dt;
    if (s.combo.timer <= 0) comboMistake(s);
  }

  // Coins & powers
  for (const c of s.coins) {
    if (c.taken) continue;
    const dx = p.x - c.x, dy = p.y + 0.7 - c.y;
    const d = Math.hypot(dx, dy);
    if (s.pw.magnet > 0 && d < 5) { c.x += dx * Math.min(1, dt * 6); c.y += dy * Math.min(1, dt * 6); }
    if (d < 0.75) {
      c.taken = true;
      if (c.kind === "key") s.keys++; else { s.coinsGot++; s.coinValue += COIN_VALUE[c.kind]; }
      emit(s, { t: "coin", x: c.x, y: c.y, text: c.kind });
    }
  }
  for (const w of s.powers) {
    if (w.taken) continue;
    if (Math.hypot(p.x - w.x, p.y + 0.7 - w.y) < 0.85) {
      w.taken = true; collect(s, w.kind);
      emit(s, { t: "power", x: w.x, y: w.y, text: POWER_INFO[w.kind].name });
    }
  }

  // Hazards
  const hazStart = s.mode === "survival" ? 0 : 60;
  if (s.maxFloor >= hazStart && s.camStarted) {
    s.hazardT -= dt * slow;
    if (s.hazardT <= 0) {
      s.hazardT = Math.max(1.2, (s.mode === "survival" ? 2.6 : 4.5) - s.maxFloor / 120);
      s.hazards.push({ id: s.idc++, x: -HALF + 1 + s.rng() * (HALF * 2 - 2), y: s.camY + VIEW_HALF + 2, vx: (s.rng() - 0.5) * 2, vy: -(3 + s.rng() * 2), rot: 0, alive: true });
    }
  }
  for (const h of s.hazards) {
    if (!h.alive) continue;
    h.vy -= 6 * dt * slow; h.x += h.vx * dt * slow; h.y += h.vy * dt * slow; h.rot += dt * 3 * slow;
    if (Math.abs(h.x) > HALF - 0.5) h.vx = -h.vx;
    if (Math.hypot(p.x - h.x, p.y + 0.7 - h.y) < 0.8) { h.alive = false; damage(s); }
    if (h.y < s.camY - 12) h.alive = false;
  }

  // Camera
  if (!s.camStarted && (s.maxFloor >= 5 || s.mode === "time" || (s.mode === "survival" && s.time > 2))) s.camStarted = true;
  if (s.camStarted) {
    s.camTime += dt;
    const cap = s.mode === "endless" ? 7 : 5;
    const ramp = s.mode === "endless" ? 0.012 : 0.02;
    s.camY += Math.min(cap, 0.8 + s.camTime * ramp) * slow * dt;
  }
  if (p.y > s.camY + 3) s.camY += (p.y - s.camY - 3) * Math.min(1, dt * 6);

  if (p.y < s.camY - VIEW_HALF - 0.6) {
    if (s.lives > 1) { s.lives--; emit(s, { t: "hurt", x: p.x, y: p.y }); respawn(s); }
    else finish(s, false);
  }

  if (s.mode === "time") {
    s.timeLeft -= dt;
    if (s.timeLeft <= 0) { s.timeLeft = 0; finish(s, true); }
  }
  s.score = s.maxFloor * 10 + s.comboScore;
  if (s.challenge && !s.over) {
    const c = s.challenge;
    const v = c.kind === "floor" ? s.maxFloor : c.kind === "coins" ? s.coinsGot : Math.max(s.bestCombo, s.combo.floors);
    if (v >= c.target) finish(s, true);
  }
  generate(s);
}

function land(s: Game, q: Plat) {
  const p = s.p;
  p.y = q.y; p.spin = 0;
  const impact = -p.vy;
  p.ice = q.type === "ice";
  // Combo
  const d = q.floor - s.lastFloor;
  if (d >= 2) {
    s.combo.floors += d; s.combo.jumps++; s.combo.timer = 3;
    if (Math.abs(p.x - q.x) < q.w * 0.15) { s.combo.floors += 1; emit(s, { t: "text", x: p.x, y: p.y, text: "PERFECT!" }); }
  } else if (d !== 0 || s.combo.jumps > 0) {
    if (d <= 1 && q.floor !== s.lastFloor) comboMistake(s);
    else if (d < 0) comboMistake(s);
  }
  s.lastFloor = q.floor;
  s.maxFloor = Math.max(s.maxFloor, q.floor);

  const bounce = (v: number, t: GEvent["t"]) => { p.vy = v; p.ground = false; p.plat = -1; p.usedDouble = false; emit(s, { t, x: p.x, y: p.y }); };
  if (q.type === "spike" && Math.sign(p.x - q.x) === q.side) { damage(s); bounce(JUMP * 0.7, "land"); return; }
  if (q.type === "bouncy") return bounce(JUMP * 1.15, "spring");
  if (q.type === "spring") return bounce(JUMP * 1.8, "spring");
  if (q.type === "cloud") return bounce(JUMP * 0.85, "land");
  p.vy = 0; p.ground = true; p.plat = q.id; p.landT = 0.18; p.usedDouble = false;
  if (q.type === "breaking" && q.timer <= 0) q.timer = 0.45;
  if (q.type === "vanish" && q.timer <= 0) q.timer = 1.2;
  if (q.type === "speed") p.vx = p.face * Math.max(Math.abs(p.vx), MAXV * 1.1);
  if (impact > 5) emit(s, { t: "land", x: p.x, y: p.y });
}
