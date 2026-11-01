// Canvas renderer. Every character is drawn faceless: shapes, colours and motion only.
import type { Engine, Box, EnemyRt, RockRt } from "./engine";
import { R, ROCK } from "./engine";
import { THEME_KIND } from "./levels";
import type { DecoDef, Form, Rect, SolidKind, Theme } from "./types";

type Ctx = CanvasRenderingContext2D;

interface Palette {
  skyTop: string;
  skyBottom: string;
  far: string;
  mid: string;
  near: string;
  sun: string | null;
  cloud: string;
}

const PALETTES: Record<Theme, Palette> = {
  field: {
    skyTop: "#5bb8f5",
    skyBottom: "#d6f1ff",
    far: "#a9dcb0",
    mid: "#7cc967",
    near: "#5fb34c",
    sun: "#fff3a6",
    cloud: "#ffffff",
  },
  forest: {
    skyTop: "#6cc4d9",
    skyBottom: "#e3f6dc",
    far: "#9cc9a4",
    mid: "#4f9a58",
    near: "#3d8248",
    sun: "#fff6c4",
    cloud: "#f4fff4",
  },
  hills: {
    skyTop: "#7ab8f0",
    skyBottom: "#ffe2b8",
    far: "#c3d99a",
    mid: "#9cca6a",
    near: "#7cb553",
    sun: "#ffd98a",
    cloud: "#fff8ee",
  },
  river: {
    skyTop: "#4fb2f0",
    skyBottom: "#dff5ff",
    far: "#9ecfd8",
    mid: "#6fbf7a",
    near: "#4ea867",
    sun: "#fff7b0",
    cloud: "#ffffff",
  },
  cave: {
    skyTop: "#1e1b2e",
    skyBottom: "#3a3550",
    far: "#2c2840",
    mid: "#3b3552",
    near: "#4a4362",
    sun: null,
    cloud: "#ffffff",
  },
  desert: {
    skyTop: "#5fb4ec",
    skyBottom: "#ffe9b8",
    far: "#e7c48a",
    mid: "#e9b866",
    near: "#d9a24f",
    sun: "#fff1b0",
    cloud: "#fffaf0",
  },
  ruins: {
    skyTop: "#7cc0e8",
    skyBottom: "#ffe6c7",
    far: "#b9cfa0",
    mid: "#94b97a",
    near: "#6f9c5a",
    sun: "#ffe6a0",
    cloud: "#ffffff",
  },
  castle: {
    skyTop: "#3b3a6e",
    skyBottom: "#f3a77a",
    far: "#6d5f8f",
    mid: "#4f4673",
    near: "#3a3358",
    sun: "#fff4d6",
    cloud: "#f7d7c8",
  },
  mountain: {
    skyTop: "#4aa3ea",
    skyBottom: "#d9f0ff",
    far: "#a9bfd6",
    mid: "#7f9cb8",
    near: "#4f8a5a",
    sun: "#fff6c4",
    cloud: "#ffffff",
  },
  snow: {
    skyTop: "#8fc3e8",
    skyBottom: "#f2f9ff",
    far: "#cfe2f1",
    mid: "#e8f2fa",
    near: "#d3e5f2",
    sun: "#fffbe6",
    cloud: "#ffffff",
  },
  factory: {
    skyTop: "#6b6f80",
    skyBottom: "#f0b98a",
    far: "#7b7a86",
    mid: "#5b5d6b",
    near: "#44464f",
    sun: "#ffd9a0",
    cloud: "#d8d4d0",
  },
  temple: {
    skyTop: "#1f160e",
    skyBottom: "#4a3520",
    far: "#33261a",
    mid: "#3f2e1e",
    near: "#4d3824",
    sun: null,
    cloud: "#ffffff",
  },
};

