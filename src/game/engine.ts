import { audio } from "./audio";
import { GY } from "./levels";
import { render } from "./render";
import {
  INVULNERABLE_SECONDS,
  SCORE,
  STARTING_LIVES,
  canFinishLevel,
  canSmash,
  eggsStillNeeded,
  finalScore,
  rockHurts,
  takeHit,
  transformAt,
} from "./rules";
import type {
  BreakableDef,
  EngineEvent,
  Form,
  HudState,
  LevelDef,
  Rect,
  SolidKind,
  StationDef,
  Trail,
} from "./types";

export const R = 18;
export const VIEW_H = 540;

interface FormPhys {
  maxSpeed: number;
  accel: number;
  airAccel: number;
  friction: number;
  gravity: number;
  jump: number;
  maxFall: number;
}

const PHYS: Record<Form | "stoneWater", FormPhys> = {
  normal: {
    maxSpeed: 300,
    accel: 1500,
    airAccel: 1050,
    friction: 1700,
    gravity: 1800,
    jump: 720,
    maxFall: 950,
  },
  stone: {
    maxSpeed: 190,
    accel: 900,
    airAccel: 650,
    friction: 1500,
    gravity: 2300,
    jump: 560,
    maxFall: 1100,
  },
  stoneWater: {
    maxSpeed: 150,
    accel: 700,
    airAccel: 600,
    friction: 900,
    gravity: 600,
    jump: 360,
    maxFall: 170,
  },
  balloon: {
    maxSpeed: 230,
    accel: 900,
    airAccel: 800,
    friction: 900,
    gravity: 420,
    jump: 260,
    maxFall: 130,
  },
};

const SPRING_POWER = { 1: 900, 2: 1100, 3: 1350 } as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: SolidKind;
  oneWay?: boolean;
  /** Movement during the current frame (dynamic bodies only). */
  dx: number;
  dy: number;
  prevY: number;
  /** Conveyor belt speed (units per second). */
  belt?: number;
  /** Index into `breakables` when this box is a cracked block. */
  brk?: number;
}

export interface BreakRt {
  box: Box;
  def: BreakableDef;
  broken: boolean;
}

export interface GateRt {
  box: Box;
  def: Rect;
  /** 0 = closed, 1 = fully lowered into the floor. */
  open: number;
  opening: boolean;
}

export interface RockRt {
  x: number;
  y: number;
  homeY: number;
  vy: number;
  state: "hang" | "shake" | "fall" | "gone";
  t: number;
}

/** Size of a falling rock. */
export const ROCK = 40;

export interface CrusherRt {
  box: Box;
  topY: number;
  drop: number;
  wait: number;
  phase: "up" | "shake" | "fall" | "down" | "rise";
  t: number;
  vy: number;
}

export interface EnemyRt {
  kind: "bug" | "bouncer" | "spiky";
  x: number;
  y: number;
  baseY: number;
  minX: number;
  maxX: number;
  vx: number;
  w: number;
  h: number;
  alive: boolean;
  deadT: number;
  t: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
  shape: "dot" | "star" | "ring" | "shard";
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  form: Form;
  onGround: boolean;
  ground: Box | null;
  coyote: number;
  jumpBuffer: number;
  jumpCut: boolean;
  swimJump: boolean;
  rot: number;
  sx: number;
  sy: number;
  invuln: number;
  dead: number;
  inDeep: boolean;
  inShallow: boolean;
  wobble: number;
}

export interface Input {
  left: boolean;
  right: boolean;
  jump: boolean;
  ability: boolean;
}

export interface EngineOptions {
  onHud: (hud: HudState) => void;
  onEvent: (e: EngineEvent) => void;
  trail: Trail;
}

export class Engine {
  level: LevelDef;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  opts: EngineOptions;
  input: Input = { left: false, right: false, jump: false, ability: false };
  private prevJump = false;
  private jumpEdge = false;
  /** Remembers quick taps that start and end between two frames. */
  private latch = { jump: false, ability: false };
  private prevAbility = false;

  statics: Box[] = [];
  platforms: { box: Box; def: LevelDef["moving"][number] }[] = [];
  swings: { box: Box; def: LevelDef["swings"][number]; angle: number }[] = [];
  stones: { box: Box; def: LevelDef["stones"][number] }[] = [];
  crushers: CrusherRt[] = [];
  enemies: EnemyRt[] = [];
  breakables: BreakRt[] = [];
  gates: GateRt[] = [];
  buttonsOn: boolean[] = [];
  rocks: RockRt[] = [];
  /** How solid each secret wall looks right now (1 = fully hiding the room). */
  secretAlpha: number[] = [];
  secretFound: boolean[] = [];
  springAnim: number[] = [];
  eggsTaken: boolean[] = [];
  starsTaken: boolean[] = [];
  checkpointsOn: boolean[] = [];
  lastCheckpoint = -1;
  particles: Particle[] = [];
  floats: FloatText[] = [];
  trailPts: { x: number; y: number; life: number }[] = [];

  player!: Player;
  lives = STARTING_LIVES;
  score = 0;
  time = 0;
  paused = false;
  won = false;
  wonT = 0;
  over = false;
  flagRaise = 0;
  cam = { x: 0, y: 0 };
  viewW = 960;
  viewH = VIEW_H;
  scale = 1;
  dpr = 1;
  shake = 0;
  nearStation: StationDef | null = null;
  private lastToast = -10;
  private raf = 0;
  private lastT = 0;
  private hudKey = "";
  private keyDown = (e: KeyboardEvent) => this.onKey(e, true);
  private keyUp = (e: KeyboardEvent) => this.onKey(e, false);
  private onBlur = () => {
    this.input = { left: false, right: false, jump: false, ability: false };
  };

