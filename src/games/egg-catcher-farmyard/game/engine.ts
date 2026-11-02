import { audio } from "./audio";
import {
  applyCatch,
  crossesBasket,
  difficultyLevel,
  difficultyParams,
  pickKind,
  stageOf,
  START_LIVES,
  POINTS,
  type ItemKind,
} from "./rules";

export type Hud = { score: number; lives: number; stage: number; time: number };

type Hen = {
  idx: number;
  x: number;
  phase: number;
  timer: number;
  lay: number;
  laid: boolean;
  pal: Palette;
  speckle: boolean;
  startle: number;
  next: ItemKind | null;
};
type Palette = { body: string; light: string; dark: string };
type Item = { x: number; y: number; vy: number; rot: number; vr: number; kind: ItemKind; grow: number; done: boolean; spark: number; v: number };
type Float = { x: number; y: number; text: string; color: string; life: number; big: boolean };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number };
type Splat = { x: number; y: number; life: number; kind: ItemKind };
type Shard = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; life: number; color: string; size: number };
type Sprite = { c: HTMLCanvasElement; w: number; h: number; ox: number; oy: number };
type HenSprites = { key: string; body: Sprite; wing: Sprite; tail: Sprite };

const PALETTES: Palette[] = [
  { body: "#f6eedd", light: "#ffffff", dark: "#d8c6a2" },
  { body: "#c27a3e", light: "#e2a165", dark: "#8e5326" },
  { body: "#8f6a4a", light: "#b99271", dark: "#5e412b" },
  { body: "#3e3838", light: "#6a6060", dark: "#221e1e" },
  { body: "#e39a45", light: "#f6c27c", dark: "#b26a22" },
];

// natural shell colours for regular eggs: brown, cream, white
const SHELLS = [
  { base: "#c68a58", hi: "#efcaa2", lo: "#6f4122", spot: "#5e3218", shard: ["#c68a58", "#a8703f", "#fffaf0"] },
  { base: "#e6cfa9", hi: "#fbf2e2", lo: "#9c8058", spot: "#8a6a42", shard: ["#e6cfa9", "#cdb48a", "#fffaf0"] },
  { base: "#efe9de", hi: "#ffffff", lo: "#a9a091", spot: "#9a8f7c", shard: ["#efe9de", "#d9d2c4", "#ffffff"] },
];