export function render(e: Engine) {
  const ctx = e.ctx;
  const l = e.level;
  const pal = PALETTES[l.theme];
  const W = e.viewW;
  const H = e.viewH;
  const t = e.time;
  const s = e.scale * e.dpr;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, e.canvas.width, e.canvas.height);
  ctx.setTransform(s, 0, 0, s, 0, 0);

  drawBackground(ctx, l.theme, pal, e.cam.x, e.cam.y, W, H, t);

  const shx = e.shake > 0 ? (Math.random() - 0.5) * 10 * e.shake : 0;
  const shy = e.shake > 0 ? (Math.random() - 0.5) * 10 * e.shake : 0;
  ctx.save();
  ctx.translate(-Math.round(e.cam.x) + shx, -Math.round(e.cam.y) + shy);
  const x0 = e.cam.x - 150;
  const x1 = e.cam.x + W + 150;
  const vis = (x: number, w = 0) => x + w > x0 && x < x1;

  for (const wf of l.waterfalls) if (vis(wf.x, wf.w)) drawWaterfall(ctx, wf.x, wf.y, wf.w, wf.h, t);
  for (const d of l.decos) if (vis(d.x - 80, 160)) drawDeco(ctx, d, t, l.theme);
  // Gates first, so the floor hides them as they sink.
  e.gates.forEach((g, i) => g.open < 1 && vis(g.box.x, g.box.w) && drawGate(ctx, g.box, i));
  for (const b of e.statics) if (vis(b.x, b.w)) drawSolid(ctx, b, l.theme, t);
  for (const sg of l.signs) if (vis(sg.x - 60, 120)) drawSign(ctx, sg.x, sg.y, sg.text);
  l.thorns.forEach((th) => vis(th.x, th.w) && drawThorns(ctx, th.x, th.y, th.w, th.dir ?? "up"));
  l.springs.forEach(
    (sp, i) => vis(sp.x - 30, 60) && drawSpring(ctx, sp.x, sp.y, sp.power, e.springAnim[i] ?? 0),
  );
  l.buttons.forEach(
    (b, i) => vis(b.x - 30, 60) && drawButton(ctx, b.x, b.y, !!e.buttonsOn[i], b.gate),
  );
  l.checkpoints.forEach(
    (c, i) =>
      vis(c.x - 30, 60) &&
      drawCheckpoint(ctx, c.x, c.y, !!e.checkpointsOn[i], e.lastCheckpoint === i, t),
  );
  l.stations.forEach(
    (st) => vis(st.x - 40, 80) && drawStation(ctx, st.x, st.y, st.form, t, e.nearStation === st),
  );
  if (vis(l.flag.x - 40, 120)) drawFlag(ctx, l.flag.x, l.flag.y, t, e.flagRaise);
  l.eggs.forEach(
    (eg, i) => !e.eggsTaken[i] && vis(eg.x - 20, 40) && drawEgg(ctx, eg.x, eg.y, t, i, !!eg.hidden),
  );
  l.stars.forEach(
    (st, i) => !e.starsTaken[i] && vis(st.x - 20, 40) && drawStar(ctx, st.x, st.y, t, i),
  );
  // Cracked blocks are drawn over eggs, so eggs hidden inside only show once smashed.
  for (const br of e.breakables) {
    if (!br.broken && vis(br.box.x, br.box.w)) drawCracked(ctx, br.box, l.theme, !!br.def.strong);
  }
  for (const r of e.rocks) if (vis(r.x - 40, 80)) drawRock(ctx, r, l.theme);

  for (const sw of e.swings) drawSwing(ctx, sw.def.px, sw.def.py, sw.box);
  for (const p of e.platforms) if (vis(p.box.x, p.box.w)) drawPlank(ctx, p.box, true);
  for (const st of e.stones) if (vis(st.box.x, st.box.w)) drawStone(ctx, st.box, false, 0);
  for (const c of e.crushers) {
    if (!vis(c.box.x, c.box.w)) continue;
    const groundY = c.topY + c.drop + c.box.h;
    const k =
      c.phase === "up"
        ? 0.15
        : c.phase === "shake"
          ? 0.35 + 0.2 * Math.sin(t * 40)
          : c.phase === "fall"
            ? 0.55
            : 0.3;
    ctx.fillStyle = `rgba(30,20,10,${k})`;
    ellipse(ctx, c.box.x + c.box.w / 2, groundY - 2, c.box.w * 0.6, 7);
    const jitter = c.phase === "shake" ? Math.sin(t * 60) * 2.5 : 0;
    drawStone(ctx, { ...c.box, x: c.box.x + jitter }, true, c.phase === "shake" ? 1 : 0);
  }
  for (const en of e.enemies) if (vis(en.x - 40, 80)) drawEnemy(ctx, en, t);

  drawButterflies(ctx, l.theme, e.cam.x, W, t, l.start.y);

  // Trail + player
  const p = e.player;
  if (e.opts.trail !== "none" && p.dead <= 0) {
    e.trailPts.forEach((tp, i) => {
      const a = tp.life / 0.35;
      ctx.fillStyle =
        e.opts.trail === "rainbow"
          ? `hsla(${(t * 200 + i * 12) % 360},90%,60%,${a * 0.5})`
          : `rgba(255,236,140,${a * 0.6})`;
      circle(
        ctx,
        tp.x + (e.opts.trail === "sparkle" ? Math.sin(i * 2.3) * 6 : 0),
        tp.y,
        R * 0.55 * a,
      );
    });
  }
  if (p.dead <= 0) {
    const blink = p.invuln > 0 && Math.floor(t * 12) % 2 === 0;
    if (!blink) drawBall(ctx, p.x, p.y, p.form, p.rot, p.sx, p.sy, p.wobble, p.inDeep);
  }

  for (const w of l.water) if (vis(w.x, w.w)) drawWater(ctx, w.x, w.y, w.w, w.h, w.deep, t);

  // Secret walls look like solid ground until the ball rolls inside.
  l.secrets.forEach((s, i) => {
    if (!vis(s.x, s.w)) return;
    ctx.globalAlpha = e.secretAlpha[i] ?? 1;
    const roofed = e.statics.some(
      (b) => !b.oneWay && Math.abs(b.y + b.h - s.y) < 2 && b.x < s.x + s.w && b.x + b.w > s.x,
    );
    drawSolidBody(ctx, s, THEME_KIND[l.theme], l.theme, !roofed);
    ctx.globalAlpha = 1;
  });

  // Particles
  for (const pt of e.particles) {
    const a = Math.max(0, pt.life / pt.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = pt.color;
    if (pt.shape === "star") {
      starPath(ctx, pt.x, pt.y, pt.size, pt.size * 0.45, 5, t * 4);
      ctx.fill();
    } else if (pt.shape === "ring") {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === "shard") {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 10);
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.6);
      ctx.restore();
    } else circle(ctx, pt.x, pt.y, pt.size * a + 0.5);
  }
  ctx.globalAlpha = 1;
  ctx.font = "700 18px Fredoka, Nunito, sans-serif";
  ctx.textAlign = "center";
  for (const f of e.floats) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#3b2a14";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = "#fff6c4";
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (l.theme === "cave" || l.theme === "temple") {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, l.theme === "cave" ? "rgba(10,5,25,0.55)" : "rgba(25,12,0,0.5)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------------------
function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
}
function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  ctx.fill();
}
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function starPath(ctx: Ctx, x: number, y: number, ro: number, ri: number, n: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = rot + (i * Math.PI) / n - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
function pk(a: string[], i: number): string {
  return a[((i % a.length) + a.length) % a.length] ?? "#ffffff";
}
function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

// ---------------------------------------------------------------------------
function drawBackground(
  ctx: Ctx,
  theme: Theme,
  pal: Palette,
  camX: number,
  camY: number,
  W: number,
  H: number,
  t: number,
) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const yOff = -camY * 0.08;
  if (NEW_BACKDROPS[theme]) {
    NEW_BACKDROPS[theme]!(ctx, pal, camX, yOff, W, H, t);
    return;
  }

  if (theme === "cave") {
    // Distant glowing crystals and stalactites.
    for (let i = 0; i < 40; i++) {
      const x = ((((i * 173 - camX * 0.2) % (W + 200)) + W + 200) % (W + 200)) - 100;
      const y = hash(i) * H * 0.8 + yOff;
      const a = 0.3 + 0.3 * Math.sin(t * 1.5 + i);
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(120,230,255,${a})`
          : i % 3 === 1
            ? `rgba(255,150,220,${a})`
            : `rgba(180,255,170,${a})`;
      circle(ctx, x, y, 1.5 + hash(i + 5) * 2);
    }
    hillLayer(ctx, camX * 0.25, H * 0.55 + yOff, W, H, pal.far, 160, 0.006, 3);
    ctx.fillStyle = pal.mid;
    for (let i = -1; i < W / 90 + 2; i++) {
      const wx = Math.floor((camX * 0.35) / 90) + i;
      const x = wx * 90 - camX * 0.35;
      const h = 40 + hash(wx) * 90;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 45, h);
      ctx.lineTo(x + 90, 0);
      ctx.fill();
    }
    hillLayer(ctx, camX * 0.45, H * 0.72 + yOff, W, H, pal.near, 90, 0.01, 7);
    return;
  }

  if (pal.sun) {
    const sx = W * 0.8,
      sy = 80 + yOff;
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
    sg.addColorStop(0, "rgba(255,250,210,0.9)");
    sg.addColorStop(1, "rgba(255,250,210,0)");
    ctx.fillStyle = sg;
    circle(ctx, sx, sy, 110);
    ctx.fillStyle = pal.sun;
    circle(ctx, sx, sy, 38);
  }
  // Clouds drift slowly.
  for (let i = 0; i < 7; i++) {
    const span = W + 400;
    const x = ((((i * 337 + t * (8 + (i % 3) * 5) - camX * 0.08) % span) + span) % span) - 200;
    const y = 40 + ((i * 61) % 150) + yOff;
    drawCloud(ctx, x, y, 0.7 + (i % 3) * 0.25, pal.cloud);
  }
  // Birds (simple wing strokes).
  ctx.strokeStyle = "rgba(40,60,80,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const span = W + 300;
    const x = ((((i * 260 + t * (40 + i * 7)) % span) + span) % span) - 150;
    const y = 70 + i * 30 + Math.sin(t * 1.3 + i) * 10 + yOff;
    const f = Math.sin(t * 9 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - f);
    ctx.quadraticCurveTo(x - 4, y - 3, x, y);
    ctx.quadraticCurveTo(x + 4, y - 3, x + 9, y - f);
    ctx.stroke();
  }
  const farAmp = theme === "river" ? 130 : 70;
  hillLayer(
    ctx,
    camX * 0.15,
    H * 0.5 + yOff,
    W,
    H,
    pal.far,
    farAmp,
    theme === "river" ? 0.004 : 0.005,
    1,
  );
  hillLayer(ctx, camX * 0.3, H * 0.62 + yOff, W, H, pal.mid, 50, 0.008, 4);
  // Tree silhouettes on the middle hills.
  ctx.fillStyle = pal.near;
  for (let i = -1; i < W / 70 + 2; i++) {
    const wx = Math.floor((camX * 0.3) / 70) + i;
    if (hash(wx) < 0.45) continue;
    const x = wx * 70 - camX * 0.3 + hash(wx + 3) * 30;
    const base =
      H * 0.62 +
      yOff +
      Math.sin((x + camX * 0.3) * 0.008 + 4) * 50 +
      Math.sin((x + camX * 0.3) * 0.019 + 4) * 15 +
      6;
    if (theme === "forest") {
      ctx.beginPath();
      ctx.moveTo(x - 16, base);
      ctx.lineTo(x, base - 60 - hash(wx) * 30);
      ctx.lineTo(x + 16, base);
      ctx.fill();
    } else {
      const r = 16 + hash(wx + 1) * 8;
      ctx.fillRect(x - 3, base - 22, 6, 24);
      circle(ctx, x, base - 22 - r * 0.6, r);
      circle(ctx, x - r * 0.6, base - 18 - r * 0.3, r * 0.65);
      circle(ctx, x + r * 0.6, base - 18 - r * 0.3, r * 0.65);
    }
  }
  hillLayer(ctx, camX * 0.45, H * 0.74 + yOff, W, H, pal.near, 40, 0.011, 9);
}

type Backdrop = (
  ctx: Ctx,
  pal: Palette,
  camX: number,
  yOff: number,
  W: number,
  H: number,
  t: number,
) => void;

/** Repeats `draw` across the screen at a parallax factor, one call per tile. */
function tiles(
  W: number,
  camX: number,
  par: number,
  size: number,
  draw: (x: number, id: number) => void,
) {
  const off = camX * par;
  for (let i = -1; i < W / size + 2; i++) {
    const id = Math.floor(off / size) + i;
    draw(id * size - off, id);
  }
}

function sunAndClouds(ctx: Ctx, pal: Palette, camX: number, yOff: number, W: number, t: number) {
  if (pal.sun) {
    const sx = W * 0.8,
      sy = 80 + yOff;
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
    sg.addColorStop(0, "rgba(255,250,210,0.8)");
    sg.addColorStop(1, "rgba(255,250,210,0)");
    ctx.fillStyle = sg;
    circle(ctx, sx, sy, 110);
    ctx.fillStyle = pal.sun;
    circle(ctx, sx, sy, 38);
  }
  for (let i = 0; i < 5; i++) {
    const span = W + 400;
    const x = ((((i * 337 + t * (8 + (i % 3) * 5) - camX * 0.08) % span) + span) % span) - 200;
    drawCloud(ctx, x, 40 + ((i * 61) % 150) + yOff, 0.7 + (i % 3) * 0.25, pal.cloud);
  }
}

function peaks(
  ctx: Ctx,
  W: number,
  camX: number,
  par: number,
  base: number,
  height: number,
  color: string,
  cap: string | null,
) {
  tiles(W, camX, par, 160, (x, id) => {
    const h = height * (0.6 + 0.4 * hash(id * 3.3));
    const px = x + 80 + (hash(id) - 0.5) * 60;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px - 150, base);
    ctx.lineTo(px, base - h);
    ctx.lineTo(px + 150, base);
    ctx.fill();
    if (cap) {
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.moveTo(px - 42, base - h + 42 * (h / 150));
      ctx.lineTo(px, base - h);
      ctx.lineTo(px + 42, base - h + 42 * (h / 150));
      ctx.lineTo(px + 18, base - h + 34 * (h / 150));
      ctx.lineTo(px, base - h + 46 * (h / 150));
      ctx.lineTo(px - 16, base - h + 32 * (h / 150));
      ctx.fill();
    }
  });
}

const NEW_BACKDROPS: Partial<Record<Theme, Backdrop>> = {
  desert(ctx, pal, camX, yOff, W, H, t) {
    sunAndClouds(ctx, pal, camX, yOff, W, t);
    // Pyramids on the horizon.
    tiles(W, camX, 0.12, 420, (x, id) => {
      if (hash(id) < 0.3) return;
      const s = 90 + hash(id + 2) * 110;
      const px = x + hash(id + 7) * 160;
      const base = H * 0.6 + yOff;
      ctx.fillStyle = pal.far;
      ctx.beginPath();
      ctx.moveTo(px - s, base);
      ctx.lineTo(px, base - s * 0.9);
      ctx.lineTo(px + s, base);
      ctx.fill();
      ctx.fillStyle = "rgba(160,110,50,0.35)";
      ctx.beginPath();
      ctx.moveTo(px, base - s * 0.9);
      ctx.lineTo(px + s, base);
      ctx.lineTo(px + s * 0.35, base);
      ctx.fill();
    });
    hillLayer(ctx, camX * 0.25, H * 0.64 + yOff, W, H, pal.mid, 26, 0.006, 2);
    // Little palm trees on the dunes.
    tiles(W, camX, 0.25, 300, (x, id) => {
      if (hash(id + 11) < 0.55) return;
      const px = x + hash(id) * 200;
      const base = H * 0.64 + yOff + Math.sin((px + camX * 0.25) * 0.006 + 2) * 26 + 4;
      ctx.strokeStyle = "#a07a46";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, base);
      ctx.quadraticCurveTo(px + 8, base - 30, px + 4, base - 58);
      ctx.stroke();
      ctx.fillStyle = "#6ba04a";
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.6 + Math.sin(t + id) * 0.05;
        ellipse(ctx, px + 4 + Math.cos(a) * 18, base - 58 + Math.sin(a) * 10 + 6, 18, 5);
      }
    });
    hillLayer(ctx, camX * 0.42, H * 0.76 + yOff, W, H, pal.near, 22, 0.009, 6);
  },
  ruins(ctx, pal, camX, yOff, W, H, t) {
    sunAndClouds(ctx, pal, camX, yOff, W, t);
    hillLayer(ctx, camX * 0.15, H * 0.52 + yOff, W, H, pal.far, 60, 0.005, 1);
    // Broken columns and arches.
    tiles(W, camX, 0.3, 140, (x, id) => {
      const base = H * 0.66 + yOff;
      const r = hash(id * 1.7);
      ctx.fillStyle = "#c9b593";
      if (r < 0.3) return;
      if (r < 0.55) {
        ctx.fillRect(x + 20, base - 120, 16, 120);
        ctx.fillRect(x + 92, base - 120, 16, 120);
        ctx.beginPath();
        ctx.arc(x + 64, base - 120, 44, Math.PI, 0);
        ctx.lineTo(x + 92, base - 120);
        ctx.arc(x + 64, base - 120, 28, 0, Math.PI, true);
        ctx.fill();
      } else {
        const h = 50 + hash(id + 3) * 90;
        ctx.fillRect(x + 50, base - h, 20, h);
        ctx.fillRect(x + 44, base - h - 8, 32, 8);
      }
    });
    hillLayer(ctx, camX * 0.3, H * 0.68 + yOff, W, H, pal.mid, 30, 0.008, 4);
    hillLayer(ctx, camX * 0.45, H * 0.76 + yOff, W, H, pal.near, 30, 0.011, 9);
  },
  castle(ctx, pal, camX, yOff, W, H, t) {
    // Evening moon and twinkling stars.
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(255,255,230,${0.3 + 0.3 * Math.sin(t * 2 + i)})`;
      circle(ctx, hash(i) * W, hash(i + 40) * H * 0.4 + yOff, 1.4);
    }
    ctx.fillStyle = "rgba(255,244,214,0.25)";
    circle(ctx, W * 0.78, 90 + yOff, 60);
    ctx.fillStyle = pal.sun ?? "#fff4d6";
    circle(ctx, W * 0.78, 90 + yOff, 32);
    hillLayer(ctx, camX * 0.1, H * 0.55 + yOff, W, H, pal.far, 80, 0.004, 1);
    // Castle silhouettes with waving pennants.
    tiles(W, camX, 0.22, 520, (x, id) => {
      if (hash(id) < 0.35) return;
      const base = H * 0.66 + yOff;
      const cx = x + 100 + hash(id + 1) * 200;
      ctx.fillStyle = pal.mid;
      ctx.fillRect(cx - 90, base - 90, 180, 90);
      for (const [tx, th] of [
        [-90, 150],
        [60, 170],
        [-15, 210],
      ] as const) {
        ctx.fillRect(cx + tx, base - th, 32, th);
        for (let k = 0; k < 3; k++) ctx.fillRect(cx + tx + k * 12, base - th - 8, 8, 8);
        ctx.beginPath();
        ctx.moveTo(cx + tx + 16, base - th - 8);
        ctx.lineTo(cx + tx + 16, base - th - 36);
        ctx.stroke();
        ctx.fillStyle = "#ff5a4f";
        ctx.beginPath();
        ctx.moveTo(cx + tx + 16, base - th - 36);
        ctx.lineTo(cx + tx + 34 + Math.sin(t * 4 + tx) * 3, base - th - 30);
        ctx.lineTo(cx + tx + 16, base - th - 24);
        ctx.fill();
        ctx.fillStyle = pal.mid;
      }
      ctx.fillStyle = "rgba(255,210,120,0.6)";
      ctx.fillRect(cx - 4, base - 160, 8, 12);
      ctx.fillRect(cx + 70, base - 120, 8, 12);
    });
    hillLayer(ctx, camX * 0.45, H * 0.76 + yOff, W, H, pal.near, 26, 0.01, 7);
  },
  mountain(ctx, pal, camX, yOff, W, H, t) {
    sunAndClouds(ctx, pal, camX, yOff, W, t);
    peaks(ctx, W, camX, 0.1, H * 0.62 + yOff, 280, pal.far, "#ffffff");
    peaks(ctx, W, camX, 0.22, H * 0.7 + yOff, 200, pal.mid, "#eef6ff");
    hillLayer(ctx, camX * 0.4, H * 0.76 + yOff, W, H, pal.near, 30, 0.01, 5);
    ctx.fillStyle = "#3d7448";
    tiles(W, camX, 0.4, 60, (x, id) => {
      if (hash(id) < 0.4) return;
      const base = H * 0.76 + yOff + Math.sin((x + camX * 0.4) * 0.01 + 5) * 30 + 8;
      ctx.beginPath();
      ctx.moveTo(x - 12, base);
      ctx.lineTo(x, base - 44 - hash(id + 1) * 20);
      ctx.lineTo(x + 12, base);
      ctx.fill();
    });
  },
  snow(ctx, pal, camX, yOff, W, H, t) {
    sunAndClouds(ctx, pal, camX, yOff, W, t);
    peaks(ctx, W, camX, 0.1, H * 0.6 + yOff, 260, "#b7cfe4", "#ffffff");
    hillLayer(ctx, camX * 0.25, H * 0.66 + yOff, W, H, pal.mid, 40, 0.007, 3);
    hillLayer(ctx, camX * 0.42, H * 0.76 + yOff, W, H, pal.near, 30, 0.01, 8);
    // Gentle snowfall.
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 50; i++) {
      const x = (((hash(i) * W * 1.3 + Math.sin(t * 0.8 + i) * 20 - camX * 0.5) % W) + W) % W;
      const y = (((hash(i + 9) * H + t * (30 + hash(i + 3) * 30)) % H) + H) % H;
      circle(ctx, x, y, 1.5 + hash(i + 5) * 2);
    }
  },
  factory(ctx, pal, camX, yOff, W, H, t) {
    sunAndClouds(ctx, pal, camX, yOff, W, t);
    // Chimneys with drifting smoke.
    tiles(W, camX, 0.14, 260, (x, id) => {
      const base = H * 0.62 + yOff;
      const cx = x + hash(id) * 120;
      const h = 140 + hash(id + 1) * 120;
      ctx.fillStyle = pal.far;
      ctx.fillRect(cx, base - h, 34, h);
      ctx.fillRect(cx - 4, base - h, 42, 10);
      ctx.fillRect(cx - 80, base - 70, 200, 70);
      for (let k = 0; k < 4; k++) {
        const p = (t * 0.25 + k / 4 + hash(id)) % 1;
        ctx.fillStyle = `rgba(220,215,210,${0.45 * (1 - p)})`;
        circle(ctx, cx + 17 + p * 40, base - h - 10 - p * 120, 12 + p * 26);
      }
    });
    // Big turning gears.
    tiles(W, camX, 0.3, 300, (x, id) => {
      if (hash(id + 4) < 0.4) return;
      const r = 40 + hash(id) * 30;
      drawGearShape(ctx, x + 150, H * 0.7 + yOff, r, t * (id % 2 ? 0.4 : -0.4), pal.mid);
    });
    hillLayer(ctx, camX * 0.45, H * 0.78 + yOff, W, H, pal.near, 8, 0.01, 2);
    // Pipes along the bottom.
    ctx.fillStyle = "#5f6270";
    ctx.fillRect(0, H * 0.8 + yOff, W, 14);
    tiles(W, camX, 0.45, 180, (x) => ctx.fillRect(x, H * 0.8 + yOff - 4, 14, 22));
  },
  temple(ctx, pal, camX, yOff, W, H, t) {
    // Glowing golden glyphs in the dark.
    for (let i = 0; i < 36; i++) {
      const x = ((((i * 173 - camX * 0.2) % (W + 200)) + W + 200) % (W + 200)) - 100;
      const y = hash(i) * H * 0.8 + yOff;
      ctx.fillStyle = `rgba(255,200,90,${0.25 + 0.25 * Math.sin(t * 1.4 + i)})`;
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }
    // Rows of great pillars.
    for (const [par, col, wdt] of [
      [0.2, pal.far, 46],
      [0.38, pal.mid, 60],
    ] as const) {
      tiles(W, camX, par, 220, (x, id) => {
        if (par > 0.3 && hash(id) < 0.4) return;
        ctx.fillStyle = col;
        ctx.fillRect(x + 40, 0, wdt, H);
        ctx.fillRect(x + 32, H * 0.18 + yOff, wdt + 16, 16);
        ctx.fillRect(x + 32, H * 0.8 + yOff, wdt + 16, 16);
        ctx.fillStyle = "rgba(255,200,90,0.08)";
        ctx.fillRect(x + 44, 0, 6, H);
      });
    }
    hillLayer(ctx, camX * 0.45, H * 0.8 + yOff, W, H, pal.near, 10, 0.01, 3);
  },
};