  constructor(canvas: HTMLCanvasElement, level: LevelDef, opts: EngineOptions) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");
    this.ctx = ctx;
    this.level = level;
    this.opts = opts;
    this.reset();
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.onBlur);
  }

  // -------------------------------------------------------------------------
  reset() {
    const l = this.level;
    const mk = (
      x: number,
      y: number,
      w: number,
      h: number,
      kind: SolidKind,
      oneWay = false,
    ): Box => ({
      x,
      y,
      w,
      h,
      kind,
      oneWay,
      dx: 0,
      dy: 0,
      prevY: y,
    });
    this.statics = l.solids.map((s) => {
      const b = mk(s.x, s.y, s.w, s.h, s.kind, !!s.oneWay);
      if (s.belt) b.belt = s.belt;
      return b;
    });
    this.breakables = l.breakables.map((def, i) => {
      const box = mk(def.x, def.y, def.w, def.h, "rock");
      box.brk = i;
      return { def, box, broken: false };
    });
    this.gates = l.gates.map((def) => ({
      def,
      box: mk(def.x, def.y, def.w, def.h, "metal"),
      open: 0,
      opening: false,
    }));
    this.buttonsOn = l.buttons.map(() => false);
    this.rocks = l.rockfalls.map((r) => ({
      x: r.x,
      y: r.y,
      homeY: r.y,
      vy: 0,
      state: "hang",
      t: 0,
    }));
    this.secretAlpha = l.secrets.map(() => 1);
    this.secretFound = l.secrets.map(() => false);
    this.platforms = l.moving.map((def) => ({
      def,
      box: mk(def.x, def.y, def.w, 18, "wood", true),
    }));
    this.swings = l.swings.map((def) => ({
      def,
      angle: 0,
      box: mk(def.px - def.w / 2, def.py + def.len, def.w, 18, "wood", true),
    }));
    this.stones = l.stones.map((def) => ({ def, box: mk(def.x, def.y, def.w, def.h, "rock") }));
    this.crushers = l.crushers.map((c) => ({
      box: mk(c.x, c.y, c.w, c.h, "rock"),
      topY: c.y,
      drop: c.drop,
      wait: c.wait,
      phase: "up",
      t: -(c.offset ?? 0),
      vy: 0,
    }));
    this.enemies = l.enemies.map((e) => {
      const w = e.kind === "bouncer" ? 40 : e.kind === "spiky" ? 40 : 38;
      const h = e.kind === "bouncer" ? 34 : e.kind === "spiky" ? 28 : 24;
      return {
        kind: e.kind,
        x: e.x,
        y: e.y,
        baseY: e.y,
        minX: e.minX,
        maxX: e.maxX,
        vx: e.kind === "spiky" ? 45 : 65,
        w,
        h,
        alive: true,
        deadT: 0,
        t: Math.random() * 3,
      };
    });
    this.springAnim = l.springs.map(() => 0);
    this.eggsTaken = l.eggs.map(() => false);
    this.starsTaken = l.stars.map(() => false);
    this.checkpointsOn = l.checkpoints.map(() => false);
    this.lastCheckpoint = -1;
    this.particles = [];
    this.floats = [];
    this.trailPts = [];
    this.lives = STARTING_LIVES;
    this.score = 0;
    this.won = false;
    this.wonT = 0;
    this.over = false;
    this.flagRaise = 0;
    this.time = 0;
    this.spawnPlayer();
    this.snapCamera();
  }

  private spawnPlayer() {
    const cp =
      (this.lastCheckpoint >= 0 ? this.level.checkpoints[this.lastCheckpoint] : undefined) ??
      this.level.start;
    this.player = {
      x: cp.x,
      y: cp.y - R - 1,
      vx: 0,
      vy: 0,
      form: "normal",
      onGround: false,
      ground: null,
      coyote: 0,
      jumpBuffer: 0,
      jumpCut: false,
      swimJump: false,
      rot: 0,
      sx: 1,
      sy: 1,
      invuln: 0,
      dead: 0,
      inDeep: false,
      inShallow: false,
      wobble: 0,
    };
  }

  start() {
    this.lastT = performance.now();
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - this.lastT) / 1000);
      this.lastT = t;
      if (!this.paused) this.update(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.onBlur);
    audio.setRoll(0);
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (p) audio.setRoll(0);
    this.lastT = performance.now();
    this.onBlur();
  }

  restart() {
    this.reset();
    this.paused = false;
    this.lastT = performance.now();
  }

  resize(cssW: number, cssH: number) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    // Show at least 540 units tall in landscape, and at least 480 wide in portrait.
    this.scale = Math.min(cssH / VIEW_H, cssW / 480);
    this.viewW = cssW / this.scale;
    this.viewH = cssH / this.scale;
    this.snapCamera();
  }

  tap(k: "jump" | "ability") {
    if (!this.paused) this.latch[k] = true;
  }

  private onKey(e: KeyboardEvent, down: boolean) {
    // Leave typing alone (e.g. the nickname box on the Level Complete screen).
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const k = (e.key ?? "").toLowerCase();
    let handled = true;
    if (k === "arrowleft" || k === "a") this.input.left = down;
    else if (k === "arrowright" || k === "d") this.input.right = down;
    else if (k === " " || k === "arrowup" || k === "w") {
      this.input.jump = down;
      if (down && !e.repeat) this.tap("jump");
    } else if (k === "e" || k === "shift" || k === "x") {
      this.input.ability = down;
      if (down && !e.repeat) this.tap("ability");
    } else if ((k === "escape" || k === "p") && down) {
      if (!this.won && !this.over) this.opts.onEvent({ type: "pause" });
    } else handled = false;
    if (handled) {
      e.preventDefault();
      audio.unlock();
    }
  }

  // -------------------------------------------------------------------------
  private update(dt: number) {
    this.time += dt;
    const p = this.player;
    this.updateWorld(dt);

    if (this.won) {
      this.updateWin(dt);
    } else if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0) {
        if (this.lives <= 0) {
          this.over = true;
          audio.play("gameover");
          this.opts.onEvent({ type: "gameover", score: this.score });
        } else {
          this.spawnPlayer();
          this.player.invuln = INVULNERABLE_SECONDS;
          this.snapCamera();
        }
      }
    } else if (!this.over) {
      // Carry the ball with whatever it stands on.
      if (p.onGround && p.ground && (p.ground.dx || p.ground.dy)) {
        p.x += p.ground.dx;
        p.y += p.ground.dy;
      }
      // Conveyor belts slide the ball along (walls still stop it in updatePlayer).
      if (p.onGround && p.ground?.belt) p.x += p.ground.belt * dt;
      this.jumpEdge = this.latch.jump || (this.input.jump && !this.prevJump);
      this.latch.jump = false;
      const steps = Math.ceil(dt / (1 / 120));
      const h = dt / steps;
      for (let i = 0; i < steps && p.dead <= 0 && !this.won; i++) this.updatePlayer(h);
      if (p.dead <= 0 && !this.won) this.interact(dt);
      p.invuln = Math.max(0, p.invuln - dt);
    }

    this.prevJump = this.input.jump;
    this.prevAbility = this.input.ability;
    this.updateFx(dt);
    this.updateCamera(dt);
    this.emitHud();
    const moving = p.dead <= 0 && p.onGround ? Math.abs(p.vx) / 300 : 0;
    audio.setRoll(this.paused ? 0 : moving);
  }

  private updateWorld(dt: number) {
    const t = this.time;
    for (const pl of this.platforms) {
      const d = pl.def;
      const k = (1 - Math.cos((t / d.period + (d.phase ?? 0)) * Math.PI * 2)) / 2;
      const nx = d.x + d.dx * k;
      const ny = d.y + d.dy * k;
      this.moveBox(pl.box, nx, ny);
    }
    for (const s of this.swings) {
      const d = s.def;
      s.angle = Math.sin((t / d.period + (d.phase ?? 0)) * Math.PI * 2) * d.amp;
      const cx = d.px + Math.sin(s.angle) * d.len;
      const cy = d.py + Math.cos(s.angle) * d.len;
      this.moveBox(s.box, cx - d.w / 2, cy);
    }
    for (const s of this.stones) {
      const d = s.def;
      const k = (1 - Math.cos((t / d.period + (d.phase ?? 0)) * Math.PI * 2)) / 2;
      this.moveBox(s.box, d.x + d.dx * k, d.y + d.dy * k);
      this.pushPlayer(s.box);
    }
    for (const c of this.crushers) {
      c.t += dt;
      let y = c.box.y;
      if (c.phase === "up" && c.t > c.wait) {
        c.phase = "shake";
        c.t = 0;
      } else if (c.phase === "shake" && c.t > 0.55) {
        c.phase = "fall";
        c.t = 0;
        c.vy = 0;
      } else if (c.phase === "fall") {
        c.vy += 2600 * dt;
        y += c.vy * dt;
        if (y >= c.topY + c.drop) {
          y = c.topY + c.drop;
          c.phase = "down";
          c.t = 0;
          this.shake = Math.max(this.shake, this.onScreen(c.box.x) ? 0.25 : 0);
          if (this.onScreen(c.box.x)) audio.play("stone");
          this.burst(c.box.x + c.box.w / 2, y + c.box.h, 10, "#b9a58f", "dot", 180);
        }
      } else if (c.phase === "down" && c.t > 0.8) {
        c.phase = "rise";
        c.t = 0;
      } else if (c.phase === "rise") {
        y -= 110 * dt;
        if (y <= c.topY) {
          y = c.topY;
          c.phase = "up";
          c.t = 0;
        }
      }
      this.moveBox(c.box, c.box.x, y);
      this.pushPlayer(c.box);
    }
    // Gates sink into the floor once their button is pressed.
    for (const g of this.gates) {
      if (!g.opening || g.open >= 1) continue;
      g.open = Math.min(1, g.open + dt / 0.9);
      const k = g.open * g.open * (3 - 2 * g.open);
      this.moveBox(g.box, g.def.x, g.def.y + g.def.h * k);
      g.box.h = g.def.h * (1 - k);
    }
    this.updateRocks(dt);
    for (const e of this.enemies) {
      e.t += dt;
      if (!e.alive) {
        e.deadT += dt;
        continue;
      }
      if (e.kind === "bouncer") {
        e.y = e.baseY - Math.abs(Math.sin(e.t * 2.2)) * 120;
      } else {
        e.x += e.vx * dt;
        if (e.x < e.minX) {
          e.x = e.minX;
          e.vx = Math.abs(e.vx);
        }
        if (e.x > e.maxX) {
          e.x = e.maxX;
          e.vx = -Math.abs(e.vx);
        }
      }
    }
  }

  private onScreen(x: number) {
    return x > this.cam.x - 100 && x < this.cam.x + this.viewW + 100;
  }

  /** Hanging rocks wobble when the ball comes near, drop, shatter, then grow back. */
  private updateRocks(dt: number) {
    const p = this.player;
    const alive = p && p.dead <= 0 && !this.won;
    for (const r of this.rocks) {
      r.t += dt;
      if (r.state === "hang") {
        if (alive && Math.abs(p.x - r.x) < 140 && p.y > r.y) {
          r.state = "shake";
          r.t = 0;
          if (this.onScreen(r.x)) audio.play("rumble");
        }
      } else if (r.state === "shake") {
        if (Math.random() < dt * 20) {
          this.particles.push({
            x: r.x + (Math.random() - 0.5) * ROCK,
            y: r.y - ROCK / 2,
            vx: (Math.random() - 0.5) * 30,
            vy: 40,
            life: 0.6,
            max: 0.6,
            size: 2 + Math.random() * 2,
            color: "#c9b79c",
            grav: 500,
            shape: "dot",
          });
        }
        if (r.t > 0.5) {
          r.state = "fall";
          r.t = 0;
          r.vy = 0;
        }
      } else if (r.state === "fall") {
        const prevB = r.y + ROCK / 2;
        r.vy = Math.min(r.vy + 2400 * dt, 1300);
        r.y += r.vy * dt;
        const nb = r.y + ROCK / 2;
        let hit = r.y > this.level.height + 100;
        const land = (b: Box) => {
          if (!hit && r.x > b.x && r.x < b.x + b.w && prevB <= b.y + 1 && nb >= b.y) {
            r.y = b.y - ROCK / 2;
            hit = true;
          }
        };
        for (const b of this.statics) land(b);
        for (const b of this.breakables) if (!b.broken) land(b.box);
        for (const g of this.gates) if (g.open < 1) land(g.box);
        if (hit) this.shatterRock(r);
      } else if (r.state === "gone" && r.t > 2.6) {
        r.state = "hang";
        r.t = 0;
        r.y = r.homeY;
      }
    }
  }

  private shatterRock(r: RockRt) {
    r.state = "gone";
    r.t = 0;
    if (this.onScreen(r.x)) {
      audio.play("smash");
      this.shake = Math.max(this.shake, 0.12);
    }
    this.burst(r.x, r.y, 14, "#9c8f80", "shard", 220);
  }

  /** A cracked block that was already smashed (possibly earlier this frame). */
  private smashed(b: Box) {
    return b.brk !== undefined && !!this.breakables[b.brk]?.broken;
  }

  /** Try to smash a cracked block the ball just ran into. Returns true when it broke. */
  private trySmash(b: Box, hit: "side" | "top" | "bottom", speed: number) {
    if (b.brk === undefined) return false;
    const br = this.breakables[b.brk];
    if (!br || br.broken) return false;
    if (!canSmash(this.player.form, !!br.def.strong, hit, speed)) return false;
    br.broken = true;
    audio.play("smash");
    this.shake = Math.max(this.shake, 0.18);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    for (let i = 0; i < 3; i++) {
      this.burst(cx, cy + (i - 1) * b.h * 0.3, 8, br.def.strong ? "#8e8a9c" : "#c9a36f", "shard", 260);
    }
    this.burst(cx, cy, 6, "#f3e6cf", "dot", 160);
    return true;
  }

  private moveBox(b: Box, nx: number, ny: number) {
    b.dx = nx - b.x;
    b.dy = ny - b.y;
    b.prevY = b.y;
    b.x = nx;
    b.y = ny;
  }

  /** A solid moving body shoves the ball; being pinned against a wall crushes it. */
  private pushPlayer(b: Box) {
    const p = this.player;
    if (p.dead > 0 || this.won) return;
    if (p.ground === b && p.onGround) return; // riding on top, carried separately
    const l = p.x - R,
      r = p.x + R,
      t = p.y - R,
      bt = p.y + R;
    if (r <= b.x || l >= b.x + b.w || bt <= b.y || t >= b.y + b.h) return;
    const pushL = r - b.x;
    const pushR = b.x + b.w - l;
    const pushU = bt - b.y;
    const pushD = b.y + b.h - t;
    const m = Math.min(pushL, pushR, pushU, pushD);
    if (m === pushU) {
      p.y -= pushU;
      if (p.vy > 0) p.vy = 0;
      p.onGround = true;
      p.ground = b;
    } else if (m === pushD) {
      p.y += pushD;
      if (p.vy < 0) p.vy = 0;
    } else if (m === pushL) {
      p.x -= pushL;
      p.vx = Math.min(p.vx, b.dx / Math.max(1e-3, 1 / 60));
    } else {
      p.x += pushR;
      p.vx = Math.max(p.vx, b.dx / Math.max(1e-3, 1 / 60));
    }
    // Squeezed into a static wall/floor => crushed.
    const s = 4;
    for (const w of this.statics) {
      if (w.oneWay) continue;
      if (
        p.x + R - s > w.x &&
        p.x - R + s < w.x + w.w &&
        p.y + R - s > w.y &&
        p.y - R + s < w.y + w.h
      ) {
        this.hurt("crush");
        return;
      }
    }
  }

  private solidsNear(): Box[] {
    const p = this.player;
    const out: Box[] = [];
    const test = (b: Box) => {
      if (b.x < p.x + 200 && b.x + b.w > p.x - 200) out.push(b);
    };
    for (const b of this.statics) test(b);
    for (const s of this.stones) test(s.box);
    for (const c of this.crushers) test(c.box);
    for (const pl of this.platforms) test(pl.box);
    for (const s of this.swings) test(s.box);
    for (const b of this.breakables) if (!b.broken) test(b.box);
    for (const g of this.gates) if (g.open < 1) test(g.box);
    return out;
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    const inp = this.input;
    const deepStone = p.form === "stone" && p.inDeep;
    const f = deepStone ? PHYS.stoneWater : PHYS[p.form];
    const onIce = p.onGround && p.ground?.kind === "ice";
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let max = f.maxSpeed;
    if (p.inShallow) max *= 0.75;

    // Horizontal
    if (dir !== 0) {
      let a = p.onGround ? (onIce ? 520 : f.accel) : f.airAccel;
      if (Math.sign(p.vx) !== dir && p.onGround && !onIce) a *= 1.6;
      p.vx += dir * a * dt;
      if (Math.abs(p.vx) > max) p.vx = Math.sign(p.vx) * Math.max(max, Math.abs(p.vx) - 1800 * dt);
    } else if (p.onGround) {
      const fr = (onIce ? 160 : f.friction) * dt;
      p.vx = Math.abs(p.vx) <= fr ? 0 : p.vx - Math.sign(p.vx) * fr;
    } else {
      p.vx *= 1 - 0.8 * dt;
    }

    // Jumping
    const jumpPressed = this.jumpEdge;
    this.jumpEdge = false;
    if (jumpPressed) p.jumpBuffer = 0.13;
    else p.jumpBuffer -= dt;
    p.coyote = p.onGround ? 0.1 : p.coyote - dt;
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = -f.jump;
      p.jumpBuffer = 0;
      p.coyote = 0;
      p.onGround = false;
      p.ground = null;
      p.jumpCut = p.form !== "balloon";
      p.swimJump = deepStone;
      p.sx = 0.8;
      p.sy = 1.25;
      audio.play("jump");
    }
    // Shorter hop when the jump button is released early.
    if (p.jumpCut && !inp.jump && p.vy < -f.jump * 0.45) {
      p.vy = -f.jump * 0.45;
      p.jumpCut = false;
    }
    if (p.vy >= 0) {
      p.jumpCut = false;
      p.swimJump = false;
    }

    // Gravity
    let g = f.gravity;
    let maxFall = f.maxFall;
    if (p.swimJump) g = PHYS.stoneWater.gravity;
    if (p.form === "balloon") {
      if (inp.jump) p.vy -= 1300 * dt;
      p.vy = Math.max(p.vy, -240);
      p.wobble += dt;
    }
    if (deepStone) maxFall = PHYS.stoneWater.maxFall;
    p.vy = Math.min(p.vy + g * dt, maxFall);

    const solids = this.solidsNear();
    // Move X
    p.x += p.vx * dt;
    for (const b of solids) {
      if (b.oneWay) continue;
      if (!overlap(p, b) || this.smashed(b)) continue;
      // Rolling fast into a cracked block smashes straight through it.
      if (b.brk !== undefined && this.trySmash(b, "side", Math.abs(p.vx))) {
        p.vx *= 0.75;
        continue;
      }
      // Step up small ledges (like the rim of a shallow pond).
      const stepH = p.y + R - b.y;
      if (p.onGround && stepH > 0 && stepH <= 24 && !this.blockedAbove(solids, b.y - 2 * R - 1)) {
        p.y = b.y - R - 0.01;
        continue;
      }
      if (p.x < b.x + b.w / 2) p.x = b.x - R - 0.01;
      else p.x = b.x + b.w + R + 0.01;
      p.vx = 0;
    }
    if (p.x < R) {
      p.x = R;
      p.vx = 0;
    }
    // The top of the world acts as a soft ceiling.
    if (p.y < R) {
      p.y = R;
      if (p.vy < 0) p.vy = 0;
    }
    if (p.x > this.level.width - R) {
      p.x = this.level.width - R;
      p.vx = 0;
    }

    // Move Y
    const prevBottom = p.y + R;
    const impact = p.vy;
    p.y += p.vy * dt;
    const wasGround = p.onGround;
    p.onGround = false;
    for (const b of solids) {
      if (!overlap(p, b) || this.smashed(b)) continue;
      if (b.oneWay) {
        if (p.vy < 0 || prevBottom > b.prevY + 2 + Math.max(0, b.dy) + 0.5) continue;
      }
      if (p.vy >= 0 && prevBottom <= b.y + Math.max(8, p.vy * dt + Math.abs(b.dy) + 2)) {
        // A hard landing (or any Stone Ball touch) breaks a cracked floor.
        if (b.brk !== undefined && this.trySmash(b, "top", p.vy)) {
          p.vy *= 0.5;
          continue;
        }
        p.y = b.y - R;
        p.onGround = true;
        p.ground = b;
        p.vy = 0;
        if (!wasGround && impact > 260) this.land(impact);
      } else if (!b.oneWay && p.vy < 0 && b.brk !== undefined && this.trySmash(b, "bottom", -p.vy)) {
        // Head-butted a cracked block from below.
        p.vy *= 0.6;
      } else if (!b.oneWay && p.vy < 0) {
        p.y = b.y + b.h + R;
        p.vy = 0;
      } else if (!b.oneWay) {
        // Fallback: resolve along smallest axis.
        p.y = p.y < b.y + b.h / 2 ? b.y - R : b.y + b.h + R;
      }
    }
    if (!p.onGround) p.ground = null;

    // Roll and squash
    p.rot += (p.vx * dt) / R;
    p.sx += (1 - p.sx) * Math.min(1, dt * 12);
    p.sy += (1 - p.sy) * Math.min(1, dt * 12);
  }

  private blockedAbove(solids: Box[], top: number) {
    const p = this.player;
    return solids.some(
      (b) =>
        !b.oneWay && p.x + R > b.x && p.x - R < b.x + b.w && b.y + b.h > top && b.y < top + 2 * R,
    );
  }

  private land(impact: number) {
    const p = this.player;
    const k = Math.min(1, impact / 1000);
    p.sx = 1 + 0.35 * k;
    p.sy = 1 - 0.3 * k;
    if (p.form === "stone") {
      audio.play(impact > 600 ? "stone" : "land");
      if (impact > 700) this.shake = Math.max(this.shake, 0.12);
    } else audio.play("land");
    // Satisfying little bounce for the rubber ball after a big drop.
    if (p.form === "normal" && impact > 720 && !this.input.jump) {
      p.vy = -impact * 0.22;
      p.onGround = false;
    }
    this.burst(p.x, p.y + R, 4 + Math.floor(k * 6), "#d8e9b0", "dot", 120);
  }

  // -------------------------------------------------------------------------
  private interact(dt: number) {
    const p = this.player;
    const l = this.level;

    // Fell out of the world.
    if (p.y > l.height + 60) {
      this.hurt("fall", true);
      return;
    }

    // Water
    let deep = false;
    let shallow = false;
    for (const w of l.water) {
      if (p.x > w.x && p.x < w.x + w.w && p.y + R * 0.4 > w.y && p.y - R < w.y + w.h) {
        if (w.deep) deep = true;
        else shallow = true;
        if (w.deep && p.form !== "stone" && p.y > w.y + 6) {
          this.splash(p.x, w.y);
          this.hurt("water", true);
          return;
        }
      }
    }
    if ((deep || shallow) && !(p.inDeep || p.inShallow)) {
      const w = l.water.find((w) => p.x > w.x && p.x < w.x + w.w);
      if (w) this.splash(p.x, w.y);
      if (deep && p.vy > 0) p.vy *= 0.35;
    }
    if (shallow && p.onGround && Math.abs(p.vx) > 60 && Math.random() < dt * 14) {
      this.particles.push({
        x: p.x - Math.sign(p.vx) * 12,
        y: p.y + R - 6,
        vx: -p.vx * 0.2 + (Math.random() - 0.5) * 60,
        vy: -120 - Math.random() * 80,
        life: 0.5,
        max: 0.5,
        size: 3,
        color: "#bfe8ff",
        grav: 600,
        shape: "dot",
      });
    }
    if (deep && Math.random() < dt * 4) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 20,
        y: p.y - R,
        vx: 0,
        vy: -60,
        life: 1.2,
        max: 1.2,
        size: 3 + Math.random() * 3,
        color: "#e6f7ff",
        grav: -20,
        shape: "ring",
      });
    }
    p.inDeep = deep;
    p.inShallow = shallow;

    // Thorns
    for (const t of l.thorns) {
      const top = t.dir === "down" ? t.y : t.y - 14;
      if (circleRect(p.x, p.y, R - 3, t.x + 3, top, t.w - 6, 14)) {
        this.hurt("thorns");
        return;
      }
    }

    // Enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const ex = e.x - e.w / 2,
        ey = e.y - e.h;
      if (!circleRect(p.x, p.y, R - 2, ex + 3, ey + 2, e.w - 6, e.h - 2)) continue;
      const fromAbove = p.vy > 0 && p.y < ey + 6;
      if (fromAbove && e.kind !== "spiky" && p.form !== "balloon") {
        e.alive = false;
        e.deadT = 0;
        p.vy = -520;
        p.jumpCut = false;
        this.addScore(SCORE.stomp, e.x, ey);
        audio.play("stomp");
        this.burst(e.x, e.y - e.h / 2, 10, e.kind === "bug" ? "#ff9f43" : "#3ddbb5", "dot", 220);
      } else {
        this.hurt("enemy");
        return;
      }
    }

    // Springs
    l.springs.forEach((s, i) => {
      if (p.vy >= -50 && Math.abs(p.x - s.x) < 26 && p.y + R > s.y - 22 && p.y + R < s.y + 4) {
        const mult = p.form === "stone" ? 0.78 : p.form === "balloon" ? 0.55 : 1;
        p.vy = -SPRING_POWER[s.power] * mult;
        p.onGround = false;
        p.ground = null;
        p.jumpCut = false;
        p.coyote = 0;
        p.y = s.y - 22 - R;
        p.sx = 0.7;
        p.sy = 1.35;
        this.springAnim[i] = 1;
        audio.play("spring");
      }
    });

    // Falling rocks
    for (const r of this.rocks) {
      if (r.state !== "fall") continue;
      if (dist2(p.x, p.y, r.x, r.y) < (R + ROCK / 2 - 3) ** 2) {
        this.shatterRock(r);
        if (rockHurts(p.form)) {
          this.hurt("rock");
          return;
        }
      }
    }

    // Buttons open their gate.
    l.buttons.forEach((b, i) => {
      if (this.buttonsOn[i]) return;
      if (Math.abs(p.x - b.x) < 26 && p.y + R > b.y - 16 && p.y + R < b.y + 6) {
        this.buttonsOn[i] = true;
        const g = this.gates[b.gate];
        if (g && !g.opening) {
          g.opening = true;
          this.toast("A gate is opening!");
        }
        audio.play("switch");
        this.burst(b.x, b.y - 8, 10, "#7dff8a", "star", 140);
      }
    });

    // Collectibles
    l.eggs.forEach((e, i) => {
      if (this.eggsTaken[i]) return;
      if (dist2(p.x, p.y, e.x, e.y) < (R + 16) ** 2) {
        this.eggsTaken[i] = true;
        this.addScore(SCORE.egg, e.x, e.y);
        audio.play("egg");
        this.burst(e.x, e.y, 12, "#fff3b0", "star", 160);
      }
    });
    l.stars.forEach((s, i) => {
      if (this.starsTaken[i]) return;
      if (dist2(p.x, p.y, s.x, s.y) < (R + 18) ** 2) {
        this.starsTaken[i] = true;
        this.addScore(SCORE.star, s.x, s.y);
        audio.play("star");
        this.burst(s.x, s.y, 18, "#ffd23f", "star", 220);
      }
    });

    // Checkpoints
    l.checkpoints.forEach((c, i) => {
      if (this.lastCheckpoint === i) return;
      if (Math.abs(p.x - c.x) < 24 && p.y > c.y - 90 && p.y < c.y + 10) {
        const first = !this.checkpointsOn[i];
        this.checkpointsOn[i] = true;
        if (first || this.lastCheckpoint !== i) {
          this.lastCheckpoint = i;
          if (first) {
            audio.play("checkpoint");
            this.toast("Checkpoint Saved!");
            this.burst(c.x, c.y - 70, 14, "#7dff8a", "star", 160);
          }
        }
      }
    });

    // Transformation stations
    this.nearStation = null;
    for (const s of l.stations) {
      if (Math.abs(p.x - s.x) < 46 && Math.abs(p.y + R - s.y) < 60) this.nearStation = s;
    }
    const abilityPressed = this.latch.ability || (this.input.ability && !this.prevAbility);
    this.latch.ability = false;
    if (abilityPressed) {
      if (this.nearStation) this.transform(transformAt(p.form, this.nearStation.form));
      else audio.play("denied");
    }

    // Finish flag
    const fl = l.flag;
    if (p.x > fl.x - 14 && p.x < fl.x + 50 && p.y > fl.y - 170 && p.y < fl.y + 10) {
      const got = this.eggsTaken.filter(Boolean).length;
      if (canFinishLevel(got, l.requiredEggs)) {
        this.win();
      } else if (this.time - this.lastToast > 2.5) {
        const n = eggsStillNeeded(got, l.requiredEggs);
        this.toast(`Find ${n} more egg${n === 1 ? "" : "s"} first!`);
        audio.play("denied");
      }
    }
  }

  private transform(to: Form) {
    const p = this.player;
    if (to === p.form) return;
    p.form = to;
    p.vy = Math.min(p.vy, 0);
    p.sx = 1.4;
    p.sy = 0.6;
    audio.play("transform");
    const col = to === "stone" ? "#b8b8c4" : to === "balloon" ? "#7fd8ff" : "#ff5a4f";
    this.burst(p.x, p.y, 24, col, "star", 200);
    const tips: Record<Form, string> = {
      normal: "Red Ball! Quick and bouncy.",
      stone: "Stone Ball! Heavy — sinks safely in deep water.",
      balloon: "Balloon! Hold Jump to float up. Avoid sharp things!",
    };
    this.toast(tips[to]);
  }

  private hurt(_cause: string, force = false) {
    const p = this.player;
    if (p.dead > 0 || this.won) return;
    const res = takeHit(this.lives, p.invuln > 0, force);
    if (!res.applied) {
      if (force) {
        // Respawn without another life lost (already invulnerable).
        this.spawnPlayer();
        this.player.invuln = INVULNERABLE_SECONDS;
        this.snapCamera();
      }
      return;
    }
    this.lives = res.lives;
    p.dead = 1.1;
    this.shake = 0.3;
    audio.play(p.form === "balloon" ? "pop" : "hurt");
    const col = p.form === "stone" ? "#a7a7b3" : p.form === "balloon" ? "#7fd8ff" : "#ff4d3d";
    this.burst(p.x, p.y, 26, col, "shard", 320);
    this.burst(p.x, p.y, 8, "#ffffff", "ring", 120);
  }

  private win() {
    this.won = true;
    this.wonT = 0;
    this.player.vx = 0;
    audio.play("victory");
    audio.setRoll(0);
    this.toast("Level Complete!");
  }

  private updateWin(dt: number) {
    const p = this.player;
    this.wonT += dt;
    this.flagRaise = Math.min(1, this.flagRaise + dt * 1.2);
    // Happy hops.
    p.vy += 1800 * dt;
    p.y += p.vy * dt;
    const floorY = this.level.flag.y - R;
    if (p.y >= floorY) {
      p.y = floorY;
      p.vy = -480;
      p.sx = 1.3;
      p.sy = 0.75;
    }
    p.rot += dt * 8;
    p.sx += (1 - p.sx) * Math.min(1, dt * 10);
    p.sy += (1 - p.sy) * Math.min(1, dt * 10);
    const final = !!this.level.final;
    if (Math.random() < dt * (final ? 6 : 3)) {
      const x = this.level.flag.x + (Math.random() - 0.5) * this.viewW * 0.8;
      const y = this.level.flag.y - 200 - Math.random() * 200;
      const cols = ["#ff5a4f", "#ffd23f", "#4cc3ff", "#7dff8a", "#ff8fd1"];
      this.burst(
        x,
        y,
        final ? 40 : 18,
        cols[Math.floor(Math.random() * cols.length)] ?? "#ffd23f",
        "star",
        final ? 320 : 220,
      );
    }
    const dur = final ? 4 : 2.4;
    if (this.wonT >= dur && this.wonT - dt < dur) {
      const l = this.level;
      const eggs = this.eggsTaken.filter(Boolean).length;
      const stars = this.starsTaken.filter(Boolean).length;
      this.opts.onEvent({
        type: "complete",
        result: {
          levelId: l.id,
          eggs,
          eggsTotal: l.eggs.length,
          stars,
          starsTotal: l.stars.length,
          score: finalScore(this.score, this.lives),
          lives: this.lives,
          final,
        },
      });
    }
  }

  // -------------------------------------------------------------------------
  private addScore(n: number, x: number, y: number) {
    this.score += n;
    this.floats.push({ x, y: y - 20, text: `+${n}`, life: 1 });
  }

  private toast(text: string) {
    this.lastToast = this.time;
    this.opts.onEvent({ type: "toast", text });
  }

  private splash(x: number, y: number) {
    audio.play("splash");
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y,
        vx: (Math.random() - 0.5) * 220,
        vy: -150 - Math.random() * 260,
        life: 0.7,
        max: 0.7,
        size: 3 + Math.random() * 3,
        color: "#bfe8ff",
        grav: 900,
        shape: "dot",
      });
    }
  }

  burst(x: number, y: number, n: number, color: string, shape: Particle["shape"], speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const life = 0.5 + Math.random() * 0.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.3,
        life,
        max: life,
        size: shape === "star" ? 4 + Math.random() * 4 : 3 + Math.random() * 4,
        color,
        grav: shape === "ring" ? -40 : 500,
        shape,
      });
    }
  }

  private updateFx(dt: number) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= 40 * dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    this.springAnim = this.springAnim.map((v) => Math.max(0, v - dt * 3));
    // Secret walls fade away while the ball is inside them.
    const pl = this.player;
    this.level.secrets.forEach((s, i) => {
      const inside =
        pl.dead <= 0 && pl.x > s.x && pl.x < s.x + s.w && pl.y > s.y && pl.y < s.y + s.h;
      if (inside && !this.secretFound[i]) {
        this.secretFound[i] = true;
        audio.play("secret");
        this.toast("Secret area found!");
        this.burst(pl.x, pl.y, 16, "#ffe27a", "star", 180);
      }
      const target = inside ? 0.18 : this.secretFound[i] ? 0.55 : 1;
      const a = this.secretAlpha[i] ?? 1;
      this.secretAlpha[i] = a + (target - a) * Math.min(1, dt * 6);
    });
    this.shake = Math.max(0, this.shake - dt);
    const p = this.player;
    if (this.opts.trail !== "none" && p.dead <= 0) {
      this.trailPts.push({ x: p.x, y: p.y, life: 0.35 });
    }
    for (const t of this.trailPts) t.life -= dt;
    this.trailPts = this.trailPts.filter((t) => t.life > 0);
  }

  private camTarget() {
    const p = this.player;
    const tx = p.x - this.viewW * 0.42 + Math.max(-80, Math.min(80, p.vx * 0.25));
    const ty = p.y - this.viewH * 0.58;
    return { x: tx, y: ty };
  }

  private clampCam(c: { x: number; y: number }) {
    const l = this.level;
    c.x = Math.max(0, Math.min(l.width - this.viewW, c.x));
    if (l.width < this.viewW) c.x = (l.width - this.viewW) / 2;
    const minY = Math.min(0, l.height - this.viewH);
    c.y = Math.max(minY, Math.min(l.height - this.viewH, c.y));
    return c;
  }

  private snapCamera() {
    if (!this.player) return;
    this.cam = this.clampCam(this.camTarget());
  }

  private updateCamera(dt: number) {
    const t = this.camTarget();
    const k = Math.min(1, dt * 6);
    this.cam.x += (t.x - this.cam.x) * k;
    this.cam.y += (t.y - this.cam.y) * Math.min(1, dt * 4);
    this.clampCam(this.cam);
  }

  private emitHud() {
    const hud: HudState = {
      lives: this.lives,
      eggs: this.eggsTaken.filter(Boolean).length,
      eggsRequired: this.level.requiredEggs,
      eggsTotal: this.level.eggs.length,
      stars: this.starsTaken.filter(Boolean).length,
      starsTotal: this.level.stars.length,
      score: this.score,
      form: this.player.form,
      stationForm:
        this.nearStation && !this.won && this.player.dead <= 0
          ? transformAt(this.player.form, this.nearStation.form)
          : null,
    };
    if (hud.stationForm === hud.form) hud.stationForm = null;
    const key = JSON.stringify(hud);
    if (key !== this.hudKey) {
      this.hudKey = key;
      this.opts.onHud(hud);
    }
  }

  private draw() {
    render(this);
  }
}

function overlap(p: { x: number; y: number }, b: Box) {
  return p.x + R > b.x && p.x - R < b.x + b.w && p.y + R > b.y && p.y - R < b.y + b.h;
}

function dist2(ax: number, ay: number, bx: number, by: number) {
  return (ax - bx) ** 2 + (ay - by) ** 2;
}

function circleRect(cx: number, cy: number, r: number, x: number, y: number, w: number, h: number) {
  const nx = Math.max(x, Math.min(cx, x + w));
  const ny = Math.max(y, Math.min(cy, y + h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}

export { GY };
