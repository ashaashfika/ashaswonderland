import {
  WORLDS, buildLevel, isBossLevel, LEVELS_PER_WORLD, TOTAL_LEVELS, COLS, BRICK_W, BRICK_H, GAP, TOP, LEFT,
  type BrickType, type Shape, type BossKind, type World,
} from "./levels";
import { POWER_BY_ID, randomPower, type PowerDef } from "./powers";
import { sfx, startMusic, stopMusic, setVolumes } from "./audio";

export const W = 360;
export const H = 640;
const PADDLE_Y = 596;
const BASE_SPEED = 250;

export interface GameSettings { sfx: number; music: number; shake: boolean; reduced: boolean; difficulty: 0 | 1 | 2; sensitivity: number }
export type Mode = "classic" | "endless" | "time";
export type GameEvent =
  | { type: "complete"; score: number; levelIndex: number }
  | { type: "over"; score: number; levelIndex: number };

interface Brick {
  x: number; y: number; w: number; h: number; baseX: number; type: BrickType; hp: number; maxHp: number;
  color: string; shape: Shape; moving: boolean; dead: boolean; revealed: boolean; flash: number;
  regenT: number; regenLeft: number; required: boolean; hue: number; born: number;
}
interface Ball { x: number; y: number; vx: number; vy: number; r: number; stuck: boolean; off: number; chill: number; tiny: boolean; life: number; trail: { x: number; y: number }[] }
interface Drop { x: number; y: number; vy: number; p: PowerDef; spin: number }
interface Coin { x: number; y: number; vx: number; vy: number }
interface Shot { x: number; y: number; vx: number; vy: number; kind: "laser" | "bolt" | "pellet" | "rocket" }
interface Hazard { x: number; y: number; vx: number; vy: number; kind: "pot" | "snow"; rot: number }
interface Gnome { x: number; y: number; vx: number; vy: number; brick: Brick | null; state: "sit" | "windup" | "fall" | "run"; t: number; throwT: number; type: number; bounces: number; rot: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; g: number; rot: number; vr: number; shard: boolean }
interface Ring { x: number; y: number; r: number; max: number; life: number; color: string }
interface Boss { kind: BossKind; x: number; y: number; w: number; h: number; hp: number; maxHp: number; vx: number; attackT: number; hitT: number }
interface Santa { x: number; y: number; dir: number; throwT: number; hp: number; t: number }
type Effects = { [K in "long" | "multi" | "burst" | "big" | "fire" | "explode" | "laser" | "electric" | "scatter" | "rocket" | "magnet" | "slow" | "life" | "shield" | "super" | "rainbow" | "mult" | "coins" | "freeze" | "pulse" | "shrink" | "fast" | "reverse" | "slowpad" | "jam" | "drain" | "angry" | "penalty" | "fragile"]?: number } & Record<string, number | undefined>;
interface Popup { x: number; y: number; text: string; life: number; color: string }

const GNOME_TYPES = [
  { name: "garden", hat: "#e63946", coat: "#2b6cff", pts: 50 },
  { name: "wizard", hat: "#7b3dff", coat: "#3a2a8a", pts: 60 },
  { name: "pirate", hat: "#1b1b1b", coat: "#b02a2a", pts: 60 },
  { name: "robot", hat: "#9aa7b4", coat: "#5a6672", pts: 70 },
  { name: "ice", hat: "#7fe3ff", coat: "#d8f6ff", pts: 60 },
  { name: "fire", hat: "#ff7a1f", coat: "#c2280c", pts: 60 },
  { name: "golden", hat: "#ffd23f", coat: "#e0a800", pts: 250 },
];

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt > 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function shapePath(c: CanvasRenderingContext2D, s: Shape, x: number, y: number, w: number, h: number) {
  c.beginPath();
  const cx = x + w / 2, cy = y + h / 2;
  switch (s) {
    case "rect": c.roundRect(x, y, w, h, 4); break;
    case "round": c.roundRect(x, y, w, h, h / 2); break;
    case "hex": c.moveTo(x + 6, y); c.lineTo(x + w - 6, y); c.lineTo(x + w, cy); c.lineTo(x + w - 6, y + h); c.lineTo(x + 6, y + h); c.lineTo(x, cy); break;
    case "diamond": c.moveTo(x + 4, cy); c.lineTo(cx, y); c.lineTo(x + w - 4, cy); c.lineTo(cx, y + h); c.moveTo(x, cy); c.roundRect(x, y + 3, w, h - 6, 3); break;
    case "gem": c.moveTo(x + 7, y); c.lineTo(x + w - 7, y); c.lineTo(x + w, y + 6); c.lineTo(cx, y + h); c.lineTo(x, y + 6); break;
    case "star": {
      c.roundRect(x, y, w, h, 5);
      break;
    }
  }
  c.closePath();
}

export class Engine {
  canvas: HTMLCanvasElement; c: CanvasRenderingContext2D; settings: GameSettings; mode: Mode;
  onEvent: (e: GameEvent) => void;
  levelIndex: number; world!: World; worldIdx = 0;
  bricks: Brick[] = []; balls: Ball[] = []; drops: Drop[] = []; coins: Coin[] = []; shots: Shot[] = [];
  hazards: Hazard[] = []; gnomes: Gnome[] = []; parts: Particle[] = []; popups: Popup[] = [];
  rings: Ring[] = []; windDir = 1; clouds: { x: number; y: number; s: number; v: number }[] = [];
  bolts: { pts: { x: number; y: number }[]; life: number }[] = [];
  boss: Boss | null = null; santa: Santa | null = null; santaT = 12;
  paddle = { x: W / 2, w: 66, target: W / 2, dazed: 0 };
  effects: Record<string, number | undefined> = {};
  rockets = 0;
  score = 0; lives = 3; best = 0; time = 0; levelTime = 0; timeLeft = 120; coinsCollected = 0;
  paused = false; ended = false; shake = 0; launchT = 0; wave = 0;
  raf = 0; last = 0; bg: HTMLCanvasElement | null = null; fx: { x: number; y: number; s: number; p: number }[] = [];
  sprites = new Map<string, HTMLCanvasElement>();
  dpr = 1; rngState = 1;
  pointer = { id: -1, lastX: 0, startX: 0, startY: 0, moved: 0, type: "" };
  keys = new Set<string>();
  shotT = 0; ready = false;

  constructor(opts: { canvas: HTMLCanvasElement; mode: Mode; levelIndex: number; settings: GameSettings; best: number; onEvent: (e: GameEvent) => void }) {
    this.canvas = opts.canvas;
    this.c = opts.canvas.getContext("2d")!;
    this.settings = opts.settings;
    this.mode = opts.mode;
    this.levelIndex = opts.levelIndex;
    this.onEvent = opts.onEvent;
    this.best = opts.best;
    this.lives = [5, 3, 3][opts.settings.difficulty] ?? 3;
    this.rngState = (Date.now() & 0xffff) + 1;
    setVolumes(opts.settings.sfx, opts.settings.music);
    this.resize();
    this.bindInput();
    this.loadLevel(this.levelIndex);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  rng = () => {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  };

  // ---------- setup ----------
  resize = () => {
    const parent = this.canvas.parentElement!;
    const pw = parent.clientWidth, ph = parent.clientHeight;
    const scale = Math.min(pw / W, ph / H);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.style.width = `${W * scale}px`;
    this.canvas.style.height = `${H * scale}px`;
    this.canvas.width = Math.round(W * scale * this.dpr);
    this.canvas.height = Math.round(H * scale * this.dpr);
    this.scale = scale;
    this.bg = null;
    this.sprites.clear();
  };
  scale = 1;

  updateSettings(s: GameSettings) {
    this.settings = s;
    setVolumes(s.sfx, s.music);
  }

  loadLevel(idx: number) {
    this.levelIndex = idx;
    const genIdx = this.mode === "classic" ? idx : idx % TOTAL_LEVELS;
    this.worldIdx = Math.floor(genIdx / LEVELS_PER_WORLD) % WORLDS.length;
    this.world = WORLDS[this.worldIdx]!;
    const seed = this.mode === "classic" ? undefined : Math.floor(this.rng() * 1e6);
    const specs = this.mode === "classic" ? buildLevel(genIdx) : buildLevel(genIdx, seed);
    this.bricks = specs.map((s) => {
      const x = LEFT + s.col * (BRICK_W + GAP), y = TOP + s.row * (BRICK_H + GAP);
      return {
        x, y, w: BRICK_W, h: BRICK_H, baseX: x, type: s.type, hp: s.hp, maxHp: s.hp, color: s.color, shape: s.shape,
        moving: !!s.moving, dead: false, revealed: s.type !== "hidden", flash: 0, regenT: 0,
        regenLeft: s.type === "regen" ? 1 : 0, required: s.type !== "stone", hue: Math.random() * 360, born: s.row * 0.06 + Math.abs(s.col - 4) * 0.04,
      };
    });
    this.boss = null;
    if (isBossLevel(genIdx)) {
      const hp = 12 + this.worldIdx * 3 + this.settings.difficulty * 4;
      const kind = this.world.boss;
      this.boss = { kind, x: W / 2 - 40, y: 64, w: 80, h: 70, hp, maxHp: hp, vx: 40 + this.worldIdx * 3, attackT: 2.5, hitT: 0 };
      this.bricks.forEach((b) => (b.required = false));
      sfx("boss");
    }
    this.drops = []; this.coins = []; this.shots = []; this.hazards = []; this.parts = []; this.popups = [];
    this.effects = {}; this.rockets = 0; this.santa = null; this.santaT = 8 + this.rng() * 6;
    this.gnomes = [];
    const tops = this.bricks.filter((b) => b.type !== "hidden" && !this.bricks.some((o) => o !== b && Math.abs(o.x - b.x) < 2 && Math.abs(o.y + o.h + GAP - b.y) < 2));
    const n = Math.min(tops.length, (this.boss ? 1 : 2) + Math.floor(this.worldIdx / 2) + (idx % LEVELS_PER_WORLD));
    for (let i = 0; i < n; i++) {
      const b = tops.splice(Math.floor(this.rng() * tops.length), 1)[0];
      if (b) this.addGnome(b);
    }
    this.levelTime = 0; this.ended = false;
    this.bg = null;
    this.rings = []; this.clouds = Array.from({ length: 5 }, (_, i) => ({ x: Math.random() * W, y: 60 + i * 80, s: 0.6 + Math.random() * 0.8, v: 4 + Math.random() * 8 }));
    this.fx = Array.from({ length: this.settings.reduced ? 18 : 55 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random(), p: Math.random() * 6 }));
    this.resetBall();
    startMusic(this.world.notes, this.world.santa ? 0.2 : 0.16);
  }