function drawGearShape(ctx: Ctx, x: number, y: number, r: number, rot: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const teeth = 10;
  for (let i = 0; i < teeth * 2; i++) {
    const a = rot + (i * Math.PI) / teeth;
    const rr = i % 2 === 0 ? r : r * 0.8;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    ctx.lineTo(x + Math.cos(a + Math.PI / teeth / 1.5) * rr, y + Math.sin(a + Math.PI / teeth / 1.5) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  circle(ctx, x, y, r * 0.3);
}

function hillLayer(
  ctx: Ctx,
  off: number,
  base: number,
  W: number,
  H: number,
  color: string,
  amp: number,
  freq: number,
  seed: number,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W + 20; x += 20) {
    const wx = x + off;
    ctx.lineTo(
      x,
      base + Math.sin(wx * freq + seed) * amp + Math.sin(wx * freq * 2.4 + seed) * amp * 0.3,
    );
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.9;
  circle(ctx, x, y, 22 * s);
  circle(ctx, x + 24 * s, y - 10 * s, 28 * s);
  circle(ctx, x + 52 * s, y, 22 * s);
  ellipse(ctx, x + 26 * s, y + 8 * s, 46 * s, 14 * s);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
function drawSolid(ctx: Ctx, b: Box, theme: Theme, t: number) {
  if (b.kind === "wood") return drawPlank(ctx, b, false);
  drawSolidBody(ctx, b, b.kind, theme, true);
  if (b.belt) drawBelt(ctx, b, b.belt, t);
}

function drawSolidBody(ctx: Ctx, b: Rect, kind: SolidKind, theme: Theme, withTop: boolean) {
  if (kind === "sand" || kind === "brick" || kind === "metal" || kind === "snow") {
    return drawBuilt(ctx, b, kind, theme, withTop);
  }
  if (kind === "wood") kind = "grass";
  const dark = theme === "cave";
  let body = "#a8693a",
    dots = "#8d552c",
    top = "#6fcf4a",
    topLight = "#9be86b",
    edge = "#4d9e33";
  if (kind === "rock") {
    body = dark ? "#5b5470" : "#8a8f99";
    dots = dark ? "#4a4460" : "#757a84";
    top = dark ? "#6bbf8a" : "#a9b0b8";
    topLight = dark ? "#9be3ae" : "#c9cfd6";
    edge = dark ? "#4b9a6a" : "#8d949c";
  } else if (kind === "ice") {
    body = "#8fd0ee";
    dots = "#b9e6f8";
    top = "#e8fbff";
    topLight = "#ffffff";
    edge = "#a8def3";
  }
  ctx.fillStyle = body;
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  // Texture dots (deterministic).
  ctx.fillStyle = dots;
  const n = Math.floor((b.w * Math.min(b.h, 200)) / 2600);
  for (let i = 0; i < n; i++) {
    const hx = b.x + 10 + hash(b.x + i * 7.13) * (b.w - 20);
    const hy = b.y + 26 + hash(b.y + i * 3.71 + b.x) * Math.max(4, Math.min(b.h, 200) - 36);
    ellipse(ctx, hx, hy, 5 + hash(i) * 6, 3 + hash(i + 1) * 3);
  }
  if (!withTop) return;
  // Top surface
  ctx.fillStyle = edge;
  roundRect(ctx, b.x - 2, b.y - 2, b.w + 4, 16, 8);
  ctx.fill();
  ctx.fillStyle = top;
  roundRect(ctx, b.x - 2, b.y - 3, b.w + 4, 12, 7);
  ctx.fill();
  ctx.fillStyle = topLight;
  roundRect(ctx, b.x + 4, b.y - 2, b.w - 8, 4, 2);
  ctx.fill();
  if (kind === "grass" || (dark && kind === "rock")) {
    // Scalloped grass lip
    ctx.fillStyle = edge;
    for (let x = b.x + 6; x < b.x + b.w - 4; x += 14) ellipse(ctx, x, b.y + 12, 7, 5);
  }
}

interface BuiltStyle {
  body: string;
  line: string;
  top: string;
  topLight: string;
  edge: string;
  moss?: boolean;
}

function builtStyle(kind: "sand" | "brick" | "metal" | "snow", theme: Theme): BuiltStyle {
  if (kind === "sand")
    return { body: "#e2b768", line: "#c99c52", top: "#f5d892", topLight: "#fff1c4", edge: "#d6aa5c" };
  if (kind === "metal")
    return { body: "#6f7b88", line: "#4f5964", top: "#a7b2bd", topLight: "#d6dde4", edge: "#596470" };
  if (kind === "snow")
    return { body: "#7d90a6", line: "#6a7d93", top: "#ffffff", topLight: "#ffffff", edge: "#d5e5f3" };
  // Brick / cut stone, tinted per world.
  if (theme === "ruins")
    return {
      body: "#c4a57c",
      line: "#a5865f",
      top: "#7cbf5a",
      topLight: "#a6dc7c",
      edge: "#5f9e44",
      moss: true,
    };
  if (theme === "temple")
    return { body: "#9a7444", line: "#6f512d", top: "#e0b85a", topLight: "#ffe08a", edge: "#b08636" };
  if (theme === "desert")
    return { body: "#d9a35f", line: "#b98444", top: "#f0c987", topLight: "#ffe7b8", edge: "#c99550" };
  return { body: "#8d90a3", line: "#6c6f82", top: "#b5b8c8", topLight: "#d9dbe6", edge: "#777a8e" };
}

function drawBuilt(
  ctx: Ctx,
  b: Rect,
  kind: "sand" | "brick" | "metal" | "snow",
  theme: Theme,
  withTop: boolean,
) {
  const st = builtStyle(kind, theme);
  ctx.fillStyle = st.body;
  roundRect(ctx, b.x, b.y, b.w, b.h, kind === "metal" ? 4 : 8);
  ctx.fill();
  const hh = Math.min(b.h, 420);
  ctx.save();
  roundRect(ctx, b.x, b.y, b.w, hh, 8);
  ctx.clip();
  ctx.strokeStyle = st.line;
  ctx.fillStyle = st.line;
  if (kind === "brick") {
    ctx.lineWidth = 2;
    ctx.beginPath();
    let row = 0;
    for (let y = b.y + 14; y < b.y + hh; y += 24, row++) {
      ctx.moveTo(b.x, y);
      ctx.lineTo(b.x + b.w, y);
      const off = row % 2 ? 24 : 0;
      for (let x = b.x + off + 24; x < b.x + b.w; x += 48) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
      }
    }
    ctx.stroke();
  } else if (kind === "metal") {
    // Panels with rivets.
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = b.x + 60; x < b.x + b.w - 10; x += 60) {
      ctx.moveTo(x, b.y + 10);
      ctx.lineTo(x, b.y + hh);
    }
    ctx.stroke();
    for (let x = b.x + 8; x < b.x + b.w - 4; x += 20) circle(ctx, x, b.y + 18, 2.2);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(b.x, b.y + 24, b.w, 10);
  } else {
    const n = Math.floor((b.w * Math.min(hh, 200)) / 2600);
    for (let i = 0; i < n; i++) {
      const hx = b.x + 10 + hash(b.x + i * 7.13) * (b.w - 20);
      const hy = b.y + 26 + hash(b.y + i * 3.71 + b.x) * Math.max(4, Math.min(hh, 200) - 36);
      if (kind === "sand") ellipse(ctx, hx, hy, 6 + hash(i) * 6, 1.6);
      else ellipse(ctx, hx, hy, 5 + hash(i) * 6, 3 + hash(i + 1) * 3);
    }
  }
  ctx.restore();
  if (!withTop) return;
  ctx.fillStyle = st.edge;
  roundRect(ctx, b.x - 2, b.y - 2, b.w + 4, kind === "snow" ? 20 : 14, kind === "metal" ? 3 : 7);
  ctx.fill();
  ctx.fillStyle = st.top;
  roundRect(ctx, b.x - 2, b.y - 4, b.w + 4, kind === "snow" ? 16 : 11, kind === "metal" ? 3 : 7);
  ctx.fill();
  ctx.fillStyle = st.topLight;
  roundRect(ctx, b.x + 4, b.y - 3, b.w - 8, 4, 2);
  ctx.fill();
  if (kind === "snow") {
    // Snow drips over the edge.
    ctx.fillStyle = st.top;
    for (let x = b.x + 8; x < b.x + b.w - 6; x += 22) {
      ellipse(ctx, x, b.y + 12, 6, 4 + hash(x) * 6);
    }
  } else if (st.moss) {
    ctx.fillStyle = st.edge;
    for (let x = b.x + 6; x < b.x + b.w - 4; x += 16) ellipse(ctx, x, b.y + 9, 7, 3 + hash(x) * 5);
  }
}

function drawBelt(ctx: Ctx, b: Box, speed: number, t: number) {
  ctx.fillStyle = "#2f3138";
  roundRect(ctx, b.x - 2, b.y - 4, b.w + 4, 12, 6);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y - 4, b.w, 12);
  ctx.clip();
  ctx.fillStyle = "#ffcc33";
  const dir = Math.sign(speed);
  const off = (((t * speed) % 28) + 28) % 28;
  for (let x = b.x - 28 + off; x < b.x + b.w + 28; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, b.y - 2);
    ctx.lineTo(x + dir * 8, b.y + 2);
    ctx.lineTo(x, b.y + 6);
    ctx.lineTo(x + 4, b.y + 6);
    ctx.lineTo(x + 4 + dir * 8, b.y + 2);
    ctx.lineTo(x + 4, b.y - 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#9aa3ad";
  circle(ctx, b.x + 6, b.y + 2, 6);
  circle(ctx, b.x + b.w - 6, b.y + 2, 6);
}

/** Cracked block: wooden crate in green worlds, ice in snow, cut stone elsewhere. */
function drawCracked(ctx: Ctx, b: Box, theme: Theme, strong: boolean) {
  const crate =
    !strong &&
    (theme === "field" ||
      theme === "forest" ||
      theme === "hills" ||
      theme === "river" ||
      theme === "factory");
  const ice = !strong && theme === "snow";
  let body = "#b9a58a",
    light = "#d8c7a8",
    crack = "#5e4b38";
  if (strong) {
    body = "#77738a";
    light = "#9893aa";
    crack = "#2f2c3c";
  } else if (crate) {
    body = "#c88a4a";
    light = "#e3ac68";
    crack = "#6b4520";
  } else if (ice) {
    body = "#a8e0f5";
    light = "#e6f8ff";
    crack = "#4f9fc8";
  } else if (theme === "castle") {
    body = "#9a9db0";
    light = "#c3c6d4";
    crack = "#4c4e5e";
  } else if (theme === "cave") {
    body = "#6e6588";
    light = "#8f86aa";
    crack = "#2c2640";
  } else if (theme === "temple") {
    body = "#b48b55";
    light = "#d9b27a";
    crack = "#4a3218";
  } else if (theme === "mountain") {
    body = "#9aa0aa";
    light = "#c4c9d1";
    crack = "#4d525c";
  }
  ctx.fillStyle = "rgba(0,0,0,0.15)";
  roundRect(ctx, b.x + 2, b.y + 3, b.w, b.h, 6);
  ctx.fill();
  ctx.fillStyle = body;
  roundRect(ctx, b.x, b.y, b.w, b.h, 6);
  ctx.fill();
  ctx.fillStyle = light;
  roundRect(ctx, b.x + 4, b.y + 3, b.w - 8, 5, 3);
  ctx.fill();
  ctx.save();
  roundRect(ctx, b.x, b.y, b.w, b.h, 6);
  ctx.clip();
  if (crate) {
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineWidth = 4;
    ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = b.y; y < b.y + b.h; y += 60) {
      ctx.moveTo(b.x + 4, y + 4);
      ctx.lineTo(b.x + b.w - 4, Math.min(b.y + b.h - 4, y + 56));
    }
    ctx.stroke();
  }
  // Zig-zag cracks.
  ctx.strokeStyle = crack;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  const cracks = Math.max(2, Math.round((b.w * b.h) / 4000));
  ctx.beginPath();
  for (let c = 0; c < cracks; c++) {
    let x = b.x + b.w * (0.15 + 0.7 * hash(b.x + c * 13.7));
    let y = b.y + b.h * hash(b.y + c * 5.3) * 0.4;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (hash(x + s * 3.1) - 0.5) * b.w * 0.45;
      y += 6 + hash(y + s) * Math.max(10, b.h * 0.22);
      ctx.lineTo(Math.max(b.x + 3, Math.min(b.x + b.w - 3, x)), Math.min(b.y + b.h - 3, y));
    }
  }
  ctx.stroke();
  ctx.restore();
  if (strong) {
    // Iron corners + a little stone-ball emblem: only the Stone Ball can break this.
    ctx.fillStyle = "#4a4756";
    for (const [cx, cy] of [
      [b.x, b.y],
      [b.x + b.w - 10, b.y],
      [b.x, b.y + b.h - 10],
      [b.x + b.w - 10, b.y + b.h - 10],
    ] as const) {
      ctx.fillRect(cx, cy, 10, 10);
    }
    const ey = b.y + Math.min(b.h / 2, 60);
    ctx.fillStyle = "rgba(30,28,40,0.35)";
    circle(ctx, b.x + b.w / 2, ey, 13);
    drawBall(ctx, b.x + b.w / 2, ey, "stone", 0, 0.55, 0.55, 0, false);
  }
}