// ---------- drawing helpers ----------
function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number, alpha = 1) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  const c = A.map((v, i) => Math.round(v + ((B[i] ?? v) - v) * t));
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeSprite(w: number, h: number, ox: number, oy: number, dpr: number, draw: (c: CanvasRenderingContext2D) => void): Sprite {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w * dpr));
  c.height = Math.max(1, Math.ceil(h * dpr));
  const x = c.getContext("2d");
  if (!x) throw new Error("Canvas drawing is unavailable");
  x.scale(dpr, dpr);
  x.translate(ox, oy);
  draw(x);
  return { c, w, h, ox, oy };
}
// one natural feather: rounded base, tapered tip pointing down (+y), soft dark edge
function feather(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, edge: string, ang = 0, spot = false) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  const p = new Path2D();
  p.moveTo(-w / 2, 0);
  p.bezierCurveTo(-w / 2, h * 0.55, -w * 0.2, h, 0, h);
  p.bezierCurveTo(w * 0.2, h, w / 2, h * 0.55, w / 2, 0);
  p.quadraticCurveTo(0, -h * 0.3, -w / 2, 0);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, col);
  g.addColorStop(0.7, col);
  g.addColorStop(1, edge);
  c.fillStyle = g;
  c.fill(p);
  c.shadowColor = "transparent";
  c.strokeStyle = "rgba(255,255,255,0.13)";
  c.lineWidth = Math.max(0.5, w * 0.06);
  c.beginPath();
  c.moveTo(0, h * 0.1);
  c.lineTo(0, h * 0.85);
  c.stroke();
  if (spot) {
    c.fillStyle = "rgba(25,18,12,0.55)";
    c.beginPath();
    c.ellipse(0, h * 0.68, w * 0.22, h * 0.07, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,251,242,0.92)";
    c.beginPath();
    c.ellipse(0, h * 0.84, w * 0.2, h * 0.09, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLImageElement;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private raf = 0;
  private lastT = 0;
  private clock = 0;

  mode: "demo" | "play" | "paused" | "over" = "demo";
  private hens: Hen[] = [];
  private items: Item[] = [];
  private floats: Float[] = [];
  private parts: Particle[] = [];
  private splats: Splat[] = [];
  private shards: Shard[] = [];
  private henCache = new Map<number, HenSprites>();
  private eggCache = new Map<string, Sprite>();
  private collected: { kind: ItemKind; v: number; age: number }[] = [];
  private reward = 0;
  private clouds = [
    { x: 0.1, y: 0.06, s: 1, v: 6 },
    { x: 0.7, y: 0.12, s: 0.7, v: 9 },
  ];

  private bx = 0;
  private targetX = 0;
  private bounce = 0;
  private keys = { l: false, r: false };

  private score = 0;
  private lives = START_LIVES;
  private elapsed = 0;
  private lastHud = "";

  onHud: (h: Hud) => void = () => {};
  onGameOver: (score: number) => void = () => {};
  onFirstMove: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, bgSrc: string) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas drawing is unavailable");
    this.ctx = ctx;
    this.bg = new Image();
    this.bg.src = bgSrc;
    this.hens = PALETTES.map((pal, i) => ({
      idx: i,
      x: 0,
      phase: i * 1.7,
      timer: 1 + i * 0.9 + Math.random() * 2,
      lay: -1,
      laid: false,
      pal,
      speckle: i === 2,
      startle: 0,
      next: null,
    }));
    audio.arm();
    this.resize();
    this.bx = this.targetX = this.W / 2;
    this.bind();
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------- layout ----------
  private get henSize() {
    return Math.min((this.W / 5) * 0.78, 92);
  }
  private get platY() {
    return Math.max(160, this.H * 0.24);
  }
  private get basketW() {
    return Math.min(this.W * 0.235, 112);
  }
  private get basketY() {
    return this.H - Math.max(70, this.H * 0.1);
  }
  private get scale() {
    return this.H / 800;
  }

  resize = () => {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = Math.max(1, r.width);
    this.H = Math.max(1, r.height);
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.hens.forEach((h, i) => (h.x = (this.W / 5) * (i + 0.5)));
    this.eggCache.clear();
    this.clampBasket();
  };

  private clampBasket() {
    const half = this.basketW / 2;
    this.targetX = Math.min(this.W - half, Math.max(half, this.targetX));
    this.bx = Math.min(this.W - half, Math.max(half, this.bx));
  }

  // ---------- input ----------
  private dragging = false;
  private moved = false;
  private setTargetFromEvent(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    this.targetX = e.clientX - r.left;
    this.clampBasket();
    if (this.mode === "play" && !this.moved) {
      this.moved = true;
      this.onFirstMove();
    }
  }
  private onDown = (e: PointerEvent) => {
    this.dragging = true;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.setTargetFromEvent(e);
  };
  private onMove = (e: PointerEvent) => {
    if (this.dragging || e.pointerType === "mouse") this.setTargetFromEvent(e);
  };
  private onUp = () => (this.dragging = false);
  private onKey = (e: KeyboardEvent) => {
    const down = e.type === "keydown";
    if (e.key === "ArrowLeft" || e.key === "a") this.keys.l = down;
    else if (e.key === "ArrowRight" || e.key === "d") this.keys.r = down;
    else return;
    e.preventDefault();
    if (down && this.mode === "play" && !this.moved) {
      this.moved = true;
      this.onFirstMove();
    }
  };

  private bind() {
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.canvas.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKey);
    window.addEventListener("resize", this.resize);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    window.removeEventListener("resize", this.resize);
  }

  // ---------- state ----------
  start() {
    this.items = [];
    this.floats = [];
    this.parts = [];
    this.splats = [];
    this.shards = [];
    this.collected = [];
    this.reward = 0;
    this.score = 0;
    this.lives = START_LIVES;
    this.elapsed = 0;
    this.moved = false;
    this.keys = { l: false, r: false };
    this.hens.forEach((h, i) => {
      h.timer = 0.8 + i * 0.55 + Math.random() * 0.6;
      h.next = null;
      h.startle = 0;
      h.lay = -1;
    });
    this.targetX = this.bx = this.W / 2;
    this.mode = "play";
    this.lastHud = "";
    this.emitHud();
  }
  pause() {
    if (this.mode === "play") this.mode = "paused";
  }
  resume() {
    if (this.mode === "paused") {
      this.mode = "play";
      this.lastT = performance.now();
    }
  }
  toMenu() {
    this.mode = "demo";
    this.items = [];
    this.floats = [];
    this.splats = [];
    this.shards = [];
    this.collected = [];
    this.parts = [];
    this.reward = 0;
  }

  private emitHud() {
    const h: Hud = { score: this.score, lives: this.lives, stage: stageOf(difficultyLevel(this.elapsed, this.score)), time: Math.floor(this.elapsed) };
    const key = `${h.score}|${h.lives}|${h.stage}|${h.time}`;
    if (key !== this.lastHud) {
      this.lastHud = key;
      this.onHud(h);
    }
  }

  // ---------- loop ----------
  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;
    this.clock += dt;
    if (this.mode !== "paused") this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const playing = this.mode === "play";
    const level = difficultyLevel(this.elapsed, this.score);
    const p = difficultyParams(level);

    for (const c of this.clouds) {
      c.x += (c.v * dt) / this.W;
      if (c.x > 1.3) c.x = -0.3;
    }

    // basket
    if (this.keys.l) this.targetX -= 620 * dt;
    if (this.keys.r) this.targetX += 620 * dt;
    this.clampBasket();
    this.bx += (this.targetX - this.bx) * 1 - Math.exp(-32 * dt);
    this.bounce = Math.max(0, this.bounce - dt * 4);

    // hens
    for (const h of this.hens) {
      h.startle = Math.max(0, h.startle - dt);
      if (h.lay >= 0) {
        h.lay += dt / 0.6;
        if (h.lay >= 0.5 && !h.laid) {
          h.laid = true;
          if (playing) this.spawn(h, level);
        }
        if (h.lay >= 1) h.lay = -1;
      } else if (playing) {
        h.timer -= dt;
        if (h.timer <= 0) {
          const falling = this.items.filter((i) => !i.done).length + this.hens.filter((hen) => hen.lay >= 0 && !hen.laid).length;
          const laneClear = !this.items.some((it) => !it.done && Math.abs(it.x - h.x) < this.henSize * 0.5 && it.y < this.platY + this.itemR(it.kind) * 5);
          if (falling < p.maxItems && laneClear) {
            h.lay = 0;
            h.laid = false;
            // decide what she lays now so she can cluck while pushing it out
            h.next = pickKind(Math.random(), level);

          }
          h.timer = p.layInterval * (0.6 + Math.random() * 0.8);
        }
      } else if (Math.random() < dt * 0.15) {
        h.lay = 0; // demo wiggle
        h.laid = true;
      }
    }

    if (!playing) {
      this.updateFx(dt);
      return;
    }
    this.elapsed += dt;

    // items
    const g = 520 * p.gravity * this.scale;
    const maxV = 720 * this.scale;
    const rimY = this.basketY;
    for (const it of this.items) {
      if (it.done) continue;
      if (it.grow < 1) {
        it.grow = Math.min(1, it.grow + dt * 9);
        continue;
      }
      const prevBottom = it.y + this.itemR(it.kind);
      it.vy = Math.min(maxV, it.vy + g * dt);
      it.y += it.vy * dt;
      it.rot += it.vr * dt;
      const bottom = it.y + this.itemR(it.kind);
      if ((it.kind === "silver" || it.kind === "golden") && Math.random() < dt * (it.kind === "golden" ? 18 : 8)) {
        this.sparkle(it.x, it.y, it.kind === "golden" ? "#fff2a8" : "#ffffff", 1);
      }
      if (crossesBasket(prevBottom, bottom, rimY, it.x, this.bx, this.basketW)) {
        it.done = true;
        this.catchItem(it);
      } else if (bottom >= this.H - 18) {
        it.done = true;
        if (it.kind === "poop") this.droppingImpact(it);
        else this.missItem(it);
        if (this.mode === "over") break;
      }
    }
    this.items = this.items.filter((i) => !i.done);
    this.updateFx(dt);
    this.emitHud();
  }

  private updateFx(dt: number) {
    this.reward = Math.max(0, this.reward - dt);
    for (const egg of this.collected) egg.age += dt;
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= 55 * dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    for (const q of this.parts) {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += 120 * dt;
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const s of this.splats) s.life -= dt;
    this.splats = this.splats.filter((s) => s.life > 0);
    for (const s of this.shards) {
      s.life -= dt;
      s.vy += 700 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > this.H - 12) {
        s.y = this.H - 12;
        s.vy *= -0.3;
        s.vx *= 0.7;
      }
      s.rot += s.vr * dt;
    }
    this.shards = this.shards.filter((s) => s.life > 0);
  }

  private itemR(kind?: ItemKind) {
    const r = Math.max(17, this.henSize * 0.27);
    return kind === "poop" ? r * 0.88 : r;
  }

  private spawn(h: Hen, level: number) {
    const kind = h.next ?? pickKind(Math.random(), level);
    h.next = null;
    this.items.push({
      x: h.x + (Math.random() - 0.5) * 6,
      y: this.platY + this.itemR(kind) * 0.4,
      vy: 65 * this.scale,
      rot: Math.random() * 6,
      vr: 1.2 + Math.random() * 1.4,
      kind,
      grow: 0,
      done: false,
      spark: 0,
      v: Math.floor(Math.random() * SHELLS.length),
    });
    audio.henCall(kind === "poop" ? "bok" : "lay", h.idx);
    audio.tick();
  }

  private henAt(x: number) {
    const i = Math.max(0, Math.min(4, Math.floor(x / (this.W / 5))));
    return this.hens[i] ?? this.hens[0];
  }

  private catchItem(it: Item) {
    this.score = applyCatch(this.score, it.kind);
    this.bounce = 1;
    if (it.kind !== "poop") {
      this.collected.push({ kind: it.kind, v: it.v, age: 0 });
      this.collected = this.collected.slice(-4);
    }
    const y = this.basketY - 20;
    const pts = POINTS[it.kind];
    const label = pts > 0 ? `+${pts}` : `${pts}`;
    const color = it.kind === "golden" ? "#ffcf2e" : it.kind === "silver" ? "#e6edf5" : it.kind === "poop" ? "#ff5a4a" : "#ffffff";
    this.floats.push({ x: it.x, y, text: label, color, life: 1.1, big: it.kind === "golden" || it.kind === "poop" });
    if (it.kind === "normal") audio.catchNormal();
    if (it.kind === "silver") {
      audio.catchSilver();
      this.sparkle(it.x, y, "#ffffff", 10);
    }
    if (it.kind === "golden") {
      this.reward = 0.65;
      audio.catchGolden();
      this.sparkle(it.x, y, "#ffd84a", 22);
      const h = this.henAt(it.x);
      if (h) { h.startle = 0.5; audio.henCall("cackle", h.idx); }
    }
    if (it.kind === "poop") {
      audio.poop();
      this.sparkle(it.x, y, "#7a4b22", 8);
    }
  }

  private droppingImpact(it: Item) {
    this.splats.push({ x: it.x, y: this.H - 16, life: 0.8, kind: "poop" });
    this.sparkle(it.x, this.H - 20, "#73704a", 4);
    audio.impact();
  }

  private missItem(it: Item) {
    this.lives -= 1;
    this.splats.push({ x: it.x, y: this.H - 16, life: 1.4, kind: it.kind });
    // shell fragments bursting outward
    const cols =
      it.kind === "golden"
        ? ["#ffd23a", "#e39b0c", "#fff3a8"]
        : it.kind === "silver"
          ? ["#d7dee8", "#8c97a6", "#f4f7fb"]
          : (SHELLS[it.v % SHELLS.length] ?? SHELLS[0])?.shard ?? ["#efe9de", "#d9d2c4", "#ffffff"];
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * (0.15 + Math.random() * 0.7);
      const sp = 60 + Math.random() * 170;
      this.shards.push({
        x: it.x,
        y: this.H - 18,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12,
        life: 0.9 + Math.random() * 0.5,
        color: cols[i % 3] ?? "#efe9de",
        size: 3 + Math.random() * 4,
      });
    }
    audio.crack();
    audio.miss();
    // the hen above reacts with an alarmed squawk and a flap
    const hen = this.henAt(it.x);
    if (hen) { hen.startle = 0.7; audio.henCall("alarm", hen.idx); }
    if (this.lives <= 0) {
      this.lives = 0;
      this.mode = "over";
      this.emitHud();
      audio.gameOver();
      this.onGameOver(this.score);
    }
  }

  private sparkle(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 110;
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5 + Math.random() * 0.5, color, size: 1.5 + Math.random() * 2.5 });
    }
  }

  // ---------- drawing ----------
  private draw() {
    const { ctx, W, H } = this;
    ctx.clearRect(0, 0, W, H);
    // background cover
    if (this.bg.complete && this.bg.naturalWidth) {
      const s = Math.max(W / this.bg.naturalWidth, H / this.bg.naturalHeight);
      const w = this.bg.naturalWidth * s;
      const h = this.bg.naturalHeight * s;
      ctx.drawImage(this.bg, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      ctx.fillStyle = "#8fd06a";
      ctx.fillRect(0, 0, W, H);
    }
    // drifting clouds
    for (const c of this.clouds) this.drawCloud(c.x * W, c.y * H + 30, c.s * Math.min(W, 500) * 0.25);
    // swaying grass at bottom
    this.drawGrass();
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? W - 9 - Math.sin(this.clock * 0.7 + i) * 7 : 9 + Math.sin(this.clock * 0.7 + i) * 7;
      const y = this.platY + 55 + ((this.clock * 14 + i * 97) % Math.max(1, H - this.platY - 75));
      ctx.fillStyle = i % 2 ? "rgba(116,145,59,0.6)" : "rgba(211,190,102,0.65)";
      ctx.beginPath(); ctx.ellipse(x, y, 4, 1.5, Math.sin(this.clock + i), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    for (const s of this.splats) this.drawSplat(s);
    this.drawShards();

    this.drawPlatformBack();
    this.hens.forEach((h) => this.drawHen(h));
    this.drawPlatformFront();

    for (const it of this.items) this.drawItem(it);
    this.drawBasket();

    for (const q of this.parts) {
      ctx.globalAlpha = Math.min(1, q.life * 2);
      ctx.fillStyle = q.color;
      this.star(q.x, q.y, q.size);
    }
    ctx.globalAlpha = 1;
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, f.life * 1.5);
      const size = (f.big ? 34 : 26) * (1 + Math.max(0, f.life - 0.9) * 2);
      ctx.font = `700 ${size}px Fredoka, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(60,30,10,0.85)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawCloud(x: number, y: number, s: number) {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.5, s * 0.18, 0, 0, Math.PI * 2);
    ctx.ellipse(x - s * 0.2, y - s * 0.1, s * 0.22, s * 0.16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + s * 0.12, y - s * 0.14, s * 0.26, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawGrass() {
    const { ctx, W, H } = this;
    ctx.strokeStyle = "rgba(60,140,40,0.75)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const x = (i / 25) * W + ((i * 37) % 13);
      const h = 14 + ((i * 53) % 18);
      const sway = Math.sin(this.clock * 1.6 + i * 0.7) * 5;
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.quadraticCurveTo(x + sway * 0.4, H - h * 0.6, x + sway, H - h);
      ctx.stroke();
    }
  }

  private drawPlatformBack() {
    const { ctx, W } = this;
    const y = this.platY;
    // posts
    ctx.fillStyle = "#6e4523";
    ctx.fillRect(10, y, 12, 40);
    ctx.fillRect(W - 22, y, 12, 40);
    // straw nest pile behind hens
    ctx.fillStyle = "#e3bf62";
    ctx.beginPath();
    ctx.moveTo(0, y + 2);
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y - 6 - Math.abs(Math.sin(x * 0.13)) * 7);
    ctx.lineTo(W, y + 2);
    ctx.fill();
  }

  private drawPlatformFront() {
    const { ctx, W } = this;
    const y = this.platY;
    const ph = 18;
    const grd = ctx.createLinearGradient(0, y, 0, y + ph);
    grd.addColorStop(0, "#b67a42");
    grd.addColorStop(1, "#7c4b24");
    ctx.fillStyle = grd;
    ctx.fillRect(0, y, W, ph);
    ctx.strokeStyle = "rgba(70,40,15,0.6)";
    ctx.lineWidth = 1.5;
    for (let x = 60; x < W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + ph);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(40,20,5,0.35)";
    ctx.fillRect(0, y + ph, W, 3);
    // straw strands and twigs
    for (let i = 0; i < W / 5; i++) {
      const x = (i * 5 + ((i * 29) % 7)) % W;
      const a = ((i * 41) % 100) / 100 - 0.5;
      const len = 8 + ((i * 17) % 10);
      ctx.strokeStyle = i % 7 === 0 ? "#7a5530" : i % 2 ? "#f1d27a" : "#d4a845";
      ctx.lineWidth = i % 7 === 0 ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y + 2);
      ctx.lineTo(x + Math.sin(a) * len, y + 2 - Math.cos(a) * len * 0.6);
      ctx.stroke();
    }
    for (let i = 0; i < W / 30; i++) {
      const x = i * 30 + 8;
      ctx.strokeStyle = "#e9c86a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y + 2);
      ctx.lineTo(x + 6, y + 12);
      ctx.stroke();
    }
  }

  // ---------- hens: detailed feather sprites, built once per size ----------
  private buildHen(h: Hen, s: number, key: string): HenSprites {
    const R = rng(h.idx * 7919 + 17);
    const { body, light, dark } = h.pal;
    const dpr = this.dpr;
    const deep = mix(dark, "#000000", 0.3);
    const shadowOn = (c: CanvasRenderingContext2D, k = 1) => {
      c.shadowColor = `rgba(25,12,4,${0.3 * k})`;
      c.shadowBlur = s * 0.025 * dpr;
      c.shadowOffsetY = s * 0.012 * dpr;
    };
    const shade = (c: CanvasRenderingContext2D, hx: number, hy: number, hr: number, cx: number, cy: number, r0: number, r1: number, k = 0.55) => {
      c.save();
      c.globalCompositeOperation = "source-atop";
      let g = c.createRadialGradient(hx, hy, 0, hx, hy, hr);
      g.addColorStop(0, "rgba(255,248,228,0.35)");
      g.addColorStop(1, "rgba(255,248,228,0)");
      c.fillStyle = g;
      c.fillRect(-s * 2, -s * 2, s * 4, s * 4);
      g = c.createRadialGradient(cx, cy, r0, cx, cy, r1);
      g.addColorStop(0, "rgba(20,10,3,0)");
      g.addColorStop(1, `rgba(20,10,3,${k})`);
      c.fillStyle = g;
      c.fillRect(-s * 2, -s * 2, s * 4, s * 4);
      c.restore();
    };

    // ----- body + neck hackles -----
    const bodySp = makeSprite(s * 1.4, s * 1.16, s * 0.7, s * 1.06, dpr, (c) => {
      const P0 = [0, -0.84], C1 = [0.44, -0.86], C2 = [0.6, -0.25], P3 = [0.43, -0.1];
      const shape = new Path2D();
      shape.moveTo(0, -s * 0.84);
      shape.bezierCurveTo(s * 0.44, -s * 0.86, s * 0.6, -s * 0.25, s * 0.43, -s * 0.1);
      shape.quadraticCurveTo(0, -s * 0.02, -s * 0.43, -s * 0.1);
      shape.bezierCurveTo(-s * 0.6, -s * 0.25, -s * 0.44, -s * 0.86, 0, -s * 0.84);
      const g = c.createRadialGradient(-s * 0.15, -s * 0.6, s * 0.05, 0, -s * 0.4, s * 0.65);
      g.addColorStop(0, light);
      g.addColorStop(0.55, body);
      g.addColorStop(1, dark);
      c.fillStyle = g;
      c.fill(shape);

      // overlapping back feathers, lower rows first so upper ones cast shadow over them
      c.save();
      c.clip(shape);
      shadowOn(c);
      const fw = s * 0.115;
      const fh = s * 0.12;
      const step = s * 0.068;
      for (let row = 0, y = -s * 0.1; y >= -s * 0.92; row++, y -= step) {
        const lit = Math.max(0, Math.min(1, -y / (s * 0.85)));
        for (let x = -s * 0.58 + (row % 2) * fw * 0.42; x <= s * 0.58; x += fw * 0.8) {
          const col = R() < 0.5 ? mix(body, light, 0.05 + R() * 0.5 * lit) : mix(body, dark, R() * 0.4 * (1.2 - lit));
          feather(c, x + (R() - 0.5) * fw * 0.3, y - fh * 0.6 + (R() - 0.5) * s * 0.015, fw * (0.9 + R() * 0.25), fh, col, deep, -(x / s) * 0.7 + (R() - 0.5) * 0.2, h.speckle && R() < 0.6);
        }
      }
      c.restore();

      // soft fringe feathers breaking the outline along the flanks
      shadowOn(c, 0.7);
      const bez = (t: number, i: 0 | 1) => {
        const u = 1 - t;
        return (u * u * u * (P0[i] ?? 0) + 3 * u * u * t * (C1[i] ?? 0) + 3 * u * t * t * (C2[i] ?? 0) + t * t * t * (P3[i] ?? 0)) * s;
      };
      for (const side of [-1, 1]) {
        for (let t = 0.3; t <= 0.96; t += 0.09) {
          const x = bez(t, 0) * side;
          const y = bez(t, 1);
          feather(c, x - side * s * 0.035, y - s * 0.03, s * 0.08, s * 0.085, mix(body, dark, 0.15 + R() * 0.25), deep, -side * (0.6 + t * 0.4), h.speckle && R() < 0.5);
        }
      }
      // fluffy underside (leaves gaps where the legs come out)
      for (let i = 0; i < 12; i++) {
        const x = (-0.38 + i * 0.07) * s;
        if (Math.abs(Math.abs(x) - s * 0.13) < s * 0.045) continue;
        const yb = (-0.06 - 0.04 * (x / (s * 0.43)) ** 2) * s;
        feather(c, x, yb - s * 0.075, s * 0.085, s * 0.085, mix(body, light, 0.15 + R() * 0.3), mix(body, dark, 0.5), -(x / s) * 0.9);
      }
      c.shadowColor = "transparent";
      shade(c, -s * 0.18, -s * 0.66, s * 0.5, -s * 0.05, -s * 0.48, s * 0.28, s * 0.68);

      // neck hackles drape over the back of the head
      const neck = new Path2D();
      neck.moveTo(-s * 0.22, -s * 0.66);
      neck.quadraticCurveTo(-s * 0.17, -s * 0.84, -s * 0.13, -s * 0.92);
      neck.quadraticCurveTo(0, -s * 0.97, s * 0.13, -s * 0.92);
      neck.quadraticCurveTo(s * 0.17, -s * 0.84, s * 0.22, -s * 0.66);
      neck.quadraticCurveTo(0, -s * 0.58, -s * 0.22, -s * 0.66);
      shadowOn(c, 0.9);
      const ng = c.createLinearGradient(0, -s * 0.97, 0, -s * 0.62);
      ng.addColorStop(0, light);
      ng.addColorStop(1, body);
      c.fillStyle = ng;
      c.fill(neck);
      c.save();
      c.clip(neck);
      shadowOn(c, 0.6);
      for (let y = -s * 0.68; y >= -s * 0.99; y -= s * 0.04) {
        for (let x = -s * 0.22; x <= s * 0.22; x += s * 0.038) {
          feather(c, x + (R() - 0.5) * s * 0.01, y, s * 0.05, s * 0.13, mix(body, R() < 0.6 ? light : dark, R() * 0.45), mix(dark, "#000000", 0.1), -(x / s) * 1.3);
        }
      }
      c.shadowColor = "transparent";
      const sg = c.createLinearGradient(-s * 0.22, 0, s * 0.22, 0);
      sg.addColorStop(0, "rgba(20,10,3,0.4)");
      sg.addColorStop(0.35, "rgba(20,10,3,0)");
      sg.addColorStop(0.65, "rgba(20,10,3,0)");
      sg.addColorStop(1, "rgba(20,10,3,0.45)");
      c.fillStyle = sg;
      c.fill(neck);
      c.restore();
    });

    // ----- folded wing (right side; mirrored for the left) -----
    const u = s * 0.8;
    const wingSp = makeSprite(u * 0.5, u * 0.78, u * 0.25, u * 0.1, dpr, (c) => {
      const shape = new Path2D();
      shape.moveTo(0, -u * 0.04);
      shape.bezierCurveTo(u * 0.15, -u * 0.05, u * 0.17, u * 0.2, u * 0.1, u * 0.42);
      shape.quadraticCurveTo(u * 0.05, u * 0.58, -u * 0.01, u * 0.62);
      shape.quadraticCurveTo(-u * 0.1, u * 0.42, -u * 0.12, u * 0.18);
      shape.bezierCurveTo(-u * 0.13, u * 0.02, -u * 0.08, -u * 0.04, 0, -u * 0.04);
      c.save();
      c.shadowColor = "rgba(20,10,3,0.35)";
      c.shadowBlur = u * 0.04 * dpr;
      c.shadowOffsetY = u * 0.015 * dpr;
      c.fillStyle = mix(body, dark, 0.45);
      c.fill(shape);
      c.restore();
      c.save();
      c.clip(shape);
      shadowOn(c);
      // long flight feathers
      for (let i = 0; i < 6; i++) {
        feather(c, -u * 0.1 + i * u * 0.042, u * 0.15 + i * u * 0.012, u * 0.075, u * 0.46 - i * u * 0.02, mix(dark, body, 0.15 + R() * 0.35), deep, 0.12 - i * 0.04);
      }
      // covert feathers
      for (let y = u * 0.3; y >= -u * 0.08; y -= u * 0.055) {
        for (let x = -u * 0.13; x <= u * 0.16; x += u * 0.062) {
          feather(c, x + (R() - 0.5) * u * 0.02, y, u * 0.082, u * 0.095, mix(body, R() < 0.5 ? light : dark, R() * 0.35), deep, -0.1, h.speckle && R() < 0.5);
        }
      }
      c.restore();
      c.shadowColor = "transparent";
      shade(c, -u * 0.06, u * 0.05, u * 0.3, -u * 0.04, u * 0.15, u * 0.18, u * 0.5, 0.5);
    });

    // ----- tail fan + vent fluff -----
    const tailSp = makeSprite(s * 0.9, s * 0.66, s * 0.45, s * 0.56, dpr, (c) => {
      const angs = [-0.55, 0.55, -0.37, 0.37, -0.18, 0.18, 0];
      for (const a of angs) {
        const L = s * 0.46 * (1 - Math.abs(a) * 0.32);
        const w = s * 0.11;
        c.save();
        c.rotate(a);
        shadowOn(c, 1.6);
        const p = new Path2D();
        p.moveTo(-w * 0.32, 0);
        p.bezierCurveTo(-w * 0.62, -L * 0.5, -w * 0.5, -L * 0.92, w * 0.06, -L);
        p.bezierCurveTo(w * 0.55, -L * 0.88, w * 0.6, -L * 0.5, w * 0.32, 0);
        p.closePath();
        const g = c.createLinearGradient(0, 0, 0, -L);
        g.addColorStop(0, mix(body, dark, 0.2));
        g.addColorStop(0.5, mix(body, dark, 0.55 + R() * 0.2));
        g.addColorStop(1, deep);
        c.fillStyle = g;
        c.fill(p);
        c.shadowColor = "transparent";
        if (h.idx === 3) {
          // iridescent green sheen on the black hen
          c.fillStyle = "rgba(70,150,110,0.22)";
          c.fill(p);
        }
        // rounded volume: lit left vane, shaded right vane, crisp edge
        const vg = c.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
        vg.addColorStop(0, "rgba(255,245,225,0.22)");
        vg.addColorStop(0.5, "rgba(255,245,225,0)");
        vg.addColorStop(1, "rgba(15,8,2,0.3)");
        c.fillStyle = vg;
        c.fill(p);
        c.strokeStyle = "rgba(15,8,2,0.35)";
        c.lineWidth = Math.max(0.5, s * 0.006);
        c.stroke(p);
        c.save();
        c.clip(p);
        c.strokeStyle = "rgba(0,0,0,0.13)";
        c.lineWidth = Math.max(0.5, s * 0.005);
        for (let k = 1; k < 9; k++) {
          const yy = -L * (k / 9);
          c.beginPath();
          c.moveTo(0, yy);
          c.lineTo(-w * 0.5, yy + L * 0.08);
          c.moveTo(0, yy);
          c.lineTo(w * 0.5, yy + L * 0.08);
          c.stroke();
        }
        c.restore();
        c.strokeStyle = "rgba(255,255,255,0.28)";
        c.lineWidth = Math.max(0.6, s * 0.009);
        c.beginPath();
        c.moveTo(0, -L * 0.05);
        c.quadraticCurveTo(-w * 0.04, -L * 0.5, w * 0.04, -L * 0.94);
        c.stroke();
        c.restore();
      }
      shadowOn(c, 0.8);
      for (let i = 0; i < 16; i++) {
        const a = (R() - 0.5) * 2.4;
        feather(c, Math.sin(a) * s * 0.13, -s * 0.07 + R() * s * 0.08, s * 0.1, s * 0.1, mix(body, light, 0.2 + R() * 0.4), mix(body, dark, 0.4), a * 0.5, h.speckle && R() < 0.5);
      }
      c.shadowColor = "transparent";
      shade(c, -s * 0.1, -s * 0.3, s * 0.35, 0, -s * 0.22, s * 0.2, s * 0.5, 0.35);
    });

    return { key, body: bodySp, wing: wingSp, tail: tailSp };
  }

  private blit(sp: Sprite) {
    this.ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.w, sp.h);
  }

  private drawHen(h: Hen) {
    const ctx = this.ctx;
    const s = this.henSize;
    const t = this.clock;
    const key = `${Math.round(s * 10)}|${this.dpr}`;
    let sp = this.henCache.get(h.idx);
    if (!sp || sp.key !== key) {
      sp = this.buildHen(h, s, key);
      this.henCache.set(h.idx, sp);
    }
    const p = h.lay >= 0 ? h.lay : 0;
    const push = Math.sin(Math.PI * p);
    const st = h.startle > 0 ? Math.min(1, h.startle / 0.7) : 0;
    const hop = st > 0 ? Math.abs(Math.sin(st * Math.PI * 3)) * s * 0.07 * st : 0;
    const sx = 1 + push * 0.04;
    const sy = 1 - push * 0.06 + Math.sin(t * 2.2 + h.phase) * 0.015;
    const rot = Math.sin(t * 1.3 + h.phase) * 0.035 + (h.lay >= 0 ? Math.sin(p * Math.PI * 6) * 0.05 : 0) + (st > 0 ? Math.sin(t * 25) * 0.04 * st : 0);

    ctx.save();
    ctx.translate(h.x, this.platY - 2);
    // soft contact shadow on the straw
    const shG = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.48);
    shG.addColorStop(0, "rgba(50,28,8,0.38)");
    shG.addColorStop(1, "rgba(50,28,8,0)");
    ctx.fillStyle = shG;
    ctx.save();
    ctx.scale(1, 0.18);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.drawLegs(s, hop);
    ctx.translate(0, -hop);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    this.drawHead(h, s, t, st);
    this.blit(sp.body);

    // wings: lift while laying, flap when startled
    const flap = h.lay >= 0 ? push * 0.3 : Math.sin(t * 0.9 + h.phase) * 0.03;
    const sflap = st > 0 ? (0.5 + 0.5 * Math.sin(t * 38)) * 0.9 * st : 0;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * s * 0.34, -s * 0.62);
      ctx.scale(side, 1);
      ctx.rotate(0.1 - flap - sflap);
      this.blit(sp.wing);
      ctx.restore();
    }

    // tail fan wiggle
    const wig = Math.sin(t * 5 + h.phase) * 0.06 + (h.lay >= 0 ? Math.sin(p * Math.PI * 8) * 0.18 : 0) + (st > 0 ? Math.sin(t * 30) * 0.12 * st : 0);
    ctx.save();
    ctx.translate(0, -s * 0.36);
    ctx.rotate(wig);
    this.blit(sp.tail);
    ctx.restore();
    ctx.restore();
  }

  private drawLegs(s: number, hop: number) {
    const ctx = this.ctx;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * s * 0.13, 0);
      const top = -s * 0.12 - hop;
      const g = ctx.createLinearGradient(-s * 0.03, 0, s * 0.03, 0);
      g.addColorStop(0, "#b8761a");
      g.addColorStop(0.45, "#f3bd45");
      g.addColorStop(1, "#a86a14");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.028, top);
      ctx.lineTo(s * 0.028, top);
      ctx.lineTo(s * 0.017, s * 0.02);
      ctx.lineTo(-s * 0.017, s * 0.02);
      ctx.closePath();
      ctx.fill();
      // scales
      ctx.strokeStyle = "rgba(110,60,8,0.55)";
      ctx.lineWidth = Math.max(0.5, s * 0.007);
      for (let y = top + s * 0.03; y < s * 0.01; y += s * 0.022) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.02, y);
        ctx.quadraticCurveTo(0, y + s * 0.008, s * 0.02, y);
        ctx.stroke();
      }
      // toes gripping the straw
      ctx.strokeStyle = "#d4952a";
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, s * 0.022);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.015);
      ctx.lineTo(side * s * 0.012, s * 0.055);
      for (const a of [-0.9, 0, 0.9]) {
        ctx.moveTo(0, s * 0.02);
        ctx.lineTo(Math.sin(a) * s * 0.055, s * 0.012);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawHead(h: Hen, s: number, t: number, st: number) {
    const ctx = this.ctx;
    // mostly looking away; now and then she glances to one side
    const raw = Math.sin(t * 0.37 + h.phase * 2.3);
    let turn = Math.sign(raw) * (Math.max(0, Math.abs(raw) - 0.55) / 0.45);
    if (st > 0) turn = Math.sin(t * 14 + h.phase) * 0.9;
    const at = Math.abs(turn);
    const side = turn >= 0 ? 1 : -1;
    const bob = Math.sin(t * 3 + h.phase) * s * 0.02;
    const hr = s * 0.16;
    ctx.save();
    ctx.translate(turn * s * 0.03, -s * 0.93 + bob);

    // serrated single comb (thin blade from behind, full profile when turned)
    ctx.save();
    ctx.translate(side * at * s * 0.025, 0);
    ctx.scale(side * (0.22 + 0.78 * at), 1);
    const pts: [number, number][] = [
      [-0.11, -0.1], [-0.1, -0.18], [-0.075, -0.15], [-0.055, -0.235], [-0.025, -0.17], [0.005, -0.26],
      [0.03, -0.18], [0.058, -0.245], [0.08, -0.165], [0.105, -0.2], [0.12, -0.09],
    ];
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
    ctx.closePath();
    const cg = ctx.createLinearGradient(0, -s * 0.26, 0, -s * 0.08);
    cg.addColorStop(0, "#ef5141");
    cg.addColorStop(1, "#a51d17");
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.restore();

    // beak and wattle peek out on the side she turns to
    if (at > 0.2) {
      ctx.save();
      ctx.scale(side, 1);
      const L = s * 0.1 * at;
      const bg = ctx.createLinearGradient(0, -s * 0.04, 0, s * 0.03);
      bg.addColorStop(0, "#f2c66a");
      bg.addColorStop(1, "#a8701f");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(s * 0.1, -s * 0.035);
      ctx.quadraticCurveTo(s * 0.13 + L * 0.6, -s * 0.045, s * 0.13 + L, s * 0.01);
      ctx.quadraticCurveTo(s * 0.13 + L * 0.4, s * 0.03, s * 0.1, s * 0.03);
      ctx.closePath();
      ctx.fill();
      const wg = ctx.createRadialGradient(s * 0.1, s * 0.08, 0, s * 0.1, s * 0.1, s * 0.07);
      wg.addColorStop(0, "#e2443a");
      wg.addColorStop(1, "#9c1c16");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(s * 0.09 + L * 0.3, s * 0.1, s * (0.012 + 0.025 * at), s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // feathered head
    const hg = ctx.createRadialGradient(-hr * 0.35, -hr * 0.45, hr * 0.1, 0, 0, hr * 1.1);
    hg.addColorStop(0, h.pal.light);
    hg.addColorStop(0.6, h.pal.body);
    hg.addColorStop(1, h.pal.dark);
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, 0, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = Math.max(0.5, s * 0.008);
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.arc((k - 2) * hr * 0.35, -hr * 0.2 + (k % 2) * hr * 0.25, hr * 0.28, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawItem(it: Item) {
    const ctx = this.ctx;
    const r = this.itemR(it.kind) * (0.3 + 0.7 * it.grow);
    ctx.save();
    ctx.translate(it.x, it.y);
    if (it.kind === "golden") {
      const pulse = 1 + Math.sin(this.clock * 8) * 0.12;
      const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4 * pulse);
      glow.addColorStop(0, "rgba(255,220,80,0.7)");
      glow.addColorStop(1, "rgba(255,220,80,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.4 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === "silver") {
      const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.8);
      glow.addColorStop(0, "rgba(220,235,255,0.5)");
      glow.addColorStop(1, "rgba(220,235,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (it.kind === "poop") {
      ctx.rotate(Math.sin(it.rot) * 0.28);
      ctx.scale(1 + Math.sin(this.clock * 9 + it.x) * 0.035, 1);
      this.drawPoop(r, it.v);
    } else {
      // gentle wobble instead of spinning, so the baked-in lighting stays natural
      ctx.rotate(Math.sin(it.rot) * 0.35);
      const full = this.itemR(it.kind);
      const sp = this.eggSprite(it.kind, it.v, full);
      const k = r / full;
      ctx.drawImage(sp.c, -sp.ox * k, -sp.oy * k, sp.w * k, sp.h * k);
      if (it.kind !== "normal") {
        ctx.rotate(-Math.sin(it.rot) * 0.35);
        const tw = (Math.sin(this.clock * 10 + it.x) + 1) / 2;
        ctx.fillStyle = `rgba(255,255,255,${0.5 + tw * 0.5})`;
        this.star(r * 0.42, -r * 0.6, 2 + tw * (it.kind === "golden" ? 4 : 2.5));
      }
    }
    ctx.restore();
  }

  // Realistic egg rendered once per kind/colour/size and reused every frame.
  private eggSprite(kind: ItemKind, v: number, r: number): Sprite {
    const key = `${kind}|${kind === "normal" ? v : 0}|${Math.round(r * 10)}|${this.dpr}`;
    const hit = this.eggCache.get(key);
    if (hit) return hit;
    const R = rng(v * 131 + kind.length * 17 + 5);
    const sp = makeSprite(r * 2, r * 2.3, r, r * 1.15, this.dpr, (c) => {
      // true egg profile: narrower top, fuller bottom
      const path = new Path2D();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const y = -Math.cos(a);
        const x = Math.sin(a) * (1 + 0.13 * y);
        const px = x * r * 0.76;
        const py = y * r * 1.04;
        if (i === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
      path.closePath();
      c.save();
      c.clip(path);
      const box = () => c.fillRect(-r, -r * 1.2, r * 2, r * 2.4);
      if (kind === "normal") {
        const sh = SHELLS[v % SHELLS.length] ?? SHELLS[0];
        if (!sh) return;
        let g = c.createRadialGradient(-r * 0.32, -r * 0.42, r * 0.05, -r * 0.1, -r * 0.1, r * 1.35);
        g.addColorStop(0, sh.hi);
        g.addColorStop(0.45, sh.base);
        g.addColorStop(1, sh.lo);
        c.fillStyle = g;
        box();
        // matte shell grain
        for (let i = 0; i < 320; i++) {
          c.fillStyle = R() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(60,35,15,0.07)";
          c.beginPath();
          c.arc((R() - 0.5) * r * 1.6, (R() - 0.5) * r * 2.1, r * (0.012 + R() * 0.02), 0, Math.PI * 2);
          c.fill();
        }
        // faint natural speckles
        const n = v % 3 === 0 ? 18 : v % 3 === 1 ? 10 : 4;
        for (let i = 0; i < n; i++) {
          c.fillStyle = mix(sh.spot, sh.spot, 0, 0.12 + R() * 0.22);
          c.beginPath();
          c.ellipse((R() - 0.5) * r * 1.3, (R() - 0.5) * r * 1.8, r * (0.015 + R() * 0.035), r * (0.012 + R() * 0.025), R() * 3, 0, Math.PI * 2);
          c.fill();
        }
        // core shadow toward the edges
        g = c.createRadialGradient(-r * 0.12, -r * 0.22, r * 0.5, -r * 0.05, -r * 0.1, r * 1.15);
        g.addColorStop(0, mix(sh.lo, sh.lo, 0, 0));
        g.addColorStop(1, mix(sh.lo, sh.lo, 0, 0.6));
        c.fillStyle = g;
        box();
      } else {
        const m =
          kind === "golden"
            ? { top: "#fff6cc", mid: "#eab53a", band: "#8a5806", ground: "#f4c955", edge: "#5a3900" }
            : { top: "#ffffff", mid: "#b4bec9", band: "#566170", ground: "#d6cfbf", edge: "#3a424d" };
        // polished metal: reflects bright sky above, dark horizon, warm ground below
        let g = c.createLinearGradient(0, -r * 1.04, 0, r * 1.04);
        g.addColorStop(0, m.top);
        g.addColorStop(0.32, m.mid);
        g.addColorStop(0.5, m.band);
        g.addColorStop(0.74, m.ground);
        g.addColorStop(1, m.band);
        c.fillStyle = g;
        box();
        g = c.createLinearGradient(-r * 0.8, 0, r * 0.8, 0);
        g.addColorStop(0, mix(m.edge, m.edge, 0, 0.6));
        g.addColorStop(0.32, mix(m.edge, m.edge, 0, 0));
        g.addColorStop(0.68, mix(m.edge, m.edge, 0, 0));
        g.addColorStop(1, mix(m.edge, m.edge, 0, 0.65));
        c.fillStyle = g;
        box();
        // soft side window reflection
        c.fillStyle = "rgba(255,255,255,0.18)";
        c.beginPath();
        c.ellipse(r * 0.42, -r * 0.05, r * 0.08, r * 0.38, 0.15, 0, Math.PI * 2);
        c.fill();
      }
      // warm bounce light along the lower right rim
      let g = c.createRadialGradient(r * 0.4, r * 0.8, 0, r * 0.4, r * 0.8, r * 0.6);
      g.addColorStop(0, "rgba(255,240,215,0.22)");
      g.addColorStop(1, "rgba(255,240,215,0)");
      c.fillStyle = g;
      box();
      // soft specular highlight
      c.save();
      c.translate(-r * 0.3, -r * 0.5);
      c.rotate(-0.45);
      c.scale(0.62, 1);
      const metal = kind !== "normal";
      g = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.36);
      g.addColorStop(0, `rgba(255,255,255,${metal ? 0.95 : 0.7})`);
      g.addColorStop(metal ? 0.3 : 0.4, `rgba(255,255,255,${metal ? 0.55 : 0.22})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
      c.restore();
    });
    this.eggCache.set(key, sp);
    return sp;
  }

  // Small irregular waste with a chalky urate cap, never a stacked cartoon coil.
  private drawPoop(r: number, variant = 0) {
    const key = `dropping|${variant}|${Math.round(r * 10)}|${this.dpr}`;
    let sp = this.eggCache.get(key);
    if (!sp) {
      const R = rng(variant * 8191 + 43);
      sp = makeSprite(r * 2.2, r * 2, r * 1.1, r, this.dpr, (c) => {
        const waste = new Path2D();
        for (let i = 0; i <= 32; i++) {
          const a = i / 32 * Math.PI * 2;
          const k = 0.85 + Math.sin(a * 3 + variant) * 0.12 + Math.cos(a * 5) * 0.06;
          const x = Math.cos(a) * r * 0.86 * k;
          const y = Math.sin(a) * r * 0.58 * k;
          if (!i) waste.moveTo(x, y); else waste.lineTo(x, y);
        }
        waste.closePath();
        const brown = variant === 1 ? "#676344" : variant === 2 ? "#706046" : "#69533d";
        const g = c.createRadialGradient(-r * 0.3, -r * 0.25, 0, r * 0.1, r * 0.15, r);
        g.addColorStop(0, mix(brown, "#b7a685", 0.45));
        g.addColorStop(0.5, brown);
        g.addColorStop(1, "#343624");
        c.fillStyle = g;
        c.fill(waste);
        c.save(); c.clip(waste);
        // Broken, off-white urate portion blending into the dark waste.
        c.fillStyle = "#e6e3d3";
        c.beginPath();
        c.moveTo(-r * 0.68, -r * 0.23);
        c.bezierCurveTo(-r * 0.4, -r * 0.72, r * 0.18, -r * 0.5, r * 0.26, -r * 0.24);
        c.bezierCurveTo(r * 0.1, -r * 0.15, r * 0.42, r * 0.02, r * 0.05, r * 0.08);
        c.bezierCurveTo(-r * 0.12, -r * 0.01, -r * 0.26, r * 0.24, -r * 0.36, -r * 0.03);
        c.quadraticCurveTo(-r * 0.62, r * 0.1, -r * 0.68, -r * 0.23);
        c.fill();
        for (let i = 0; i < 70; i++) {
          c.fillStyle = i % 3 === 0 ? "rgba(245,242,222,0.3)" : "rgba(30,35,17,0.22)";
          c.beginPath();
          c.ellipse((R() - 0.5) * r * 1.7, (R() - 0.5) * r * 1.2, r * (0.015 + R() * 0.04), r * 0.025, R() * 3, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = "rgba(255,255,239,0.45)"; c.lineWidth = r * 0.05;
        c.beginPath(); c.ellipse(-r * 0.29, -r * 0.25, r * 0.16, r * 0.05, -0.3, Math.PI, Math.PI * 2); c.stroke();
        c.restore();
      });
      this.eggCache.set(key, sp);
    }
    this.blit(sp);
  }

  private drawSplat(s: Splat) {
    const ctx = this.ctx;
    ctx.globalAlpha = Math.min(1, s.life);
    if (s.kind === "poop") {
      ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1.25, 0.3);
      this.drawPoop(15, Math.floor(s.x) % 3);
      ctx.restore(); ctx.globalAlpha = 1; return;
    }
    ctx.fillStyle = s.kind === "golden" ? "#ffcf3a" : s.kind === "silver" ? "#c9d2de" : "#fffaf0";
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffb100";
    ctx.beginPath();
    ctx.arc(s.x + 3, s.y - 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private drawShards() {
    const ctx = this.ctx;
    for (const s of this.shards) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.life * 2);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(-s.size, s.size * 0.6);
      ctx.lineTo(s.size, s.size * 0.3);
      ctx.lineTo(0, -s.size);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(120,90,50,0.6)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private basketSprite(): Sprite {
    const w = this.basketW;
    const h = w * 0.22;
    const key = `basket|${w}|${this.dpr}`;
    const hit = this.eggCache.get(key);
    if (hit) return hit;
    const sp = makeSprite(w + 16, h + w * 0.32 + 20, w / 2 + 8, w * 0.15 + 4, this.dpr, (c) => {
      const body = new Path2D();
      body.moveTo(-w * 0.49, 0);
      body.bezierCurveTo(-w * 0.47, h * 0.8, -w * 0.36, h, -w * 0.27, h);
      body.quadraticCurveTo(0, h * 1.12, w * 0.27, h);
      body.bezierCurveTo(w * 0.36, h, w * 0.47, h * 0.8, w * 0.49, 0);
      body.closePath();
      const g = c.createLinearGradient(-w / 2, -h, w / 2, h);
      g.addColorStop(0, "#d3ae77"); g.addColorStop(0.5, "#b48750"); g.addColorStop(1, "#77512d");
      c.fillStyle = g; c.fill(body);
      c.save(); c.clip(body);
      // Fine alternating over/under reeds: each crossing has its own lit edge.
      const cell = w / 22;
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 23; col++) {
          const x = -w / 2 + col * cell;
          const y = row * h / 6;
          const vertical = (row + col) % 2 === 0;
          c.fillStyle = vertical ? "#8b6239" : "#c39b65";
          c.fillRect(x, y, cell - 0.4, h / 6 - 0.5);
          c.strokeStyle = vertical ? "rgba(233,201,146,0.65)" : "rgba(66,43,20,0.45)";
          c.lineWidth = 0.7; c.beginPath();
          c.moveTo(x + 1, y + 0.7);
          c.lineTo(vertical ? x + 1 : x + cell - 1, vertical ? y + h / 6 : y + 0.7);
          c.stroke();
        }
      }
      c.restore();
      const inner = c.createLinearGradient(0, -w * 0.12, 0, w * 0.08);
      inner.addColorStop(0, "#6d4d2f"); inner.addColorStop(1, "#b49160");
      c.fillStyle = inner; c.beginPath(); c.ellipse(0, 0, w * 0.47, w * 0.115, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#795333"; c.lineWidth = 5;
      c.beginPath(); c.ellipse(0, 0, w * 0.48, w * 0.12, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "#dfbd87"; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, -1, w * 0.48, w * 0.12, 0, Math.PI, Math.PI * 2); c.stroke();
    });
    this.eggCache.set(key, sp);
    return sp;
  }

  private drawBasket() {
    const ctx = this.ctx;
    const w = this.basketW;
    ctx.save(); ctx.translate(this.bx, this.basketY);
    // Reward is local to the basket so falling objects remain unobscured.
    if (this.reward > 0) {
      const g = ctx.createRadialGradient(0, -12, 0, 0, -12, w * 0.8);
      g.addColorStop(0, `rgba(255,223,102,${this.reward * 0.5})`); g.addColorStop(1, "rgba(255,223,102,0)");
      ctx.fillStyle = g; ctx.fillRect(-w, -w, w * 2, w * 2);
    }
    ctx.fillStyle = "rgba(37,48,15,0.22)";
    ctx.beginPath(); ctx.ellipse(0, w * 0.28, w * 0.49, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Tiny vertical spring only: opening width and collision rim stay stable.
    ctx.translate(0, Math.sin(this.bounce * Math.PI) * 2);
    this.blit(this.basketSprite());
    for (let i = 0; i < this.collected.length; i++) {
      const egg = this.collected[i];
      if (!egg) continue;
      const r = Math.min(12, w * 0.13);
      const sp = this.eggSprite(egg.kind, egg.v, r);
      const hop = Math.exp(-egg.age * 9) * Math.sin(egg.age * 23) * 9;
      ctx.save(); ctx.translate((i - (this.collected.length - 1) / 2) * r * 1.5, -r * 0.35 - hop);
      ctx.rotate((i % 2 ? 1 : -1) * 0.18); this.blit(sp); ctx.restore();
    }
    // Low front rim in front of eggs, leaving their tops visible.
    ctx.lineCap = "round"; ctx.strokeStyle = "#8c653c"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.48, w * 0.12, 0, 0, Math.PI); ctx.stroke();
    ctx.strokeStyle = "#ddba82"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, -1, w * 0.48, w * 0.12, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
  }

  private star(x: number, y: number, s: number) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x, y - s * 2);
    ctx.quadraticCurveTo(x, y, x + s * 2, y);
    ctx.quadraticCurveTo(x, y, x, y + s * 2);
    ctx.quadraticCurveTo(x, y, x - s * 2, y);
    ctx.quadraticCurveTo(x, y, x, y - s * 2);
    ctx.fill();
  }
}