  addGnome(b: Brick | null, x = 0, y = 0) {
    const golden = this.rng() < 0.06;
    const pool = [0, 0, 1, 2, 3, 4, 5].filter((t) => {
      const fx = this.world.fx;
      if (t === 4) return fx === "snow"; if (t === 5) return fx === "ember"; if (t === 3) return this.world.boss === "robot";
      return true;
    });
    const type = golden ? 6 : (pool[Math.floor(this.rng() * pool.length)] ?? 0);
    this.gnomes.push({ x: b ? b.x + b.w / 2 : x, y: b ? b.y : y, vx: 0, vy: 0, brick: b, state: b ? "sit" : "fall", t: this.rng() * 5, throwT: 3 + this.rng() * 5, type, bounces: 0, rot: 0 });
  }

  resetBall() {
    this.balls = [{ x: this.paddle.x, y: PADDLE_Y - 8, vx: 0, vy: 0, r: 6, stuck: true, off: 0, chill: 0, tiny: false, life: 0, trail: [] }];
    this.launchT = 3;
  }

  nextLevel() {
    this.wave++;
    this.loadLevel(this.levelIndex + 1);
    this.ended = false;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    stopMusic();
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
  }

  // ---------- input ----------
  bindInput() {
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
  }
  toGame(clientX: number) {
    const r = this.canvas.getBoundingClientRect();
    return ((clientX - r.left) / r.width) * W;
  }
  onDown = (e: PointerEvent) => {
    this.pointer = { id: e.pointerId, lastX: e.clientX, startX: e.clientX, startY: e.clientY, moved: 0, type: e.pointerType };
    if (e.pointerType === "mouse") this.paddle.target = this.toGame(e.clientX);
  };
  onMove = (e: PointerEvent) => {
    const rev = this.effects["reverse"] ? -1 : 1;
    if (e.pointerType === "mouse" && this.pointer.id === -1) {
      const gx = this.toGame(e.clientX);
      this.paddle.target = rev > 0 ? gx : W - gx;
      return;
    }
    if (e.pointerId !== this.pointer.id) return;
    const dx = e.clientX - this.pointer.lastX;
    this.pointer.lastX = e.clientX;
    this.pointer.moved += Math.abs(dx);
    const r = this.canvas.getBoundingClientRect();
    this.paddle.target += (dx / r.width) * W * this.settings.sensitivity * 1.5 * rev;
    this.paddle.target = Math.max(0, Math.min(W, this.paddle.target));
  };
  onUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointer.id) return;
    if (this.pointer.moved < 12) this.release();
    this.pointer.id = -1;
  };
  onKey = (e: KeyboardEvent) => {
    this.keys.add(e.key);
    if (e.key === " " || e.key === "ArrowUp") { this.release(); e.preventDefault(); }
  };
  onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key);

  release() {
    if (this.paused || this.ended) return;
    let any = false;
    for (const b of this.balls) if (b.stuck) {
      b.stuck = false; any = true;
      const a = (b.off / (this.paddle.w / 2)) * 0.9 + (b.off === 0 ? (this.rng() - 0.5) * 0.4 : 0);
      b.vx = Math.sin(a); b.vy = -Math.cos(a);
    }
    if (any) sfx("launch");
    if (this.rockets > 0 && !any) this.fireRocket();
  }

  // ---------- helpers ----------
  pop(x: number, y: number, text: string, color = "#fff") { this.popups.push({ x, y, text, life: 1, color }); }
  burst(x: number, y: number, color: string, n: number, speed = 120, g = 300) {
    if (this.settings.reduced) n = Math.ceil(n / 2);
    if (this.parts.length > 450) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6 + Math.random() * 0.5, max: 1.1, color, size: 1.5 + Math.random() * 3.5, g, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, shard: i % 2 === 0 });
    }
  }
  addScore(n: number, x?: number, y?: number) {
    const m = (this.effects["mult"] ? 2 : 1) * (this.effects["triple"] ? 3 : 1);
    this.score = Math.max(0, this.score + n * m);
    if (this.score > this.best) this.best = this.score;
    if (x !== undefined && n * m >= 50) this.pop(x, y!, `+${n * m}`, "#ffe14f");
  }
  doShake(n: number) { if (this.settings.shake) this.shake = Math.max(this.shake, n); }
  ballSpeed(b: Ball) {
    const diff = [0.82, 1, 1.18][this.settings.difficulty] ?? 1;
    const ramp = Math.min(1.35, 1 + this.levelTime / 240);
    let s = BASE_SPEED * diff * ramp;
    if (this.effects["slow"]) s *= 0.62;
    if (this.effects["fast"]) s *= 1.35;
    if (b.chill > 0) s *= 0.6;
    return s;
  }
  speedFactor() { return this.balls[0] ? this.ballSpeed(this.balls[0]) / BASE_SPEED : 1; }

  spawnDrop(x: number, y: number, p?: PowerDef) {
    if (this.drops.length > 6) return;
    this.drops.push({ x, y, vy: 70 + this.rng() * 30, p: p ?? randomPower(this.rng), spin: 0 });
  }

  // ---------- bricks ----------
  explosionQ: { x: number; y: number; r: number }[] = [];

  hitBrick(b: Brick, dmg: number, fromBall = true) {
    if (b.dead) return;
    if (!b.revealed) { b.revealed = true; b.flash = 0.3; sfx("glass"); this.burst(b.x + b.w / 2, b.y + b.h / 2, "#ffffff", 8); return; }
    if (b.type === "stone") { b.flash = 0.15; sfx("metal"); return; }
    if (b.type === "metal" && dmg < 2 && fromBall && !this.effects["super"]) dmg = 1;
    b.hp -= dmg;
    b.flash = 0.15;
    if (b.hp > 0) {
      sfx(b.type === "metal" ? "metal" : "tough");
      this.burst(b.x + b.w / 2, b.y + b.h / 2, b.color, 4, 60);
      return;
    }
    b.dead = true;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    this.addScore(10 * b.maxHp + (b.type === "crystal" ? 90 : 0), cx, cy);
    this.burst(cx, cy, b.type === "rainbow" ? `hsl(${b.hue},100%,60%)` : b.color, b.type === "glass" ? 22 : 14);
    this.rings.push({ x: cx, y: cy, r: 3, max: 24, life: 0.7, color: b.type === "rainbow" ? `hsl(${b.hue},100%,70%)` : b.color });
    switch (b.type) {
      case "explosive": this.explosionQ.push({ x: cx, y: cy, r: 50 }); break;
      case "glass": sfx("glass"); break;
      case "mystery": this.spawnDrop(cx, cy, randomPower(this.rng, 0.6)); break;
      case "rainbow": this.applyPower(POWER_BY_ID[["fire", "explode", "multi", "laser", "big", "electric"][Math.floor(this.rng() * 6)] ?? "fire"]!, cx, cy); break;
      case "fire": this.burst(cx, cy, "#ffb01f", 12, 160, -60); if (this.rng() < 0.35) this.spawnDrop(cx, cy, POWER_BY_ID["fire"]); break;
      case "crystal": for (let i = 0; i < 3; i++) this.coins.push({ x: cx, y: cy, vx: (this.rng() - 0.5) * 80, vy: -60 - this.rng() * 60 }); sfx("coin"); break;
      case "bonus": for (let i = 0; i < 6; i++) this.coins.push({ x: cx, y: cy, vx: (this.rng() - 0.5) * 140, vy: -80 - this.rng() * 80 }); sfx("coin"); break;
      case "regen": if (b.regenLeft > 0) { b.regenLeft--; b.regenT = 7; } sfx("brick"); break;
      default: sfx("brick");
    }
    if (b.type !== "mystery" && b.type !== "rainbow" && this.rng() < 0.18) this.spawnDrop(cx, cy);
    // gnomes standing here fall
    for (const g of this.gnomes) if (g.brick === b) { g.brick = null; g.state = "fall"; g.vy = -80; g.vx = (this.rng() - 0.5) * 40; sfx("gnomeFall"); }
  }

  processExplosions() {
    let guard = 0;
    while (this.explosionQ.length && guard++ < 60) {
      const e = this.explosionQ.shift()!;
      sfx("explode"); this.doShake(6);
      this.rings.push({ x: e.x, y: e.y, r: 4, max: e.r * 1.3, life: 1, color: "#ffd23f" });
      this.rings.push({ x: e.x, y: e.y, r: 4, max: e.r * 2.1, life: 0.8, color: "#ffffff" });
      this.burst(e.x, e.y, "#ffb01f", 26, 220, 100);
      this.burst(e.x, e.y, "#ff4f4f", 12, 140, 100);
      for (const b of this.bricks) {
        if (b.dead) continue;
        const dx = b.x + b.w / 2 - e.x, dy = b.y + b.h / 2 - e.y;
        if (dx * dx + dy * dy < e.r * e.r) { if (!b.revealed) b.revealed = true; this.hitBrick(b, 2, false); }
      }
      for (const g of this.gnomes) if (g.state !== "fall" && Math.hypot(g.x - e.x, g.y - e.y) < e.r) { g.brick = null; g.state = "fall"; g.vy = -120; }
      if (this.boss && Math.hypot(this.boss.x + this.boss.w / 2 - e.x, this.boss.y + this.boss.h / 2 - e.y) < e.r + 40) this.damageBoss(1);
    }
  }

  // ---------- powers ----------
  applyPower(p: PowerDef, x: number, y: number) {
    this.pop(x, y - 10, p.name, p.good ? "#7dffb0" : "#ff7a9c");
    sfx(p.good ? "good" : "bad");
    this.rings.push({ x, y, r: 6, max: 64, life: 1, color: p.good ? "#7dffb0" : "#ff3d6e" });
    this.burst(x, y, p.good ? "#7dffb0" : "#ff3d6e", 12, 140, 60);
    this.doShake(p.good ? 1.5 : 3);
    const opposite: Record<string, string> = { long: "shrink", shrink: "long", slow: "fast", fast: "slow" };
    const opp = opposite[p.id]; if (opp) delete this.effects[opp];
    if (p.dur) {
      // negatives never stack beyond their base duration
      this.effects[p.id] = p.good ? Math.min((this.effects[p.id] ?? 0) + p.dur, p.dur * 1.5) : p.dur;
      // cap simultaneous negatives at 2
      const negs = Object.keys(this.effects).filter((k) => !POWER_BY_ID[k]?.good);
      if (negs.length > 2) delete this.effects[negs.find((k) => k !== p.id)!];
    }
    switch (p.id) {
      case "multi": {
        const add: Ball[] = [];
        for (const b of this.balls) {
          if (b.stuck) continue;
          for (const da of [-0.4, 0.4]) {
            const a = Math.atan2(b.vy, b.vx) + da;
            add.push({ ...b, vx: Math.cos(a), vy: Math.sin(a), trail: [] });
          }
        }
        this.balls.push(...add.slice(0, 30 - this.balls.length));
        if (!add.length) this.release();
        break;
      }
      case "burst":
        for (let i = 0; i < 10 && this.balls.length < 40; i++) {
          const a = -Math.PI / 2 + (i - 4.5) * 0.14;
          this.balls.push({ x: this.paddle.x, y: PADDLE_Y - 10, vx: Math.cos(a), vy: Math.sin(a), r: 4, stuck: false, off: 0, chill: 0, tiny: true, life: 0, trail: [] });
        }
        break;
      case "life": this.lives = Math.min(this.lives + 1, 9); sfx("life"); break;
      case "rocket": this.rockets = Math.min(this.rockets + 3, 6); break;
      case "rainbow": this.applyPower(POWER_BY_ID[["fire", "explode", "super", "big"][Math.floor(this.rng() * 4)] ?? "fire"]!, x, y + 14); break;
      case "coins": for (let i = 0; i < 18; i++) this.coins.push({ x: 20 + this.rng() * (W - 40), y: 40 - this.rng() * 200, vx: 0, vy: 40 }); break;
      case "lightning": {
        const alive = this.bricks.filter((b) => !b.dead && b.type !== "stone");
        for (let i = 0; i < 6 && alive.length; i++) {
          const b = alive.splice(Math.floor(this.rng() * alive.length), 1)[0]!;
          const bx = b.x + b.w / 2, by = b.y + b.h / 2;
          const pts = [{ x: bx + (this.rng() - 0.5) * 40, y: 44 }];
          for (let k = 1; k < 5; k++) pts.push({ x: bx + (this.rng() - 0.5) * 20, y: 44 + ((by - 44) * k) / 5 });
          pts.push({ x: bx, y: by });
          this.bolts.push({ pts, life: 0.35 });
          this.hitBrick(b, 2, false);
        }
        sfx("zap"); this.doShake(4);
        break;
      }
      case "meteor": {
        const alive = this.bricks.filter((b) => !b.dead);
        for (let i = 0; i < 5 && alive.length; i++) {
          const b = alive[Math.floor(this.rng() * alive.length)]!;
          this.explosionQ.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: 42 });
        }
        break;
      }
      case "grow": {
        const deadB = this.bricks.filter((b) => b.dead && b.regenT <= 0 && b.required);
        for (let i = 0; i < 4 && deadB.length; i++) {
          const b = deadB.splice(Math.floor(this.rng() * deadB.length), 1)[0]!;
          b.dead = false; b.hp = 1; b.flash = 0.5; b.born = this.levelTime;
          this.burst(b.x + b.w / 2, b.y + b.h / 2, "#9dff5c", 6, 40, 0);
        }
        break;
      }
      case "wind": this.windDir = this.rng() < 0.5 ? -1 : 1; break;
      case "pulse": for (const h of this.hazards) this.burst(h.x, h.y, "#9effef", 6); this.hazards = []; break;
      case "drain": {
        const goods = Object.keys(this.effects).filter((k) => POWER_BY_ID[k]?.good);
        if (goods.length) delete this.effects[goods[Math.floor(this.rng() * goods.length)]!];
        break;
      }
      case "penalty": this.score = Math.max(0, this.score - 100); break;
      case "fragile": delete this.effects["shield"]; break;
      case "goldrush": {
        for (let i = 0; i < 40; i++) this.coins.push({ x: 20 + this.rng() * (W - 40), y: 40 - this.rng() * 320, vx: (this.rng() - 0.5) * 60, vy: 40 });
        this.effects["coinmag"] = Math.max(this.effects["coinmag"] ?? 0, 12);
        sfx("coin");
        break;
      }
      case "echo": {
        const add: Ball[] = [];
        for (const b of this.balls) {
          if (b.stuck) continue;
          for (const da of [-0.55, 0, 0.55]) {
            if (da === 0 && this.balls.length + add.length > 0) continue;
            const a = Math.atan2(b.vy, b.vx) + da;
            add.push({ ...b, vx: Math.cos(a), vy: Math.sin(a), trail: [] });
          }
        }
        this.balls.push(...add.slice(0, 30 - this.balls.length));
        if (!add.length) this.release();
        break;
      }
      case "coinleak": {
        const lost = Math.min(this.coinsCollected, 10);
        this.coinsCollected -= lost;
        this.score = Math.max(0, this.score - 100);
        this.pop(x, y - 24, `-${lost} 🪙`, "#ff7a9c");
        break;
      }
    }
  }

  fireRocket() {
    if (this.rockets <= 0 || this.effects["jam"]) return;
    this.rockets--;
    this.shots.push({ x: this.paddle.x, y: PADDLE_Y - 10, vx: 0, vy: -360, kind: "rocket" });
    sfx("launch");
  }

  damageBoss(n: number) {
    const bs = this.boss; if (!bs || bs.hp <= 0) return;
    bs.hp -= n; bs.hitT = 0.2; sfx("bossHit"); this.doShake(4);
    this.burst(bs.x + bs.w / 2, bs.y + bs.h / 2, "#fff", 8);
    this.addScore(40);
    if (bs.hp <= 0) {
      this.addScore(1500, bs.x + bs.w / 2, bs.y);
      for (let i = 0; i < 4; i++) this.explosionQ.push({ x: bs.x + this.rng() * bs.w, y: bs.y + this.rng() * bs.h, r: 30 });
      for (let i = 0; i < 12; i++) this.coins.push({ x: bs.x + bs.w / 2, y: bs.y + bs.h / 2, vx: (this.rng() - 0.5) * 200, vy: -100 - this.rng() * 100 });
    } else if (bs.hp < bs.maxHp * 0.5 && this.gnomes.length < 6 && this.rng() < 0.25) {
      this.addGnome(null, bs.x + bs.w / 2, bs.y + bs.h);
    }
  }

  // ---------- loop ----------
  loop = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    if (!this.paused && !this.ended) this.update(dt);
    this.render();
    if (!this.ready) { this.ready = true; this.canvas.parentElement?.setAttribute("data-scene-ready", "1"); }
    this.raf = requestAnimationFrame(this.loop);
  };

  update(dt: number) {
    this.time += dt; this.levelTime += dt;
    if (this.mode === "time") { this.timeLeft -= dt; if (this.timeLeft <= 0) { this.timeLeft = 0; return this.gameOver(); } }
    for (const k in this.effects) { const v = (this.effects[k] ?? 0) - dt; if (v <= 0) delete this.effects[k]; else this.effects[k] = v; }
    this.shake = Math.max(0, this.shake - dt * 20);
    const frozen = !!this.effects["freeze"];

    // paddle
    const pd = this.paddle;
    pd.w += ((this.effects["giant"] ? 132 : this.effects["long"] ? 100 : this.effects["shrink"] ? 42 : 66) - pd.w) * Math.min(1, dt * 8);
    const rev = this.effects["reverse"] ? -1 : 1;
    if (this.keys.has("ArrowLeft") || this.keys.has("a")) pd.target -= 420 * dt * rev;
    if (this.keys.has("ArrowRight") || this.keys.has("d")) pd.target += 420 * dt * rev;
    if (this.effects["auto"]) { const lb = this.balls.reduce<Ball | null>((m, b) => (!m || b.y > m.y ? b : m), null); if (lb) pd.target = lb.x; }
    pd.target = Math.max(pd.w / 2, Math.min(W - pd.w / 2, pd.target));
    if (Math.abs(pd.target - pd.x) > 4 && this.rng() < 0.5 && !this.settings.reduced && this.parts.length < 400)
      this.parts.push({ x: pd.x + (this.rng() - 0.5) * pd.w, y: PADDLE_Y + 12, vx: (pd.x - pd.target) * 0.5, vy: 20, life: 0.4, max: 0.5, color: "#fff3a0", size: 2, g: 0, rot: 0, vr: 0, shard: false });
    const maxV = (this.effects["slowpad"] || pd.dazed > 0 ? 360 : 2400) * dt;
    pd.x += Math.max(-maxV, Math.min(maxV, pd.target - pd.x));
    pd.x = Math.max(pd.w / 2, Math.min(W - pd.w / 2, pd.x));
    if (this.effects["wobble"]) pd.x = Math.max(pd.w / 2, Math.min(W - pd.w / 2, pd.x + Math.sin(this.time * 7) * 26 * dt));
    pd.dazed -= dt;

    // auto weapons
    this.shotT -= dt;
    if (this.shotT <= 0 && !this.effects["jam"]) {
      if (this.effects["laser"]) { this.shots.push({ x: pd.x - pd.w / 2 + 6, y: PADDLE_Y, vx: 0, vy: -520, kind: "laser" }, { x: pd.x + pd.w / 2 - 6, y: PADDLE_Y, vx: 0, vy: -520, kind: "laser" }); sfx("laser"); this.shotT = 0.38; }
      else if (this.effects["electric"]) { this.shots.push({ x: pd.x, y: PADDLE_Y, vx: 0, vy: -480, kind: "bolt" }); sfx("zap"); this.shotT = 0.6; }
      else if (this.effects["scatter"]) { for (const a of [-0.35, -0.17, 0, 0.17, 0.35]) this.shots.push({ x: pd.x, y: PADDLE_Y, vx: Math.sin(a) * 420, vy: -Math.cos(a) * 420, kind: "pellet" }); sfx("laser"); this.shotT = 0.7; }
      if (this.effects["laser"] || this.effects["electric"] || this.effects["scatter"]) this.shotT /= this.effects["super"] ? 1.5 : 1;
    }

    // moving bricks + regen
    for (const b of this.bricks) {
      b.flash = Math.max(0, b.flash - dt); b.hue = (b.hue + dt * 120) % 360;
      if (b.moving && !frozen) b.x = b.baseX + Math.sin(this.levelTime * 0.9) * 8;
      if (b.dead && b.regenT > 0) {
        b.regenT -= dt;
        const blocked = this.balls.some((bl) => bl.x > b.x - 8 && bl.x < b.x + b.w + 8 && bl.y > b.y - 8 && bl.y < b.y + b.h + 8);
        if (b.regenT <= 0 && !blocked) { b.dead = false; b.hp = b.maxHp; b.flash = 0.5; b.born = this.levelTime; this.burst(b.x + b.w / 2, b.y + b.h / 2, "#9dff5c", 8, 40, 0); }
        else if (b.regenT <= 0) b.regenT = 0.5;
      }
    }

    this.updateBalls(dt);
    this.processExplosions();
    this.updateShots(dt);
    this.updateGnomes(dt, frozen);
    this.updateSanta(dt);
    this.updateBoss(dt);
    this.updateFalling(dt);

    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt; }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const p of this.popups) { p.y -= 30 * dt; p.life -= dt * 0.9; }
    this.popups = this.popups.filter((p) => p.life > 0);
    for (const r of this.rings) { r.life -= dt * 2.2; r.r += (r.max - r.r) * Math.min(1, dt * 10); }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const cl of this.clouds) { cl.x += cl.v * dt; if (cl.x > W + 80) cl.x = -80; }
    for (const p of this.parts) p.rot += p.vr * dt;
    for (const b of this.bolts) b.life -= dt;
    this.bolts = this.bolts.filter((b) => b.life > 0);

    // win check
    const done = this.boss ? this.boss.hp <= 0 : !this.bricks.some((b) => b.required && (!b.dead || b.regenT > 0));
    if (done && !this.ended) {
      if (this.boss && this.explosionQ.length) return;
      this.addScore(Math.max(0, Math.round(500 - this.levelTime * 3)));
      if (this.mode === "time") { this.timeLeft += 20; this.pop(W / 2, H / 2, "+20s!", "#7dffb0"); this.wave++; this.loadLevel(this.levelIndex + 1 + Math.floor(this.rng() * 3)); return; }
      this.ended = true; sfx("win"); stopMusic();
      this.onEvent({ type: "complete", score: this.score, levelIndex: this.levelIndex });
    }
  }

  updateBalls(dt: number) {
    const pd = this.paddle;
    this.launchT -= dt;
    if (this.launchT <= 0 && this.balls.some((b) => b.stuck) && this.balls.length === 1 && !this.effects["magnet"]) this.release();
    for (const b of this.balls) {
      b.r = b.tiny ? 4 : this.effects["smallballs"] ? 3 : this.effects["big"] ? 9 : 6;
      b.chill = Math.max(0, b.chill - dt);
      if (b.stuck) { b.x = pd.x + b.off; b.y = PADDLE_Y - b.r - 1; b.trail = []; continue; }
      const sp = this.ballSpeed(b);
      // normalize direction & enforce min vertical angle
      let m = Math.hypot(b.vx, b.vy) || 1; b.vx /= m; b.vy /= m;
      if (Math.abs(b.vy) < 0.28) { b.vy = 0.28 * (b.vy < 0 ? -1 : 1); m = Math.hypot(b.vx, b.vy); b.vx /= m; b.vy /= m; }
      if (this.effects["homing"] && b.vy < 0) {
        let best: Brick | null = null, bd = 1e9;
        for (const br of this.bricks) { if (br.dead || br.type === "stone") continue; const d = Math.hypot(br.x + br.w / 2 - b.x, br.y - b.y); if (d < bd) { bd = d; best = br; } }
        if (best) b.vx += Math.sign(best.x + best.w / 2 - b.x) * dt * 1.4;
      }
      if (this.effects["zigzag"]) b.vx += Math.sin(this.time * 9) * dt * 3;
      if (this.effects["wind"]) b.vx += this.windDir * dt * 0.9;
      m = Math.hypot(b.vx, b.vy) || 1; b.vx /= m; b.vy /= m;
      const dist = sp * dt;
      const steps = Math.ceil(dist / 3);
      for (let s = 0; s < steps; s++) {
        b.x += (b.vx * dist) / steps; b.y += (b.vy * dist) / steps;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); sfx("wall"); }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); sfx("wall"); }
        if (b.y < 44 + b.r) { b.y = 44 + b.r; b.vy = Math.abs(b.vy); sfx("wall"); }
        // paddle
        if (b.vy > 0 && b.y + b.r >= PADDLE_Y - 2 && b.y - b.r < PADDLE_Y + 10 && b.x > pd.x - pd.w / 2 - b.r && b.x < pd.x + pd.w / 2 + b.r) {
          const off = Math.max(-1, Math.min(1, (b.x - pd.x) / (pd.w / 2)));
          if (this.effects["magnet"] && !b.tiny) { b.stuck = true; b.off = b.x - pd.x; this.launchT = 99; sfx("paddle"); break; }
          const a = off * 1.1;
          b.vx = Math.sin(a); b.vy = -Math.cos(a); b.y = PADDLE_Y - 2 - b.r;
          sfx("paddle"); this.burst(b.x, PADDLE_Y, "#ffffff", 3, 50);
        }
        // shield
        if (this.effects["shield"] && b.vy > 0 && b.y + b.r > PADDLE_Y + 22) {
          b.vy = -Math.abs(b.vy); b.y = PADDLE_Y + 22 - b.r; sfx("metal");
        }
        // orb shield bubble
        if (this.effects["orb"] && b.vy > 0) {
          const odx = b.x - pd.x, ody = b.y - (PADDLE_Y - 6);
          const od = Math.hypot(odx, ody), orad = pd.w / 2 + 26;
          if (od < orad + b.r && od > orad - 14) {
            const nx = odx / (od || 1), ny = ody / (od || 1);
            const dot = b.vx * nx + b.vy * ny;
            b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
            if (b.vy > -0.25) b.vy = -0.25;
            b.x = pd.x + nx * (orad + b.r); b.y = PADDLE_Y - 6 + ny * (orad + b.r);
            sfx("metal"); this.burst(b.x, b.y, "#b98bff", 4, 60);
          }
        }
        // bricks
        let hit = false;
        for (const br of this.bricks) {
          if (br.dead) continue;
          const nx = Math.max(br.x, Math.min(b.x, br.x + br.w)), ny = Math.max(br.y, Math.min(b.y, br.y + br.h));
          const dx = b.x - nx, dy = b.y - ny;
          if (dx * dx + dy * dy > b.r * b.r) continue;
          const ghost = !!this.effects["ghost"];
          const fire = ghost || (this.effects["fire"] && br.type !== "stone" && br.type !== "metal" && br.revealed);
          if (!hit && !fire) {
            const ox = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
            const oy = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
            if (ox < oy) { b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); b.x += b.vx * ox; }
            else { b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); b.y += b.vy * oy; }
            hit = true;
          }
          if (br.type === "ice" && br.revealed) b.chill = 0.6;
          if (ghost && br.type === "stone") continue;
          this.hitBrick(br, fire ? (ghost ? 4 : 3) : this.effects["super"] ? 2 : 1);
          if (this.effects["explode"]) this.explosionQ.push({ x: b.x, y: b.y, r: 34 });
          if (hit) break;
        }
        // gnomes sitting
        for (const g of this.gnomes) {
          if (g.state === "fall" || g.state === "run") continue;
          if (Math.abs(b.x - g.x) < 7 + b.r && b.y > g.y - 24 - b.r && b.y < g.y + b.r) {
            g.brick = null; g.state = "fall"; g.vy = -60; g.vx = b.vx * 40; this.addScore(25); sfx("gnomeFall");
          }
        }
        // boss
        const bs = this.boss;
        if (bs && bs.hp > 0 && b.x > bs.x - b.r && b.x < bs.x + bs.w + b.r && b.y > bs.y - b.r && b.y < bs.y + bs.h + b.r) {
          b.vy = b.y < bs.y + bs.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
          b.y = b.vy > 0 ? bs.y + bs.h + b.r : bs.y - b.r;
          this.damageBoss(this.effects["fire"] ? 2 : 1);
        }
        // santa
        const sa = this.santa;
        if (sa && Math.abs(b.x - sa.x) < 18 && Math.abs(b.y - sa.y) < 18) {
          b.vy = Math.abs(b.vy); sfx("santa");
          for (let i = 0; i < 3; i++) this.spawnDrop(sa.x + (i - 1) * 16, sa.y, randomPower(this.rng, 0.85));
          this.addScore(300, sa.x, sa.y); this.santa = null; this.santaT = 18;
          break;
        }
      }
      if (!this.settings.reduced || this.time % 0.1 < dt) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 14) b.trail.shift(); }
      if (b.y > H + 20) b.life = -1;
    }
    const before = this.balls.length;
    this.balls = this.balls.filter((b) => b.life >= 0);
    if (before > 0 && this.balls.length === 0) this.loseLife();
  }

  loseLife() {
    this.lives--;
    sfx("lose"); this.doShake(8);
    for (const k of Object.keys(this.effects)) delete this.effects[k];
    this.hazards = [];
    if (this.lives <= 0) return this.gameOver();
    this.pop(W / 2, H / 2, "Ouch!", "#ff7a9c");
    this.resetBall();
  }
  gameOver() {
    if (this.ended) return;
    this.ended = true; stopMusic();
    this.onEvent({ type: "over", score: this.score, levelIndex: this.levelIndex });
  }

  updateShots(dt: number) {
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y < 40 || s.x < 0 || s.x > W) { s.y = -999; continue; }
      const bs = this.boss;
      if (bs && bs.hp > 0 && s.x > bs.x && s.x < bs.x + bs.w && s.y > bs.y && s.y < bs.y + bs.h) {
        if (s.kind === "rocket") this.explosionQ.push({ x: s.x, y: s.y, r: 60 }); else this.damageBoss(s.kind === "pellet" ? 0.34 : 0.5);
        s.y = -999; continue;
      }
      for (const b of this.bricks) {
        if (b.dead || s.x < b.x || s.x > b.x + b.w || s.y < b.y || s.y > b.y + b.h) continue;
        if (s.kind === "rocket") this.explosionQ.push({ x: s.x, y: s.y, r: 60 });
        else this.hitBrick(b, 1, false);
        if (s.kind === "bolt") {
          const pts = [{ x: s.x, y: s.y }];
          const near = this.bricks.filter((o) => !o.dead && o !== b && Math.hypot(o.x - b.x, o.y - b.y) < 70).slice(0, 2);
          for (const o of near) { pts.push({ x: o.x + o.w / 2, y: o.y + o.h / 2 }); this.hitBrick(o, 1, false); }
          this.bolts.push({ pts, life: 0.2 });
        }
        s.y = -999; break;
      }
    }
    this.shots = this.shots.filter((s) => s.y > -900);
  }

  updateGnomes(dt: number, frozen: boolean) {
    const pd = this.paddle;
    const maxHaz = this.effects["angry"] ? 6 : 3;
    for (const g of this.gnomes) {
      g.t += dt;
      if (g.brick) { g.x = g.brick.x + g.brick.w / 2; g.y = g.brick.y; }
      if (g.state === "sit" && !frozen) {
        g.throwT -= dt * (this.effects["angry"] ? 2.5 : 1) * (1 + this.worldIdx * 0.05);
        if (g.throwT <= 0 && this.hazards.length < maxHaz && this.levelTime > 2) { g.state = "windup"; g.throwT = 0.6; }
      } else if (g.state === "windup") {
        g.throwT -= dt;
        if (g.throwT <= 0) {
          const tt = (PADDLE_Y - g.y) / 150;
          this.hazards.push({ x: g.x, y: g.y - 14, vx: (pd.x - g.x) / tt * 0.7, vy: 60, kind: this.world.fx === "snow" ? "snow" : "pot", rot: 0 });
          sfx("throw"); g.state = "sit"; g.throwT = 4 + this.rng() * 5;
        }
      } else if (g.state === "fall") {
        g.vy += 420 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.rot += dt * 6;
        if (g.x < 8) { g.x = 8; g.vx = Math.abs(g.vx); } if (g.x > W - 8) { g.x = W - 8; g.vx = -Math.abs(g.vx); }
        if (g.vy > 0 && g.y >= PADDLE_Y && g.y < PADDLE_Y + 14 && Math.abs(g.x - pd.x) < pd.w / 2 + 6) {
          g.bounces++; g.y = PADDLE_Y; g.vy = -330; g.vx = (g.x - pd.x) * 3 + (this.rng() - 0.5) * 30;
          const pts = GNOME_TYPES[g.type]!.pts * g.bounces;
          this.addScore(pts, g.x, g.y - 20); sfx("gnomeBounce");
          this.burst(g.x, PADDLE_Y, "#ffe14f", 6, 80);
          if (g.bounces === 3) { this.spawnDrop(g.x, g.y - 30, randomPower(this.rng, 0.9)); g.state = "run"; g.vy = -380; }
        }
        if (g.y > H + 30) g.t = -999;
      } else if (g.state === "run") {
        g.vy += 300 * dt; g.y += g.vy * dt; g.x += g.vx * dt; g.rot += dt * 10;
        if (g.y > H + 30 || g.y < -40) g.t = -999;
      }
    }
    this.gnomes = this.gnomes.filter((g) => g.t > -900);
  }

  updateSanta(dt: number) {
    if (!this.santa) {
      this.santaT -= dt * (this.world.santa ? 1 : 0.25);
      if (this.santaT <= 0 && !this.boss) {
        const dir = this.rng() < 0.5 ? 1 : -1;
        this.santa = { x: dir > 0 ? -20 : W + 20, y: 54, dir, throwT: 1.5, hp: 1, t: 0 };
        sfx("santa");
      }
      return;
    }
    const s = this.santa;
    s.t += dt; s.x += s.dir * 45 * dt; s.y = 54 + Math.sin(s.t * 3) * 3;
    s.throwT -= dt;
    if (s.throwT <= 0) {
      if (this.rng() < 0.5) { this.spawnDrop(s.x, s.y + 10, randomPower(this.rng, 0.75)); sfx("gift"); }
      else if (this.hazards.length < 4) { this.hazards.push({ x: s.x, y: s.y + 10, vx: (this.paddle.x - s.x) * 0.15, vy: 80, kind: "snow", rot: 0 }); sfx("throw"); }
      s.throwT = 1.8;
    }
    if (s.x < -40 || s.x > W + 40) { this.santa = null; this.santaT = 20 + this.rng() * 10; }
  }

  updateBoss(dt: number) {
    const b = this.boss; if (!b || b.hp <= 0) return;
    const phase = b.hp < b.maxHp / 3 ? 3 : b.hp < (b.maxHp * 2) / 3 ? 2 : 1;
    b.hitT = Math.max(0, b.hitT - dt);
    if (!this.effects["freeze"]) b.x += b.vx * (0.8 + phase * 0.3) * dt;
    if (b.x < 6) { b.x = 6; b.vx = Math.abs(b.vx); } if (b.x + b.w > W - 6) { b.x = W - 6 - b.w; b.vx = -Math.abs(b.vx); }
    b.attackT -= dt;
    if (b.attackT <= 0 && !this.effects["freeze"]) {
      const cx = b.x + b.w / 2, cy = b.y + b.h;
      const n = phase;
      for (let i = 0; i < n && this.hazards.length < 7; i++) {
        const tx = this.paddle.x + (i - (n - 1) / 2) * 60;
        this.hazards.push({ x: cx, y: cy, vx: (tx - cx) / 3.2, vy: 110, kind: b.kind === "santa" ? "snow" : "pot", rot: 0 });
      }
      if (b.kind === "santa" && this.rng() < 0.5) this.spawnDrop(cx, cy, randomPower(this.rng, 0.7));
      sfx("throw");
      b.attackT = 3.2 - phase * 0.5;
    }
  }

  updateFalling(dt: number) {
    const pd = this.paddle;
    const onPaddle = (x: number, y: number, pad = 6) => y > PADDLE_Y - 8 && y < PADDLE_Y + 14 && Math.abs(x - pd.x) < pd.w / 2 + pad;
    for (const d of this.drops) {
      d.y += d.vy * dt; d.spin += dt;
      if (this.effects["coinmag"] && d.p.good) d.x += Math.sign(pd.x - d.x) * Math.min(Math.abs(pd.x - d.x), 120 * dt);
      if (this.effects["puller"] && !d.p.good) d.x += Math.sign(pd.x - d.x) * Math.min(Math.abs(pd.x - d.x), 140 * dt);
      if (!this.settings.reduced && this.rng() < 0.3 && this.parts.length < 400)
        this.parts.push({ x: d.x + (this.rng() - 0.5) * 10, y: d.y - 8, vx: 0, vy: -20, life: 0.35, max: 0.35, color: d.p.good ? "#7dffb0" : "#ff3d6e", size: 1.5, g: 0, rot: 0, vr: 0, shard: false });
      if (onPaddle(d.x, d.y)) { this.applyPower(d.p, d.x, PADDLE_Y - 20); d.y = H + 99; }
    }
    this.drops = this.drops.filter((d) => d.y < H + 20);
    for (const c of this.coins) {
      { const dx = pd.x - c.x; const mag = this.effects["coinmag"]; if (mag || c.y > PADDLE_Y - 120) c.vx += Math.sign(dx) * (mag ? 600 : 200) * dt; }
      c.vy += 200 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      if (onPaddle(c.x, c.y, 10)) {
        this.addScore(25); sfx("coin"); c.y = H + 99;
        this.coinsCollected++;
        this.pop(c.x, PADDLE_Y - 18, "+1 🪙", "#ffd23f");
        this.burst(c.x, PADDLE_Y, "#ffd23f", 5, 70, 100);
        if (this.coinsCollected % 25 === 0) {
          const bonus = randomPower(this.rng, 1);
          this.applyPower(bonus, c.x, PADDLE_Y - 40);
          this.pop(W / 2, H / 2 - 60, "🪙 COIN BONUS!", "#ffd23f");
          this.rings.push({ x: c.x, y: PADDLE_Y, r: 8, max: 110, life: 1, color: "#ffd23f" });
          this.doShake(3);
        }
      }
    }
    this.coins = this.coins.filter((c) => c.y < H + 20);
    for (const h of this.hazards) {
      h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 60 * dt; h.rot += dt * 5;
      if (this.effects["puller"]) h.x += Math.sign(pd.x - h.x) * Math.min(Math.abs(pd.x - h.x), 70 * dt);
      if (onPaddle(h.x, h.y, 2)) {
        h.y = H + 99;
        this.burst(h.x, PADDLE_Y, h.kind === "pot" ? "#c2542d" : "#ffffff", 10, 100);
        if (this.effects["shield"]) { sfx("metal"); continue; }
        pd.dazed = 0.9; this.score = Math.max(0, this.score - 25); this.pop(h.x, PADDLE_Y - 24, "Bonk! -25", "#ff7a9c"); sfx("bad"); this.doShake(4);
      }
    }
    this.hazards = this.hazards.filter((h) => h.y < H + 20);
  }

  // ---------- rendering ----------
  buildBg() {
    const cv = document.createElement("canvas");
    cv.width = this.canvas.width; cv.height = this.canvas.height;
    const c = cv.getContext("2d")!;
    const k = this.canvas.width / W;
    c.scale(k, k);
    const wd = this.world;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, wd.sky[0]); g.addColorStop(0.55, wd.sky[1]); g.addColorStop(1, wd.sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // glow orb
    const og = c.createRadialGradient(280, 140, 4, 280, 140, 120);
    og.addColorStop(0, "rgba(255,255,255,0.55)"); og.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = og; c.fillRect(0, 0, W, H);
    // hills
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = wd.hills[layer]!;
      c.globalAlpha = layer === 0 ? 0.55 : 0.85;
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) c.lineTo(x, 470 + layer * 50 + Math.sin(x / (50 + layer * 30) + this.worldIdx) * (22 - layer * 6));
      c.lineTo(W, H); c.closePath(); c.fill();
    }
    // darken play area slightly for clarity
    c.fillStyle = "rgba(5,8,25,0.28)"; c.fillRect(0, 0, W, H);
    this.bg = cv;
  }

  brickSprite(b: Brick) {
    const dmg = b.maxHp > 1 ? b.maxHp - b.hp : 0;
    const key = `${b.type}|${b.color}|${b.shape}|${dmg}`;
    let s = this.sprites.get(key);
    if (s) return s;
    const k = this.canvas.width / W;
    s = document.createElement("canvas");
    s.width = Math.ceil((BRICK_W + 4) * k); s.height = Math.ceil((BRICK_H + 4) * k);
    const c = s.getContext("2d")!;
    c.scale(k, k); c.translate(2, 2);
    const w = BRICK_W, h = BRICK_H;
    const base = b.type === "metal" ? "#9aa7b4" : b.type === "stone" ? "#5a5f6b" : b.type === "ice" ? "#bff3ff" : b.type === "fire" ? "#ff6a1f" : b.type === "crystal" ? "#c58bff" : b.type === "explosive" ? "#ff3d3d" : b.type === "mystery" ? "#ffd23f" : b.type === "bonus" ? "#ffcf3d" : b.type === "glass" ? "#9ef7ff" : b.type === "regen" ? "#5adf7a" : b.color;
    const shape: Shape = b.type === "metal" || b.type === "stone" ? "rect" : b.type === "crystal" ? "gem" : b.type === "explosive" ? "round" : b.shape;
    shapePath(c, shape, 0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, shade(base, 0.55)); gr.addColorStop(0.45, base); gr.addColorStop(1, shade(base, -0.45));
    c.fillStyle = gr;
    c.globalAlpha = b.type === "glass" ? 0.6 : 1;
    c.fill();
    c.globalAlpha = 1;
    c.lineWidth = 1.2; c.strokeStyle = shade(base, -0.55); c.stroke();
    // gloss
    c.save(); shapePath(c, shape, 0, 0, w, h); c.clip();
    c.fillStyle = "rgba(255,255,255,0.45)"; c.beginPath(); c.ellipse(w / 2, 2, w / 2.2, h / 3.2, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "bold 10px system-ui";
    const icon: Partial<Record<BrickType, string>> = { explosive: "💥", mystery: "?", bonus: "★", fire: "🔥", ice: "❄", crystal: "◆", stone: "■", regen: "♻" };
    if (icon[b.type]) { c.fillStyle = "rgba(20,20,40,0.65)"; c.font = b.type === "mystery" || b.type === "bonus" ? "bold 12px system-ui" : "9px system-ui"; c.fillText(icon[b.type]!, w / 2, h / 2 + 1); }
    if (shape === "rect" && b.shape === "star" && !icon[b.type]) { c.fillStyle = "rgba(255,255,255,0.7)"; c.fillText("✦", w / 2, h / 2 + 1); }
    if (b.type === "metal") { c.fillStyle = "rgba(40,50,60,0.6)"; [[4, 4], [w - 4, 4], [4, h - 4], [w - 4, h - 4]].forEach(([x, y]) => { c.beginPath(); c.arc(x!, y!, 1.5, 0, 7); c.fill(); }); }
    // cracks
    if (dmg > 0) {
      c.strokeStyle = "rgba(20,10,30,0.75)"; c.lineWidth = 1;
      for (let i = 0; i < dmg * 2; i++) {
        c.beginPath(); let x = 6 + ((i * 13) % (w - 10)), y = 2;
        c.moveTo(x, y);
        for (let j = 0; j < 3; j++) { x += (j % 2 ? 4 : -3); y += h / 3.5; c.lineTo(x, y); }
        c.stroke();
      }
    }
    this.sprites.set(key, s);
    return s;
  }

  drawGnome(c: CanvasRenderingContext2D, g: { x: number; y: number; rot: number; type: number; t: number; state: string }, scale = 1) {
    const T = GNOME_TYPES[g.type] ?? GNOME_TYPES[0]!;
    c.save(); c.translate(g.x, g.y); c.scale(scale, scale);
    const hop = g.state === "sit" ? Math.abs(Math.sin(g.t * 3)) * 2 : 0;
    const wind = g.state === "windup" ? Math.sin(g.t * 30) * 0.25 : 0;
    c.rotate(g.rot + Math.sin(g.t * 2.5) * 0.08 + wind);
    c.translate(0, -hop);
    // boots
    c.fillStyle = "#3a2414"; c.beginPath(); c.ellipse(-3.5, -1.5, 3, 1.8, 0, 0, 7); c.ellipse(3.5, -1.5, 3, 1.8, 0, 0, 7); c.fill();
    // body
    const bg = c.createLinearGradient(-6, -12, 6, 0); bg.addColorStop(0, shade(T.coat, 0.35)); bg.addColorStop(1, shade(T.coat, -0.3));
    c.fillStyle = bg; c.beginPath(); c.ellipse(0, -7, 6, 6.5, 0, 0, 7); c.fill();
    // belt
    c.fillStyle = "#2a1a0a"; c.fillRect(-6, -6, 12, 2); c.fillStyle = "#ffd23f"; c.fillRect(-1.5, -6.3, 3, 2.6);
    // arms (one raised on windup)
    c.strokeStyle = shade(T.coat, -0.2); c.lineWidth = 2.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(-5, -9); c.lineTo(-8, g.state === "windup" ? -17 : -5); c.moveTo(5, -9); c.lineTo(8, -5); c.stroke();
    if (g.state === "windup") { c.fillStyle = "#c2542d"; c.beginPath(); c.arc(-8.5, -19, 2.6, 0, 7); c.fill(); }
    // beard (faceless)
    c.fillStyle = "#f4f1ea"; c.beginPath(); c.moveTo(-5, -13); c.quadraticCurveTo(0, -1, 5, -13); c.quadraticCurveTo(0, -15, -5, -13); c.fill();
    // head skin band
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.ellipse(0, -14.5, 4.6, 2.4, 0, 0, 7); c.fill();
    // hat
    const flop = Math.sin(g.t * 4) * 1.5;
    const hg = c.createLinearGradient(-5, -28, 5, -14); hg.addColorStop(0, shade(T.hat, 0.4)); hg.addColorStop(1, shade(T.hat, -0.25));
    c.fillStyle = hg; c.beginPath(); c.moveTo(-5.5, -15); c.quadraticCurveTo(-2, -24, 2 + flop, -30); c.quadraticCurveTo(3, -22, 5.5, -15); c.closePath(); c.fill();
    if (g.type === 1) { c.fillStyle = "#ffe14f"; c.font = "5px system-ui"; c.fillText("★", -1.5, -19); }
    if (g.type === 6) { c.shadowColor = "#ffd23f"; c.shadowBlur = 8; c.fillStyle = "#fff3a0"; c.beginPath(); c.arc(2 + flop, -30, 1.5, 0, 7); c.fill(); c.shadowBlur = 0; }
    c.restore();
  }

  drawSanta(c: CanvasRenderingContext2D, x: number, y: number, t: number, s = 1) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(Math.sin(t * 3) * 0.08);
    // bag
    c.fillStyle = "#8a5a2b"; c.beginPath(); c.ellipse(-10, 2, 7, 8, -0.3, 0, 7); c.fill();
    c.fillStyle = "#ffd23f"; c.fillRect(-12, -6, 4, 3);
    // boots
    c.fillStyle = "#1b1b1b"; c.fillRect(-6, 10, 5, 4); c.fillRect(1, 10, 5, 4);
    // body
    const g = c.createLinearGradient(0, -6, 0, 12); g.addColorStop(0, "#ff4d4d"); g.addColorStop(1, "#a81414");
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 3, 9, 9, 0, 0, 7); c.fill();
    c.fillStyle = "#1b1b1b"; c.fillRect(-9, 3, 18, 2.5); c.fillStyle = "#ffd23f"; c.fillRect(-2, 2.5, 4, 3.5);
    // gloves
    c.fillStyle = "#2a2a2a"; c.beginPath(); c.arc(-9, 0, 2.2, 0, 7); c.arc(9, 0, 2.2, 0, 7); c.fill();
    // beard faceless
    c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(-7, -8); c.quadraticCurveTo(0, 8, 7, -8); c.closePath(); c.fill();
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.ellipse(0, -9, 5.5, 2.6, 0, 0, 7); c.fill();
    // hat
    c.fillStyle = "#e01e1e"; c.beginPath(); c.moveTo(-7, -11); c.quadraticCurveTo(2, -24, 10, -18); c.lineTo(6, -11); c.closePath(); c.fill();
    c.fillStyle = "#ffffff"; c.fillRect(-7.5, -12.5, 14, 3); c.beginPath(); c.arc(10, -18, 2.6, 0, 7); c.fill();
    c.restore();
  }

  render() {
    const c = this.c;
    const k = this.canvas.width / W;
    if (!this.bg) this.buildBg();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg!, 0, 0);
    c.setTransform(k, 0, 0, k, 0, 0);
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    const t = this.time;

    // god rays
    if (!this.settings.reduced) {
      c.save(); c.translate(280, 140); c.rotate(t * 0.08);
      c.fillStyle = "rgba(255,255,255,0.07)";
      for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(0, 0); c.lineTo(420, -40); c.lineTo(420, 40); c.closePath(); c.fill(); }
      c.restore();
      // aurora waves in world colours
      c.save(); c.globalCompositeOperation = "screen";
      for (let band = 0; band < 2; band++) {
        const col = this.world.palette[(band * 2 + this.worldIdx) % this.world.palette.length]!;
        c.fillStyle = col; c.globalAlpha = 0.08 + 0.03 * Math.sin(t * 1.4 + band * 2);
        c.beginPath(); c.moveTo(0, 42);
        for (let x = 0; x <= W; x += 12) c.lineTo(x, 120 + band * 100 + Math.sin(x / 55 + t * (0.7 + band * 0.35)) * 26);
        for (let x = W; x >= 0; x -= 12) c.lineTo(x, 190 + band * 100 + Math.sin(x / 55 + t * (0.7 + band * 0.35) + 1.2) * 26);
        c.closePath(); c.fill();
      }
      c.restore();
      // sweeping shine across the board
      const sx = ((t * 55) % (W + 320)) - 160;
      const sg = c.createLinearGradient(sx - 70, 0, sx + 70, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, "rgba(255,255,255,0.055)"); sg.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = sg; c.fillRect(0, 42, W, H);
    }
    // drifting clouds / mist
    for (const cl of this.clouds) {
      const g = c.createRadialGradient(cl.x, cl.y, 2, cl.x, cl.y, 60 * cl.s);
      g.addColorStop(0, "rgba(255,255,255,0.16)"); g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.beginPath(); c.ellipse(cl.x, cl.y, 80 * cl.s, 30 * cl.s, 0, 0, 7); c.fill();
    }
    // swaying world decor
    c.save(); c.globalAlpha = 0.65; c.font = "26px system-ui"; c.textAlign = "center"; c.textBaseline = "alphabetic";
    this.world.decor.forEach((e, i) => {
      c.save(); c.translate(30 + i * 100, 548 + (i % 2) * 18 + Math.sin(t * 1.5 + i) * 2); c.rotate(Math.sin(t * 1.2 + i * 2) * 0.12);
      c.fillText(e, 0, 0); c.restore();
    });
    c.restore();
    // ambient fx
    c.save();
    for (const p of this.fx) {
      const fx = this.world.fx;
      let x = p.x, y = p.y;
      if (fx === "snow") { y = (p.y + t * 25 * p.s) % H; x = p.x + Math.sin(t + p.p) * 10; c.fillStyle = "rgba(255,255,255,0.8)"; c.beginPath(); c.arc(x, y, 1.5 * p.s, 0, 7); c.fill(); }
      else if (fx === "bubble") { y = H - ((H - p.y + t * 20 * p.s) % H); c.strokeStyle = "rgba(200,255,255,0.5)"; c.beginPath(); c.arc(x, y, 2.5 * p.s, 0, 7); c.stroke(); }
      else if (fx === "ember") { y = H - ((H - p.y + t * 35 * p.s) % H); c.fillStyle = `rgba(255,${120 + p.s * 80},40,0.8)`; c.fillRect(x, y, 2, 2); }
      else if (fx === "leaf") { y = (p.y + t * 18 * p.s) % H; x = p.x + Math.sin(t * 1.3 + p.p) * 16; c.fillStyle = "rgba(120,220,90,0.7)"; c.beginPath(); c.ellipse(x, y, 3, 1.5, t + p.p, 0, 7); c.fill(); }
      else if (fx === "ghost") { x = (p.x + t * 8 * p.s) % W; c.fillStyle = `rgba(200,180,255,${0.15 + 0.1 * Math.sin(t + p.p)})`; c.beginPath(); c.arc(x, y, 6 * p.s, 0, 7); c.fill(); }
      else { const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + p.p)); c.fillStyle = fx === "firefly" ? `rgba(220,255,120,${a})` : `rgba(255,255,255,${a * 0.8})`; c.beginPath(); c.arc(x + Math.sin(t + p.p) * 6, y, (fx === "firefly" ? 1.8 : 1.1) * p.s, 0, 7); c.fill(); }
    }
    c.restore();

    // bricks
    for (const b of this.bricks) {
      if (b.dead) continue;
      if (!b.revealed) {
        c.globalAlpha = 0.08 + 0.06 * Math.sin(t * 3 + b.x);
        c.strokeStyle = "#ffffff"; c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2); c.globalAlpha = 1; continue;
      }
      const s = this.brickSprite(b);
      const age = this.levelTime - b.born;
      if (age < 0) continue;
      const k2 = age < 0.4 ? 1 + 2.2 * Math.pow(age / 0.4 - 1, 3) + 1.2 * Math.pow(age / 0.4 - 1, 2) : 1;
      const bob = b.type === "rainbow" || b.type === "mystery" || b.type === "crystal" ? Math.sin(t * 3 + b.x * 0.1) * 1.2 : 0;
      c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2 + bob); c.scale(k2, k2);
      c.fillStyle = "rgba(0,0,20,0.28)"; c.beginPath(); c.roundRect(-b.w / 2 + 2, -b.h / 2 + 4, b.w, b.h, 5); c.fill();
      if (b.type === "explosive" || b.type === "fire" || b.type === "crystal") { c.shadowColor = b.type === "crystal" ? "#c58bff" : "#ff6a1f"; c.shadowBlur = 8 + Math.sin(t * 5 + b.x) * 5; }
      c.drawImage(s, -b.w / 2 - 2, -b.h / 2 - 2, BRICK_W + 4, BRICK_H + 4);
      c.shadowBlur = 0;
      const band = ((t * 140) % 900) - 150 - (b.x + b.y * 0.6);
      if (band > -14 && band < 14 && b.type !== "stone") { c.globalAlpha = 0.4 * (1 - Math.abs(band) / 14); c.fillStyle = "#ffffff"; c.beginPath(); c.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 4); c.fill(); c.globalAlpha = 1; }
      c.restore();
      if (b.type === "rainbow") { c.globalCompositeOperation = "overlay"; c.fillStyle = `hsl(${b.hue},100%,55%)`; c.fillRect(b.x, b.y, b.w, b.h); c.globalCompositeOperation = "source-over"; }
      if (b.type === "crystal" || b.type === "fire") { c.globalAlpha = 0.3 + 0.2 * Math.sin(t * 4 + b.x); c.fillStyle = "#ffffff"; c.fillRect(b.x + 4 + ((t * 30 + b.x) % (b.w - 8)), b.y + 2, 2, b.h - 4); c.globalAlpha = 1; }
      if (b.flash > 0) { c.globalAlpha = b.flash * 3; c.fillStyle = "#ffffff"; c.fillRect(b.x, b.y, b.w, b.h); c.globalAlpha = 1; }
    }

    // boss
    const bs = this.boss;
    if (bs && bs.hp > 0) {
      c.save();
      if (bs.hitT > 0) c.filter = "brightness(2)";
      const cx = bs.x + bs.w / 2, by = bs.y + bs.h;
      if (bs.kind === "santa") this.drawSanta(c, cx, by - 30, t, 2.6);
      else if (bs.kind === "crystal") {
        const g = c.createLinearGradient(bs.x, bs.y, bs.x + bs.w, by);
        g.addColorStop(0, "#c6f6ff"); g.addColorStop(0.5, "#b98bff"); g.addColorStop(1, "#ff6be6");
        c.fillStyle = g; c.shadowColor = "#b98bff"; c.shadowBlur = 18;
        c.beginPath(); c.moveTo(cx, bs.y); c.lineTo(bs.x + bs.w, bs.y + bs.h * 0.45); c.lineTo(cx, by); c.lineTo(bs.x, bs.y + bs.h * 0.45); c.closePath(); c.fill();
        c.shadowBlur = 0; c.fillStyle = "rgba(255,255,255,0.5)"; c.beginPath(); c.moveTo(cx, bs.y + 6); c.lineTo(cx + 14, bs.y + bs.h * 0.45); c.lineTo(cx, bs.y + bs.h * 0.45); c.fill();
      } else this.drawGnome(c, { x: cx, y: by, rot: 0, type: bs.kind === "robot" ? 3 : 0, t, state: bs.attackT < 0.6 ? "windup" : "sit" }, 2.4);
      c.restore();
    }

    // gnomes
    for (const g of this.gnomes) this.drawGnome(c, g);
    if (this.santa) this.drawSanta(c, this.santa.x, this.santa.y, this.santa.t);

    // hazards
    for (const h of this.hazards) {
      c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
      if (h.kind === "pot") {
        c.fillStyle = "#c2542d"; c.beginPath(); c.moveTo(-5, -4); c.lineTo(5, -4); c.lineTo(3.5, 5); c.lineTo(-3.5, 5); c.closePath(); c.fill();
        c.fillStyle = "#e07a4d"; c.fillRect(-6, -6, 12, 3); c.fillStyle = "#3ee07a"; c.beginPath(); c.arc(0, -8, 2.5, 0, 7); c.fill();
      } else { c.fillStyle = "#ffffff"; c.shadowColor = "#9ef7ff"; c.shadowBlur = 6; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); c.shadowBlur = 0; c.strokeStyle = "#ff3d6e"; c.lineWidth = 1.5; c.stroke(); }
      c.restore();
      // warning marker at paddle height
      c.fillStyle = "rgba(255,80,110,0.35)"; c.fillRect(h.x - 1, PADDLE_Y + 16, 2, 6);
    }

    // drops
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const d of this.drops) {
      c.save(); c.translate(d.x, d.y);
      const glow = d.p.good ? "#7dffb0" : "#ff3d6e";
      // rotating rays
      c.save(); c.rotate(d.spin * 2.4);
      c.strokeStyle = d.p.good ? "rgba(125,255,176,0.55)" : "rgba(255,61,110,0.55)"; c.lineWidth = 2;
      for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(17, 0); c.lineTo(22, 0); c.stroke(); }
      c.restore();
      // expanding halo
      const hr = 13 + ((d.spin * 22) % 11);
      c.globalAlpha = 1 - (hr - 13) / 11; c.strokeStyle = glow; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, hr, 0, 7); c.stroke(); c.globalAlpha = 1;
      const pulse = 1 + Math.sin(d.spin * 6) * 0.14; c.scale(pulse, pulse);
      c.shadowColor = glow; c.shadowBlur = 16;
      if (d.p.good) {
        const g = c.createRadialGradient(-3, -3, 1, 0, 0, 14); g.addColorStop(0, "#ffffff"); g.addColorStop(0.4, "#7dffb0"); g.addColorStop(1, "#11a85a");
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.strokeStyle = "#e8fff0"; c.lineWidth = 2; c.stroke();
      } else {
        c.fillStyle = "#3a0a2a"; c.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + d.spin; const r = i % 2 ? 9.5 : 15; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.closePath(); c.fill(); c.strokeStyle = "#ff3d6e"; c.lineWidth = 2; c.stroke();
      }
      c.shadowBlur = 0;
      c.font = "15px system-ui"; c.fillText(d.p.icon, 0, 1);
      c.restore();
    }
    for (const co of this.coins) {
      c.save(); c.translate(co.x, co.y);
      c.shadowColor = "#ffd23f"; c.shadowBlur = 10;
      const wob = Math.abs(Math.cos(t * 6 + co.x));
      c.fillStyle = "#ffd23f"; c.beginPath(); c.ellipse(0, 0, 4.5 * wob + 1, 5, 0, 0, 7); c.fill();
      c.shadowBlur = 0; c.strokeStyle = "#b07a00"; c.stroke();
      c.fillStyle = "#b07a00"; c.font = "bold 6px system-ui"; c.fillText("$", 0, 0.5);
      c.restore();
    }

    // shots
    for (const s of this.shots) {
      if (s.kind === "laser") { c.fillStyle = "#ff3dd0"; c.shadowColor = "#ff3dd0"; c.shadowBlur = 8; c.fillRect(s.x - 1.5, s.y - 8, 3, 12); }
      else if (s.kind === "bolt") { c.fillStyle = "#7af0ff"; c.shadowColor = "#7af0ff"; c.shadowBlur = 10; c.beginPath(); c.arc(s.x, s.y, 4, 0, 7); c.fill(); }
      else if (s.kind === "pellet") { c.fillStyle = "#ffe14f"; c.beginPath(); c.arc(s.x, s.y, 2.5, 0, 7); c.fill(); }
      else { c.font = "14px system-ui"; c.fillText("🚀", s.x, s.y); }
      c.shadowBlur = 0;
    }
    for (const b of this.bolts) { c.strokeStyle = `rgba(150,240,255,${b.life * 5})`; c.lineWidth = 2; c.beginPath(); b.pts.forEach((p, i) => (i ? c.lineTo(p.x + (Math.random() - 0.5) * 6, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }

    // shield
    if (this.effects["shield"]) { c.fillStyle = `rgba(120,240,255,${0.5 + 0.3 * Math.sin(t * 6)})`; c.fillRect(0, PADDLE_Y + 22, W, 3); }
    // orb shield bubble
    if (this.effects["orb"]) {
      const orad = this.paddle.w / 2 + 26;
      const oa = 0.35 + 0.15 * Math.sin(t * 5);
      c.save(); c.globalAlpha = oa;
      const og = c.createRadialGradient(this.paddle.x, PADDLE_Y - 6, orad * 0.4, this.paddle.x, PADDLE_Y - 6, orad);
      og.addColorStop(0, "rgba(185,139,255,0.05)"); og.addColorStop(0.85, "rgba(185,139,255,0.18)"); og.addColorStop(1, "rgba(185,139,255,0.5)");
      c.fillStyle = og; c.beginPath(); c.arc(this.paddle.x, PADDLE_Y - 6, orad, 0, 7); c.fill();
      c.strokeStyle = "#d8b8ff"; c.lineWidth = 2; c.shadowColor = "#b98bff"; c.shadowBlur = 12; c.stroke();
      c.restore();
    }

    // paddle
    const pd = this.paddle;
    const px = pd.x - pd.w / 2;
    const col = this.effects["laser"] || this.effects["electric"] || this.effects["scatter"] ? "#ff3dd0" : this.effects["magnet"] ? "#7af0ff" : pd.dazed > 0 || this.effects["slowpad"] ? "#8a8a9a" : "#ffd23f";
    c.save();
    c.shadowColor = col; c.shadowBlur = 14;
    const pg = c.createLinearGradient(0, PADDLE_Y, 0, PADDLE_Y + 12);
    pg.addColorStop(0, shade(col, 0.6)); pg.addColorStop(0.5, col); pg.addColorStop(1, shade(col, -0.45));
    c.fillStyle = pg; c.beginPath(); c.roundRect(px, PADDLE_Y, pd.w, 12, 6); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = "rgba(255,255,255,0.6)"; c.beginPath(); c.roundRect(px + 6, PADDLE_Y + 2, pd.w - 12, 3, 2); c.fill();
    const sx = px + ((t * 60) % (pd.w + 20)) - 10; c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(Math.max(px, sx), PADDLE_Y + 1, 5, 10);
    if (this.effects["laser"] || this.effects["electric"] || this.effects["scatter"]) { c.fillStyle = "#2a2a3a"; c.fillRect(px + 3, PADDLE_Y - 4, 5, 5); c.fillRect(px + pd.w - 8, PADDLE_Y - 4, 5, 5); }
    c.restore();
    if (pd.dazed > 0) { c.font = "10px system-ui"; c.fillText("💫", pd.x + Math.sin(t * 10) * 10, PADDLE_Y - 8); }

    // balls
    const ballAlpha = this.effects["invisible"] ? 0.12 + 0.88 * Math.max(0, Math.sin(t * 3.5)) : 1;
    const ballCol = this.effects["ghost"] ? "#d8c8ff" : this.effects["fire"] ? "#ff7a1f" : this.effects["explode"] ? "#ff3d6e" : this.effects["super"] ? "#c0c8d0" : this.effects["slow"] ? "#7af0ff" : "#ffffff";
    for (const b of this.balls) {
      b.trail.forEach((p, i) => {
        c.globalAlpha = (i / b.trail.length) * 0.45 * ballAlpha;
        c.fillStyle = this.effects["fire"] ? "#ffb01f" : b.tiny ? `hsl(${(t * 200 + i * 20) % 360},100%,65%)` : ballCol;
        c.beginPath(); c.arc(p.x, p.y, b.r * (i / b.trail.length), 0, 7); c.fill();
      });
      c.globalAlpha = ballAlpha * (this.effects["ghost"] ? 0.6 : 1);
      const g = c.createRadialGradient(b.x - b.r / 3, b.y - b.r / 3, 0.5, b.x, b.y, b.r);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, ballCol); g.addColorStop(1, shade(ballCol === "#ffffff" ? "#b8c4ff" : ballCol, -0.4));
      c.shadowColor = ballCol; c.shadowBlur = 10;
      c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill();
      c.shadowBlur = 0;
      if (b.chill > 0) { c.strokeStyle = "#bff3ff"; c.lineWidth = 1.5; c.stroke(); }
      c.globalAlpha = 1;
    }
    if (this.balls.some((b) => b.stuck) && !this.ended) {
      c.font = "bold 13px Fredoka, system-ui"; c.fillStyle = "rgba(255,255,255,0.9)";
      c.fillText(this.effects["magnet"] ? "Tap to release" : "Tap to launch", W / 2, PADDLE_Y - 40);
    }

    // particles
    for (const p of this.parts) {
      c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.color;
      if (p.shard) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size, p.size); c.lineTo(-p.size, p.size * 0.6); c.closePath(); c.fill(); c.restore(); }
      else c.fillRect(p.x, p.y, p.size, p.size);
    }
    for (const r of this.rings) { c.globalAlpha = Math.max(0, r.life); c.strokeStyle = r.color; c.lineWidth = 3 * r.life + 1; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.stroke(); }
    c.globalAlpha = 1;
    if (this.effects["blind"]) {
      const bg2 = c.createRadialGradient(pd.x, PADDLE_Y - 40, 60, pd.x, PADDLE_Y - 40, 300);
      bg2.addColorStop(0, "rgba(3,4,14,0)"); bg2.addColorStop(1, `rgba(3,4,14,${0.82 + Math.sin(t * 2.5) * 0.06})`);
      c.fillStyle = bg2; c.fillRect(0, 42, W, H);
    }
    if (this.effects["fog"]) {
      const fg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 380);
      fg.addColorStop(0, "rgba(200,210,230,0)"); fg.addColorStop(1, `rgba(200,210,230,${0.75 + Math.sin(t * 2) * 0.1})`);
      c.fillStyle = fg; c.fillRect(0, 42, W, H);
    }
    // glowing board frame (pulsing, with twinkling sparks)
    const hue = (t * 40) % 360;
    const fw = 2.5 + Math.sin(t * 3) * 1;
    const fr = c.createLinearGradient(0, 42, 0, H);
    fr.addColorStop(0, `hsla(${hue},100%,65%,0.9)`); fr.addColorStop(0.5, `hsla(${(hue + 120) % 360},100%,65%,0.6)`); fr.addColorStop(1, `hsla(${(hue + 240) % 360},100%,65%,0.2)`);
    c.fillStyle = fr; c.fillRect(0, 42, fw, H); c.fillRect(W - fw, 42, fw, H);
    c.fillStyle = `hsla(${hue},100%,70%,0.8)`; c.fillRect(0, 42, W, 2);
    if (!this.settings.reduced) {
      c.fillStyle = "#ffffff";
      for (let i = 0; i < 6; i++) {
        const sp = (i * 173.3) % 1; // stable per-i offset
        const sy = 60 + ((t * 40 + i * 97) % (H - 80));
        const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 4 + i * 2.1));
        c.globalAlpha = a * 0.8;
        const sx2 = i % 2 === 0 ? 1.2 : W - 1.2;
        c.beginPath(); c.arc(sx2, sy, 1.2 + sp, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
    c.globalAlpha = 1;
    for (const p of this.popups) { c.globalAlpha = Math.min(1, p.life * 2); c.font = "bold 12px Fredoka, system-ui"; c.fillStyle = "rgba(0,0,0,0.5)"; c.fillText(p.text, p.x + 1, p.y + 1); c.fillStyle = p.color; c.fillText(p.text, p.x, p.y); }
    c.globalAlpha = 1;

    // edge distortion when reversed
    if (this.effects["reverse"] && !this.settings.reduced) { c.strokeStyle = `rgba(255,61,110,${0.3 + 0.2 * Math.sin(t * 8)})`; c.lineWidth = 6; c.strokeRect(3, 44, W - 6, H - 47); }

    this.drawHud(c);
  }

  drawHud(c: CanvasRenderingContext2D) {
    c.setTransform(this.canvas.width / W, 0, 0, this.canvas.width / W, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, 44); g.addColorStop(0, "rgba(10,10,30,0.9)"); g.addColorStop(1, "rgba(10,10,30,0.6)");
    c.fillStyle = g; c.fillRect(0, 0, W, 42);
    c.textBaseline = "middle"; c.textAlign = "left";
    c.font = "bold 15px Fredoka, system-ui"; c.fillStyle = "#ffe14f"; c.fillText(String(this.score).padStart(6, "0"), 8, 14);
    c.font = "10px Fredoka, system-ui"; c.fillStyle = "rgba(255,255,255,0.7)"; c.fillText(`BEST ${this.best}`, 8, 31);
    c.textAlign = "center"; c.font = "bold 11px Fredoka, system-ui"; c.fillStyle = "#ffffff";
    const label = this.mode === "classic" ? `${this.world.name} ${(this.levelIndex % LEVELS_PER_WORLD) + 1}/${LEVELS_PER_WORLD}` : this.mode === "endless" ? `Endless · Wave ${this.wave + 1}` : `Time ${Math.ceil(this.timeLeft)}s`;
    c.fillText(label, W / 2 - 6, 14);
    c.font = "11px system-ui"; c.fillText("❤️".repeat(Math.min(this.lives, 6)) + (this.lives > 6 ? `+${this.lives - 6}` : ""), W / 2 - 6, 31);
    // speed meter
    const sf = this.speedFactor();
    c.textAlign = "right"; c.font = "bold 10px Fredoka, system-ui"; c.fillStyle = sf > 1.25 ? "#ff7a9c" : sf < 0.8 ? "#7af0ff" : "#ffffff";
    c.fillText(`SPD ${sf.toFixed(1)}x`, W - 48, 14);
    if (this.rockets) { c.fillStyle = "#ffe14f"; c.fillText(`🚀x${this.rockets}`, W - 48, 31); }
    // coin counter (top-right)
    const coinPulse = this.coinsCollected > 0 && this.coinsCollected % 25 >= 20 ? 1 + 0.15 * Math.sin(this.time * 8) : 1;
    c.save(); c.translate(W - 6, 31); c.scale(coinPulse, coinPulse);
    c.textAlign = "right"; c.font = "bold 12px Fredoka, system-ui";
    c.shadowColor = "#ffd23f"; c.shadowBlur = 8; c.fillStyle = "#ffd23f";
    c.fillText(`🪙 ${this.coinsCollected}`, 0, 0);
    c.restore();
    // active effects
    const effs = Object.entries(this.effects);
    c.textAlign = "center";
    effs.slice(0, 8).forEach(([id, rem], i) => {
      const p = POWER_BY_ID[id]; if (!p) return;
      const x = 16 + i * 30, y = 58;
      const pu = 1 + 0.16 * Math.sin(this.time * 6 + i * 1.3);
      c.save(); c.translate(x, y); c.scale(pu, pu);
      c.shadowColor = p.good ? "#7dffb0" : "#ff3d6e"; c.shadowBlur = 10;
      c.fillStyle = p.good ? "rgba(17,168,90,0.85)" : "rgba(168,17,70,0.9)"; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = "#ffffff"; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (rem ?? 0) / (p.dur ?? 10))); c.stroke();
      c.font = "11px system-ui"; c.fillText(p.icon, 0, 1);
      c.restore();
    });
    // boss bar
    const bs = this.boss;
    if (bs && bs.hp > 0) {
      const y = effs.length ? 76 : 50;
      c.fillStyle = "rgba(0,0,0,0.5)"; c.fillRect(60, y, W - 120, 7);
      const bg = c.createLinearGradient(60, 0, W - 60, 0); bg.addColorStop(0, "#ff3d6e"); bg.addColorStop(1, "#ffd23f");
      c.fillStyle = bg; c.fillRect(60, y, (W - 120) * (bs.hp / bs.maxHp), 7);
    }
  }
}