const GATE_COLS = ["#ff5a4f", "#4cc3ff", "#ffd23f", "#7dff8a", "#ff8fd1"];

function drawGate(ctx: Ctx, b: Box, i: number) {
  if (b.h <= 1) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x - 4, b.y, b.w + 8, b.h);
  ctx.clip();
  ctx.fillStyle = "rgba(30,25,35,0.45)";
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = "#4a4756";
  for (let x = b.x + 4; x < b.x + b.w - 2; x += 12) {
    roundRect(ctx, x, b.y, 6, b.h, 3);
    ctx.fill();
  }
  ctx.fillStyle = "#5f5c6c";
  for (let y = b.y + 30; y < b.y + b.h; y += 70) ctx.fillRect(b.x, y, b.w, 7);
  ctx.fillStyle = "#3a3846";
  ctx.fillRect(b.x - 4, b.y, b.w + 8, 10);
  ctx.fillStyle = pk(GATE_COLS, i);
  circle(ctx, b.x + b.w / 2, b.y + 5, 4);
  ctx.restore();
}

function drawButton(ctx: Ctx, x: number, y: number, on: boolean, gate: number) {
  ctx.fillStyle = "#5d6470";
  roundRect(ctx, x - 22, y - 6, 44, 6, 3);
  ctx.fill();
  ctx.fillStyle = on ? "#3fd46a" : pk(GATE_COLS, gate);
  const h = on ? 4 : 10;
  roundRect(ctx, x - 15, y - 6 - h, 30, h + 2, 5);
  ctx.fill();
  if (!on) {
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    roundRect(ctx, x - 10, y - 14, 20, 3, 2);
    ctx.fill();
  }
}

function drawRock(ctx: Ctx, r: RockRt, theme: Theme) {
  let alpha = 1;
  if (r.state === "gone") {
    if (r.t < 1.8) return;
    alpha = Math.min(1, (r.t - 1.8) / 0.8);
  }
  const jitter = r.state === "shake" ? Math.sin(r.t * 70) * 2.5 : 0;
  const x = r.x + jitter;
  const y = r.state === "gone" ? r.homeY : r.y;
  const h = ROCK / 2;
  ctx.globalAlpha = alpha;
  if (theme === "snow") {
    // Icicle
    ctx.fillStyle = "#bfe9ff";
    ctx.beginPath();
    ctx.moveTo(x - h, y - h);
    ctx.lineTo(x + h, y - h);
    ctx.lineTo(x + 4, y + h + 10);
    ctx.lineTo(x - 2, y + h + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.moveTo(x - h + 6, y - h + 2);
    ctx.lineTo(x - 4, y - h + 2);
    ctx.lineTo(x - 3, y + h);
    ctx.closePath();
    ctx.fill();
  } else {
    const dark = theme === "cave" || theme === "temple";
    ctx.fillStyle = dark ? "#6c6280" : "#8f8476";
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rr = h * (0.8 + 0.25 * hash(r.homeY + r.x * 0.1 + i));
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark ? "#8b80a3" : "#b0a595";
    ellipse(ctx, x - 5, y - 6, 9, 6);
    ctx.strokeStyle = "rgba(40,30,25,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 2);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x + 6, y - 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPlank(ctx: Ctx, b: Box, metal: boolean) {
  ctx.fillStyle = metal ? "#c98b4e" : "#c48a4a";
  roundRect(ctx, b.x, b.y, b.w, b.h, 5);
  ctx.fill();
  ctx.fillStyle = "#e3ac68";
  roundRect(ctx, b.x + 2, b.y + 1, b.w - 4, 5, 3);
  ctx.fill();
  ctx.strokeStyle = "#8a5a2b";
  ctx.lineWidth = 2;
  for (let x = b.x + 30; x < b.x + b.w - 10; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, b.y + 3);
    ctx.lineTo(x, b.y + b.h - 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#6b4520";
  circle(ctx, b.x + 8, b.y + b.h / 2 + 2, 2);
  circle(ctx, b.x + b.w - 8, b.y + b.h / 2 + 2, 2);
}

function drawSwing(ctx: Ctx, px: number, py: number, b: Box) {
  ctx.strokeStyle = "#7a5530";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(b.x + 10, b.y + 2);
  ctx.moveTo(px, py);
  ctx.lineTo(b.x + b.w - 10, b.y + 2);
  ctx.stroke();
  ctx.fillStyle = "#5a5f6a";
  circle(ctx, px, py, 7);
  ctx.fillStyle = "#9aa1ad";
  circle(ctx, px - 2, py - 2, 3);
  drawPlank(ctx, b, false);
}

function drawStone(
  ctx: Ctx,
  b: { x: number; y: number; w: number; h: number },
  heavy: boolean,
  warn: number,
) {
  ctx.fillStyle = "rgba(0,0,0,0.15)";
  roundRect(ctx, b.x + 3, b.y + 4, b.w, b.h, 10);
  ctx.fill();
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  g.addColorStop(0, heavy ? "#8d8a99" : "#a9a6b2");
  g.addColorStop(1, heavy ? "#5f5c6c" : "#7d7a88");
  ctx.fillStyle = g;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(50,45,60,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x + b.w * 0.2, b.y + b.h * 0.3);
  ctx.lineTo(b.x + b.w * 0.4, b.y + b.h * 0.5);
  ctx.lineTo(b.x + b.w * 0.35, b.y + b.h * 0.75);
  ctx.moveTo(b.x + b.w * 0.7, b.y + b.h * 0.2);
  ctx.lineTo(b.x + b.w * 0.6, b.y + b.h * 0.45);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  roundRect(ctx, b.x + 6, b.y + 5, b.w - 12, 6, 3);
  ctx.fill();
  if (heavy) {
    // Metal bands + warning stripes at the bottom edge.
    ctx.fillStyle = "#4a4756";
    ctx.fillRect(b.x, b.y + b.h * 0.42, b.w, 8);
    ctx.fillStyle = warn ? "#ff5a4f" : "#ffcc33";
    for (let x = b.x + 4; x < b.x + b.w - 8; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, b.y + b.h);
      ctx.lineTo(x + 8, b.y + b.h - 10);
      ctx.lineTo(x + 14, b.y + b.h - 10);
      ctx.lineTo(x + 6, b.y + b.h);
      ctx.fill();
    }
  }
}

function drawThorns(ctx: Ctx, x: number, y: number, w: number, dir: "up" | "down") {
  const n = Math.max(1, Math.floor(w / 14));
  const sw = w / n;
  const sgn = dir === "up" ? -1 : 1;
  ctx.fillStyle = "#4e3a54";
  ctx.fillRect(x, dir === "up" ? y - 4 : y, w, 4);
  for (let i = 0; i < n; i++) {
    const bx = x + i * sw;
    ctx.fillStyle = "#5c4563";
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + sw / 2, y + sgn * 18);
    ctx.lineTo(bx + sw, y);
    ctx.fill();
    ctx.fillStyle = "#e7d7ec";
    ctx.beginPath();
    ctx.moveTo(bx + sw / 2 - 2, y + sgn * 12);
    ctx.lineTo(bx + sw / 2, y + sgn * 18);
    ctx.lineTo(bx + sw / 2 + 2, y + sgn * 12);
    ctx.fill();
  }
}

function drawSpring(ctx: Ctx, x: number, y: number, power: 1 | 2 | 3, anim: number) {
  const col = power === 1 ? "#3bb7ff" : power === 2 ? "#ffad1f" : "#ff4f7b";
  const h = 20 - Math.sin(anim * Math.PI) * 10 + anim * 6;
  ctx.fillStyle = "#5d6470";
  roundRect(ctx, x - 22, y - 5, 44, 5, 2);
  ctx.fill();
  ctx.strokeStyle = "#9aa3b0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  const coils = 3 + power;
  for (let i = 0; i <= coils; i++) {
    const cy = y - 5 - (h * i) / coils;
    ctx.lineTo(x + (i % 2 ? 12 : -12), cy);
  }
  ctx.stroke();
  ctx.fillStyle = col;
  roundRect(ctx, x - 24, y - 9 - h, 48, 9, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  roundRect(ctx, x - 20, y - 8 - h, 40, 3, 2);
  ctx.fill();
  // Power pips
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < power; i++) circle(ctx, x - (power - 1) * 5 + i * 10, y - 4.5 - h, 1.8);
}

function drawCheckpoint(ctx: Ctx, x: number, y: number, on: boolean, latest: boolean, t: number) {
  if (on) {
    const g = ctx.createRadialGradient(x, y - 50, 4, x, y - 50, 60);
    g.addColorStop(0, `rgba(125,255,138,${latest ? 0.45 + 0.15 * Math.sin(t * 4) : 0.2})`);
    g.addColorStop(1, "rgba(125,255,138,0)");
    ctx.fillStyle = g;
    circle(ctx, x, y - 50, 60);
  }
  ctx.fillStyle = "#6d5a48";
  roundRect(ctx, x - 3, y - 80, 6, 80, 3);
  ctx.fill();
  ctx.fillStyle = "#4b3c30";
  ellipse(ctx, x, y, 12, 4);
  const wave = Math.sin(t * 5) * 3;
  ctx.fillStyle = on ? "#3fd46a" : "#b9b4ab";
  ctx.beginPath();
  ctx.moveTo(x + 3, y - 80);
  ctx.quadraticCurveTo(x + 18, y - 76 + wave, x + 34, y - 70);
  ctx.quadraticCurveTo(x + 18, y - 62 - wave, x + 3, y - 58);
  ctx.fill();
  ctx.fillStyle = on ? "#c9ffd4" : "#e6e2da";
  circle(ctx, x, y - 82, 5);
}

const FORM_COL: Record<Form, string> = { normal: "#ff4d3d", stone: "#9a98a6", balloon: "#64cdfa" };

function drawStation(ctx: Ctx, x: number, y: number, form: Form, t: number, near: boolean) {
  // Pedestal
  ctx.fillStyle = "#857b92";
  roundRect(ctx, x - 22, y - 26, 44, 26, 6);
  ctx.fill();
  ctx.fillStyle = "#a59cb2";
  roundRect(ctx, x - 26, y - 32, 52, 10, 5);
  ctx.fill();
  // Glow ring
  const cy = y - 62 + Math.sin(t * 2.5) * 4;
  const glow = ctx.createRadialGradient(x, cy, 4, x, cy, near ? 50 : 38);
  glow.addColorStop(0, FORM_COL[form] + "aa");
  glow.addColorStop(1, FORM_COL[form] + "00");
  ctx.fillStyle = glow;
  circle(ctx, x, cy, near ? 50 : 38);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -t * 20;
  ctx.beginPath();
  ctx.arc(x, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  drawBall(ctx, x, cy, form, t * 1.5, 0.7, 0.7, t, false);
  if (near) {
    ctx.fillStyle = "#ffffff";
    starPath(ctx, x + 22, cy - 22, 6, 2.5, 4, t * 3);
    ctx.fill();
  }
}

function drawFlag(ctx: Ctx, x: number, y: number, t: number, raise: number) {
  ctx.fillStyle = "#e9e3d5";
  roundRect(ctx, x - 3, y - 170, 6, 170, 3);
  ctx.fill();
  ctx.fillStyle = "#ffd23f";
  circle(ctx, x, y - 172, 7);
  ctx.fillStyle = "#7a6a55";
  roundRect(ctx, x - 14, y - 8, 28, 8, 3);
  ctx.fill();
  const fy = y - 100 - raise * 60;
  const amp = 4 + raise * 4;
  ctx.fillStyle = "#ff4d3d";
  ctx.beginPath();
  ctx.moveTo(x + 3, fy - 30);
  for (let i = 0; i <= 10; i++) {
    const fx = x + 3 + i * 6;
    ctx.lineTo(fx, fy - 30 + Math.sin(t * 6 + i * 0.6) * amp * (i / 10));
  }
  for (let i = 10; i >= 0; i--) {
    const fx = x + 3 + i * 6;
    ctx.lineTo(fx, fy + 10 + Math.sin(t * 6 + i * 0.6) * amp * (i / 10));
  }
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 3; i++) {
    const fx = x + 18 + i * 14;
    starPath(ctx, fx, fy - 10 + Math.sin(t * 6 + (i * 14) / 10) * amp * 0.5, 4, 1.8, 5, 0);
    ctx.fill();
  }
}

const EGG_SPOTS = ["#ff8fb1", "#7ccfff", "#a0e870", "#ffb84d", "#c49bff"];

function drawEgg(ctx: Ctx, x: number, y: number, t: number, i: number, hidden: boolean) {
  const by = y + Math.sin(t * 3 + i) * 4;
  const g = ctx.createRadialGradient(x, by, 2, x, by, 30);
  g.addColorStop(0, hidden ? "rgba(255,215,120,0.55)" : "rgba(255,255,220,0.45)");
  g.addColorStop(1, "rgba(255,255,220,0)");
  ctx.fillStyle = g;
  circle(ctx, x, by, 30);
  ctx.fillStyle = "#fff8ea";
  ctx.beginPath();
  ctx.ellipse(x, by, 11, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pk(EGG_SPOTS, i);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let k = 0; k <= 6; k++) ctx.lineTo(x - 10 + k * 3.4, by + (k % 2 ? -3 : 2));
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ellipse(ctx, x - 4, by - 6, 3, 4);
  if (Math.sin(t * 4 + i * 1.7) > 0.8) {
    ctx.fillStyle = "#ffffff";
    starPath(ctx, x + 10, by - 12, 4, 1.5, 4, 0);
    ctx.fill();
  }
}

function drawStar(ctx: Ctx, x: number, y: number, t: number, i: number) {
  const by = y + Math.sin(t * 2.6 + i) * 5;
  const sc = 1 + Math.sin(t * 5 + i) * 0.08;
  const g = ctx.createRadialGradient(x, by, 2, x, by, 34);
  g.addColorStop(0, "rgba(255,220,80,0.55)");
  g.addColorStop(1, "rgba(255,220,80,0)");
  ctx.fillStyle = g;
  circle(ctx, x, by, 34);
  ctx.fillStyle = "#ffcc1f";
  starPath(ctx, x, by, 16 * sc, 7.5 * sc, 5, Math.sin(t * 2 + i) * 0.3);
  ctx.fill();
  ctx.strokeStyle = "#e69a00";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  circle(ctx, x - 4, by - 5, 3);
}

function drawEnemy(ctx: Ctx, en: EnemyRt, t: number) {
  const x = en.x;
  const y = en.y;
  if (!en.alive) {
    if (en.deadT > 0.6) return;
    ctx.globalAlpha = 1 - en.deadT / 0.6;
    ctx.fillStyle = en.kind === "bug" ? "#ff8a2a" : "#2fcfa9";
    ellipse(ctx, x, y - 4, en.w * 0.6, 5);
    ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ellipse(ctx, x, en.baseY - 1, en.w * 0.45, 4);
  if (en.kind === "bug") {
    const step = Math.sin(t * 14);
    ctx.strokeStyle = "#3a2a1a";
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      const lx = x + i * 10;
      ctx.beginPath();
      ctx.moveTo(lx, y - 8);
      ctx.lineTo(lx + (i % 2 === 0 ? step : -step) * 4, y);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(x, y - en.h, x, y);
    g.addColorStop(0, "#ffb347");
    g.addColorStop(1, "#ff7a1a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - 9, en.w / 2, en.h * 0.62, 0, Math.PI, 0);
    ctx.lineTo(x + en.w / 2, y - 7);
    ctx.lineTo(x - en.w / 2, y - 7);
    ctx.fill();
    // Shell stripes (no face)
    ctx.strokeStyle = "#8a3d0a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 9 - en.h * 0.6);
    ctx.lineTo(x, y - 8);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ellipse(ctx, x - 8, y - 17, 5, 2.5);
  } else if (en.kind === "bouncer") {
    const air = (en.baseY - en.y) / 120;
    const sq = air < 0.08 ? 1.25 : 1 - air * 0.12;
    const w = (en.w / 2) * sq;
    const h = en.h * (2 - sq) * 0.5;
    const g = ctx.createRadialGradient(x - 5, y - h - 6, 2, x, y - h, w + 6);
    g.addColorStop(0, "#9ff5dc");
    g.addColorStop(1, "#1fbf96");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - h, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ellipse(ctx, x - w * 0.35, y - h * 1.45, w * 0.25, h * 0.18);
  } else {
    // Spiky dome — never safe to stomp.
    ctx.fillStyle = "#4c3a63";
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / n);
      const cx = x + Math.cos(a) * en.w * 0.42;
      const cy = y - 6 + Math.sin(a) * en.h * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a + 1.4) * 6, cy + Math.sin(a + 1.4) * 6);
      ctx.lineTo(x + Math.cos(a) * en.w * 0.72, y - 6 + Math.sin(a) * en.h * 1.25);
      ctx.lineTo(cx + Math.cos(a - 1.4) * 6, cy + Math.sin(a - 1.4) * 6);
      ctx.fill();
    }
    ctx.fillStyle = "#8a6bb0";
    ctx.beginPath();
    ctx.ellipse(x, y - 4, en.w * 0.45, en.h * 0.8, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#5e4780";
    ctx.fillRect(x - en.w * 0.45, y - 5, en.w * 0.9, 5);
    const step = Math.sin(t * 10) * 3;
    ctx.fillStyle = "#3a2c4c";
    ellipse(ctx, x - 9 + step, y - 1, 5, 3);
    ellipse(ctx, x + 9 - step, y - 1, 5, 3);
  }
}

export function drawBall(
  ctx: Ctx,
  x: number,
  y: number,
  form: Form,
  rot: number,
  sx: number,
  sy: number,
  wobble: number,
  underwater: boolean,
) {
  ctx.save();
  if (form === "balloon") {
    const bob = Math.sin(wobble * 3) * 2;
    ctx.strokeStyle = "#f5f5f5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + R * sy + 4);
    ctx.quadraticCurveTo(x + Math.sin(wobble * 4) * 6, y + R + 14, x - 2, y + R + 24);
    ctx.stroke();
    ctx.translate(x, y + bob);
    ctx.scale(sx * 1.05, sy * 1.12);
    const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, R + 4);
    g.addColorStop(0, "#d4f3ff");
    g.addColorStop(0.5, "#64cdfa");
    g.addColorStop(1, "#2a97d8");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -2, R, R + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a97d8";
    ctx.beginPath();
    ctx.moveTo(-4, R);
    ctx.lineTo(4, R);
    ctx.lineTo(0, R - 5);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ellipse(ctx, -7, -10, 4, 7);
    ctx.restore();
    return;
  }
  // Shadow-less ball with squash/stretch, rotating band shows rolling.
  ctx.translate(x, y + R * (1 - sy));
  ctx.scale(sx, sy);
  const stone = form === "stone";
  const g = ctx.createRadialGradient(-6, -7, 2, 0, 0, R + 2);
  if (stone) {
    g.addColorStop(0, "#d6d4de");
    g.addColorStop(0.6, "#9a98a6");
    g.addColorStop(1, "#6a6878");
  } else {
    g.addColorStop(0, "#ff9a85");
    g.addColorStop(0.55, "#ff3b2f");
    g.addColorStop(1, "#c41f1a");
  }
  ctx.fillStyle = g;
  circle(ctx, 0, 0, R);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(rot);
  if (stone) {
    ctx.strokeStyle = "rgba(60,55,70,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-3, -1);
    ctx.lineTo(-6, 9);
    ctx.moveTo(6, -12);
    ctx.lineTo(9, 2);
    ctx.lineTo(15, 6);
    ctx.stroke();
    ctx.fillStyle = "rgba(70,65,80,0.35)";
    circle(ctx, 8, -5, 3);
    circle(ctx, -9, 8, 2.5);
  } else {
    ctx.strokeStyle = "rgba(255,210,200,0.35)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, -0.6, 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, Math.PI - 0.6, Math.PI + 0.6);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed shine highlight (not a face).
  ctx.fillStyle = stone ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.6)";
  ellipse(ctx, -6, -8, 5, 3.5);
  if (underwater) {
    ctx.strokeStyle = "rgba(220,245,255,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, R + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWater(ctx: Ctx, x: number, y: number, w: number, h: number, deep: boolean, t: number) {
  const g = ctx.createLinearGradient(0, y, 0, y + Math.min(h, 300));
  g.addColorStop(0, deep ? "rgba(52,160,230,0.62)" : "rgba(110,200,245,0.5)");
  g.addColorStop(1, deep ? "rgba(20,80,170,0.78)" : "rgba(80,170,230,0.6)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (let px = x; px <= x + w; px += 10) ctx.lineTo(px, y + Math.sin(px * 0.05 + t * 3) * 2.5);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(235,250,255,0.85)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let px = x; px <= x + w; px += 10) ctx.lineTo(px, y + Math.sin(px * 0.05 + t * 3) * 2.5);
  ctx.stroke();
  if (deep) {
    // Light rays
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let i = 0; i < w / 120; i++) {
      const rx = x + 40 + i * 120 + Math.sin(t * 0.7 + i) * 20;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.lineTo(rx + 30, y);
      ctx.lineTo(rx + 70, y + Math.min(h, 260));
      ctx.lineTo(rx + 20, y + Math.min(h, 260));
      ctx.fill();
    }
  }
}

function drawWaterfall(ctx: Ctx, x: number, y: number, w: number, h: number, t: number) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "rgba(120,200,250,0.55)");
  g.addColorStop(0.5, "rgba(200,240,255,0.75)");
  g.addColorStop(1, "rgba(120,200,250,0.55)");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const lx = x + 8 + (i * (w - 16)) / 5;
    const off = (t * 220 + i * 50) % 80;
    ctx.beginPath();
    for (let yy = y - 80 + off; yy < y + h; yy += 80) {
      ctx.moveTo(lx, yy);
      ctx.lineTo(lx, yy + 40);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (let i = 0; i < 7; i++) circle(ctx, x + (i / 6) * w, y + h - 4 + Math.sin(t * 6 + i) * 3, 9);
}

function drawSign(ctx: Ctx, x: number, y: number, text: string) {
  ctx.font = "700 13px Fredoka, Nunito, sans-serif";
  const tw = ctx.measureText(text).width + 18;
  ctx.fillStyle = "#7a5530";
  ctx.fillRect(x - 3, y - 54, 6, 54);
  ctx.fillStyle = "#e9c48a";
  roundRect(ctx, x - tw / 2, y - 80, tw, 30, 6);
  ctx.fill();
  ctx.strokeStyle = "#a0713e";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#4a3016";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y - 65);
  ctx.textBaseline = "alphabetic";
}

function drawDeco(ctx: Ctx, d: DecoDef, t: number, theme: Theme) {
  const { x, y, s, c } = d;
  switch (d.kind) {
    case "tree": {
      ctx.fillStyle = "#8a5a33";
      roundRect(ctx, x - 7 * s, y - 70 * s, 14 * s, 72 * s, 4);
      ctx.fill();
      const sway = Math.sin(t * 1.2 + x) * 2;
      const greens = ["#4fb848", "#5cc451", "#46a842", "#6acb5a", "#3f9e3c"];
      ctx.fillStyle = pk(greens, c);
      circle(ctx, x + sway, y - 95 * s, 36 * s);
      circle(ctx, x - 28 * s + sway, y - 72 * s, 26 * s);
      circle(ctx, x + 28 * s + sway, y - 74 * s, 27 * s);
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      circle(ctx, x - 10 * s + sway, y - 108 * s, 14 * s);
      break;
    }
    case "pine": {
      ctx.fillStyle = "#7a4f2c";
      ctx.fillRect(x - 5 * s, y - 24 * s, 10 * s, 26 * s);
      ctx.fillStyle = pk(["#2f7d45", "#358a4b", "#2a7040", "#3c9655", "#2f8048"], c);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x - (34 - i * 7) * s, y - (20 + i * 30) * s);
        ctx.lineTo(x, y - (70 + i * 30) * s);
        ctx.lineTo(x + (34 - i * 7) * s, y - (20 + i * 30) * s);
        ctx.fill();
      }
      break;
    }
    case "bush": {
      ctx.fillStyle =
        theme === "cave"
          ? "#3f7a5a"
          : pk(["#58b848", "#4caa45", "#62c357", "#47a040", "#5bbd4f"], c);
      circle(ctx, x - 14 * s, y - 10 * s, 15 * s);
      circle(ctx, x + 2 * s, y - 18 * s, 18 * s);
      circle(ctx, x + 18 * s, y - 10 * s, 14 * s);
      ctx.fillStyle = "#ff7aa8";
      if (c % 2 === 0) {
        circle(ctx, x - 6 * s, y - 20 * s, 3);
        circle(ctx, x + 12 * s, y - 14 * s, 3);
      }
      break;
    }
    case "flower": {
      const sway = Math.sin(t * 2 + x * 0.1) * 3 * s;
      ctx.strokeStyle = "#3f9e3c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x, y - 10 * s, x + sway, y - 20 * s);
      ctx.stroke();
      const petals = pk(["#ff6fa1", "#ffd23f", "#ffffff", "#7cc8ff", "#ff9a4d"], c);
      ctx.fillStyle = petals ?? "#ffffff";
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + t * 0.2;
        circle(ctx, x + sway + Math.cos(a) * 5 * s, y - 20 * s + Math.sin(a) * 5 * s, 4 * s);
      }
      ctx.fillStyle = "#ffb000";
      circle(ctx, x + sway, y - 20 * s, 3 * s);
      break;
    }
    case "grass": {
      ctx.strokeStyle = theme === "hills" ? "#6fb246" : "#3f9e3c";
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(t * 2.2 + x * 0.05 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(x + i * 4, y);
        ctx.quadraticCurveTo(
          x + i * 5,
          y - 8 * s,
          x + i * 6 + sway,
          y - (12 + Math.abs(i) * -2 + 4) * s,
        );
        ctx.stroke();
      }
      break;
    }
    case "mushroom": {
      ctx.fillStyle = "#f6ead2";
      roundRect(ctx, x - 4 * s, y - 14 * s, 8 * s, 15 * s, 3);
      ctx.fill();
      const glow = theme === "cave";
      ctx.fillStyle = glow
        ? pk(["#7ef0ff", "#ff8fe0", "#9dff8f", "#ffd27a", "#8fb7ff"], c)
        : pk(["#ff4d3d", "#ff8a2a", "#c97b4a", "#ff4d3d", "#e05a9b"], c);
      if (glow) {
        ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 2 + x);
        circle(ctx, x, y - 16 * s, 20 * s);
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      ctx.ellipse(x, y - 14 * s, 13 * s, 9 * s, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      circle(ctx, x - 5 * s, y - 18 * s, 2.2 * s);
      circle(ctx, x + 5 * s, y - 17 * s, 1.8 * s);
      break;
    }
    case "rock": {
      ctx.fillStyle = theme === "cave" ? "#4c4566" : "#9ea4ab";
      ctx.beginPath();
      ctx.ellipse(x, y - 4, 16 * s, 11 * s, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ellipse(ctx, x - 5 * s, y - 9 * s, 5 * s, 2.5 * s);
      break;
    }
    case "crystal": {
      const cols = ["#7ef0ff", "#ff8fe0", "#9dff8f", "#ffd27a", "#8fb7ff"];
      ctx.fillStyle = pk(cols, c);
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 2 + x);
      circle(ctx, x, y - 16 * s, 26 * s);
      ctx.globalAlpha = 0.95;
      for (let i = -1; i <= 1; i++) {
        const h = (i === 0 ? 34 : 22) * s;
        ctx.beginPath();
        ctx.moveTo(x + i * 9 * s - 5 * s, y);
        ctx.lineTo(x + i * 11 * s, y - h);
        ctx.lineTo(x + i * 9 * s + 5 * s, y);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "reed": {
      ctx.strokeStyle = "#5a9a3c";
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const sway = Math.sin(t * 1.8 + x * 0.04 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(x + i * 5, y);
        ctx.lineTo(x + i * 6 + sway, y - 30 * s);
        ctx.stroke();
        ctx.fillStyle = "#8a5a33";
        ellipse(ctx, x + i * 6 + sway, y - 32 * s, 2.5, 6 * s);
      }
      break;
    }
    case "cactus": {
      ctx.fillStyle = pk(["#5fa350", "#6bb35a", "#529447"], c);
      roundRect(ctx, x - 7 * s, y - 52 * s, 14 * s, 54 * s, 7 * s);
      ctx.fill();
      roundRect(ctx, x - 20 * s, y - 38 * s, 8 * s, 20 * s, 4 * s);
      ctx.fill();
      roundRect(ctx, x - 20 * s, y - 24 * s, 16 * s, 7 * s, 3 * s);
      ctx.fill();
      roundRect(ctx, x + 12 * s, y - 44 * s, 8 * s, 22 * s, 4 * s);
      ctx.fill();
      roundRect(ctx, x + 4 * s, y - 28 * s, 16 * s, 7 * s, 3 * s);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(x - 3 * s, y - 48 * s, 2, 44 * s);
      if (c % 2 === 0) {
        ctx.fillStyle = "#ff7aa8";
        circle(ctx, x, y - 54 * s, 4 * s);
      }
      break;
    }
    case "pillar": {
      const h = (50 + (c % 3) * 22) * s;
      ctx.fillStyle = theme === "temple" ? "#b08a55" : "#d8c6a2";
      ctx.fillRect(x - 10 * s, y - h, 20 * s, h);
      ctx.fillRect(x - 14 * s, y - 6 * s, 28 * s, 6 * s);
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(x - 4 * s, y - h, 3 * s, h);
      ctx.fillRect(x + 4 * s, y - h, 3 * s, h);
      // Broken top
      ctx.fillStyle = theme === "temple" ? "#b08a55" : "#d8c6a2";
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y - h);
      ctx.lineTo(x - 4 * s, y - h - 8 * s);
      ctx.lineTo(x + 2 * s, y - h - 2 * s);
      ctx.lineTo(x + 10 * s, y - h - 10 * s);
      ctx.lineTo(x + 10 * s, y - h);
      ctx.fill();
      break;
    }
    case "torch": {
      ctx.fillStyle = "#6b4520";
      ctx.fillRect(x - 3, y - 40 * s, 6, 40 * s);
      ctx.fillStyle = "#4a4756";
      ctx.fillRect(x - 7, y - 44 * s, 14, 6);
      const f = Math.sin(t * 14 + x) * 2;
      const g = ctx.createRadialGradient(x, y - 54 * s, 2, x, y - 54 * s, 40);
      g.addColorStop(0, "rgba(255,190,90,0.45)");
      g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g;
      circle(ctx, x, y - 54 * s, 40);
      ctx.fillStyle = "#ff8a2a";
      ellipse(ctx, x, y - 52 * s, 7, 11 + f);
      ctx.fillStyle = "#ffe27a";
      ellipse(ctx, x, y - 50 * s, 3.5, 6 + f * 0.5);
      break;
    }
    case "gear": {
      drawGearShape(ctx, x, y - 22 * s, 24 * s, t * (c % 2 ? 1 : -1), "#8a8f99");
      ctx.fillStyle = "#c9cfd6";
      circle(ctx, x, y - 22 * s, 5 * s);
      break;
    }
    case "barrel": {
      ctx.fillStyle = pk(["#c0703a", "#4f8fc0", "#c94a3d"], c);
      roundRect(ctx, x - 14 * s, y - 36 * s, 28 * s, 36 * s, 6 * s);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(x - 14 * s, y - 30 * s, 28 * s, 3 * s);
      ctx.fillRect(x - 14 * s, y - 9 * s, 28 * s, 3 * s);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(x - 8 * s, y - 34 * s, 4 * s, 32 * s);
      break;
    }
    case "urn": {
      ctx.fillStyle = pk(["#c9783f", "#b8653a", "#d48b4c"], c);
      ctx.beginPath();
      ctx.ellipse(x, y - 14 * s, 13 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 6 * s, y - 32 * s, 12 * s, 8 * s);
      ctx.fillRect(x - 9 * s, y - 34 * s, 18 * s, 4 * s);
      ctx.fillStyle = "#3b2a14";
      ctx.fillRect(x - 12 * s, y - 16 * s, 24 * s, 3 * s);
      break;
    }
    case "snowpine": {
      ctx.fillStyle = "#7a4f2c";
      ctx.fillRect(x - 5 * s, y - 24 * s, 10 * s, 26 * s);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = pk(["#2f6d55", "#357a5d", "#2a6450"], c);
        ctx.beginPath();
        ctx.moveTo(x - (34 - i * 7) * s, y - (20 + i * 30) * s);
        ctx.lineTo(x, y - (70 + i * 30) * s);
        ctx.lineTo(x + (34 - i * 7) * s, y - (20 + i * 30) * s);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(x - (16 - i * 3) * s, y - (48 + i * 30) * s);
        ctx.lineTo(x, y - (70 + i * 30) * s);
        ctx.lineTo(x + (16 - i * 3) * s, y - (48 + i * 30) * s);
        ctx.fill();
      }
      break;
    }
  }
}

function drawButterflies(
  ctx: Ctx,
  theme: Theme,
  camX: number,
  W: number,
  t: number,
  groundY: number,
) {
  if (theme === "cave" || theme === "temple") {
    // Fireflies instead
    for (let i = 0; i < 10; i++) {
      const ax = Math.floor(camX / 500) * 500 + i * 160;
      const x = ax + Math.sin(t * 0.7 + i * 2) * 60;
      const y = groundY - 160 + Math.sin(t * 0.9 + i) * 80 - (i % 3) * 60;
      ctx.fillStyle =
        theme === "cave"
          ? `rgba(200,255,160,${0.4 + 0.4 * Math.sin(t * 3 + i)})`
          : `rgba(255,210,120,${0.4 + 0.4 * Math.sin(t * 3 + i)})`;
      circle(ctx, x, y, 2.5);
    }
    return;
  }
  if (theme === "desert" || theme === "factory" || theme === "castle" || theme === "snow") return;
  const cols = ["#ffd23f", "#ff8fd1", "#7cc8ff", "#ffffff"];
  for (let i = 0; i < 6; i++) {
    const ax = Math.floor(camX / 400) * 400 + i * (W / 5 + 40);
    const x = ax + Math.sin(t * 0.6 + i * 1.7) * 90;
    const y = 640 + Math.sin(t * 1.1 + i * 2.3) * 50 - (i % 3) * 30;
    const flap = Math.abs(Math.sin(t * 12 + i));
    ctx.fillStyle = pk(cols, i);
    ellipse(ctx, x - 4 * flap, y, 5 * flap + 1, 4);
    ellipse(ctx, x + 4 * flap, y, 5 * flap + 1, 4);
    ctx.fillStyle = "#3a2a1a";
    ellipse(ctx, x, y, 1.2, 3.5);
  }
}

export function drawBallPreview(canvas: HTMLCanvasElement, form: Form) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const s = canvas.width / 48;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.clearRect(0, 0, 48, 48);
  drawBall(ctx, 24, form === "balloon" ? 20 : 24, form, 0, 1, 1, 0, false);
}
