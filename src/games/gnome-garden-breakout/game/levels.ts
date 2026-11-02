// Pure level data + generation. No DOM / React imports.
export type BrickType =
  | "std" | "tough" | "explosive" | "rainbow" | "mystery" | "metal" | "glass"
  | "ice" | "fire" | "crystal" | "hidden" | "regen" | "bonus" | "stone";
export type Shape = "rect" | "hex" | "diamond" | "round" | "star" | "gem";
export type BossKind = "gnome" | "santa" | "robot" | "crystal";
export type Fx = "leaf" | "firefly" | "sparkle" | "star" | "ember" | "snow" | "bubble" | "ghost";

export interface BrickSpec {
  col: number; row: number; type: BrickType; hp: number; color: string; shape: Shape; moving?: boolean;
}
export interface World {
  name: string; sky: [string, string, string]; hills: [string, string]; palette: string[];
  fx: Fx; boss: BossKind; special: BrickType[]; decor: string[]; santa?: boolean; notes: number[];
}

export const LEVELS_PER_WORLD = 4;
export const COLS = 9;
export const BRICK_W = 36;
export const BRICK_H = 17;
export const GAP = 2;
export const TOP = 78;
export const LEFT = (360 - COLS * (BRICK_W + GAP)) / 2 + 1;

export const WORLDS: World[] = [
  { name: "Sunny Garden", sky: ["#3fb6ff", "#8fe3ff", "#d8ffb0"], hills: ["#46c75a", "#2f9a47"], palette: ["#ff4f9a", "#ffd23f", "#3ee07a", "#43c6ff", "#ff8a3d"], fx: "leaf", boss: "gnome", special: ["glass"], decor: ["🌻", "🌷", "🍄", "🌼"], notes: [60, 64, 67, 72, 67, 64] },
  { name: "Enchanted Forest", sky: ["#0b2a3a", "#145a52", "#3b8a4a"], hills: ["#1d5a3a", "#0f3b28"], palette: ["#7cff6b", "#36f2c4", "#ffe066", "#ff7ad9", "#a0ff3d"], fx: "firefly", boss: "gnome", special: ["glass", "crystal"], decor: ["🍄", "🌲", "🌿", "🍄"], notes: [57, 60, 64, 69, 64, 60] },
  { name: "Candy Kingdom", sky: ["#ff9ad5", "#ffc7e8", "#fff0c2"], hills: ["#ff6fb5", "#e64598"], palette: ["#ff3d8b", "#7af0ff", "#fff36b", "#b4ff5c", "#ff9a3d"], fx: "sparkle", boss: "gnome", special: ["rainbow", "bonus"], decor: ["🍭", "🍬", "🧁", "🍩"], notes: [62, 66, 69, 74, 69, 66] },
  { name: "Rainbow Castle", sky: ["#2c3cff", "#7a5cff", "#ff8ad8"], hills: ["#5940d8", "#3a28a8"], palette: ["#ff3b3b", "#ffa53b", "#ffe93b", "#3bff7a", "#3bc8ff", "#c33bff"], fx: "sparkle", boss: "crystal", special: ["rainbow"], decor: ["🏰", "🌈", "✨", "🏰"], notes: [64, 67, 71, 76, 71, 67] },
  { name: "Crystal Caverns", sky: ["#08142e", "#163a6b", "#2a7bb0"], hills: ["#1a2f5a", "#0e1c3d"], palette: ["#5ef0ff", "#b98bff", "#ff6be6", "#6bffb8", "#ffffff"], fx: "sparkle", boss: "crystal", special: ["crystal", "glass", "metal"], decor: ["💎", "🔮", "💠", "💎"], notes: [59, 62, 66, 71, 66, 62] },
  { name: "Lava Workshop", sky: ["#1a0505", "#5a1208", "#c2410c"], hills: ["#3a0d06", "#200502"], palette: ["#ff5a1f", "#ffb01f", "#ff2e4d", "#ffe45c", "#c9c9c9"], fx: "ember", boss: "robot", special: ["fire", "metal", "explosive"], decor: ["🌋", "🔥", "⚙️", "🔥"], notes: [55, 58, 62, 67, 62, 58] },
  { name: "Frozen Wonderland", sky: ["#0a2a55", "#3a7fd0", "#c9eeff"], hills: ["#e8f6ff", "#b9dcf5"], palette: ["#7fe3ff", "#ffffff", "#5aa8ff", "#c6b5ff", "#9effef"], fx: "snow", boss: "santa", special: ["ice", "glass"], decor: ["⛄", "❄️", "🌲", "⛄"], santa: true, notes: [67, 71, 74, 79, 74, 71] },
  { name: "Christmas Village", sky: ["#0b1640", "#1f3a8a", "#6b8de0"], hills: ["#f2f8ff", "#cfe2f7"], palette: ["#ff2e3d", "#2ecc5a", "#ffd43b", "#ffffff", "#ff7ab8"], fx: "snow", boss: "santa", special: ["bonus", "ice", "mystery"], decor: ["🎄", "🎁", "🏠", "🎄"], santa: true, notes: [67, 67, 67, 71, 74, 72] },
  { name: "Toy Factory", sky: ["#ffb347", "#ff6f61", "#7b4fd6"], hills: ["#5a3fa8", "#3c2880"], palette: ["#ff4f4f", "#4fb0ff", "#ffe14f", "#4fff9c", "#ff8af0"], fx: "sparkle", boss: "robot", special: ["metal", "mystery"], decor: ["🧸", "🚂", "🪀", "🎲"], notes: [60, 65, 69, 72, 69, 65] },
  { name: "Space Station", sky: ["#02010a", "#0d0b2e", "#2a1a6b"], hills: ["#3a3f5c", "#24283d"], palette: ["#4dfcff", "#ff4dd2", "#c8ff4d", "#ffa14d", "#9a9aff"], fx: "star", boss: "robot", special: ["metal", "hidden"], decor: ["🪐", "🛰️", "🚀", "🌕"], notes: [57, 62, 64, 69, 64, 62] },
  { name: "Underwater Palace", sky: ["#012a4a", "#01497c", "#2a9fd6"], hills: ["#e0b26a", "#b8893d"], palette: ["#3dffd0", "#ff7a9c", "#ffd23d", "#5ab8ff", "#c58bff"], fx: "bubble", boss: "crystal", special: ["glass", "crystal", "regen"], decor: ["🐚", "🐠", "🪸", "🐙"], notes: [62, 65, 69, 72, 69, 65] },
  { name: "Haunted Garden", sky: ["#0a0614", "#241238", "#4a2a5a"], hills: ["#1c1226", "#100a18"], palette: ["#9dff5c", "#ff8c3d", "#b98bff", "#5cffd6", "#e0e0e0"], fx: "ghost", boss: "gnome", special: ["hidden", "regen"], decor: ["🎃", "🕸️", "🪦", "🎃"], notes: [57, 60, 63, 68, 63, 60] },
  { name: "Golden Treasure Temple", sky: ["#3a2205", "#8a5a12", "#e8b54a"], hills: ["#6b4410", "#4a2e08"], palette: ["#ffd23f", "#ffb01f", "#3ee0b0", "#ff5a7a", "#fff2b0"], fx: "sparkle", boss: "crystal", special: ["bonus", "crystal", "stone"], decor: ["🏺", "👑", "💰", "🏺"], notes: [62, 66, 69, 73, 69, 66] },
  { name: "Robot City", sky: ["#061a1a", "#0d3a3a", "#1f7a6b"], hills: ["#1c2a33", "#0f1820"], palette: ["#3dffb0", "#ff3d6e", "#3dc5ff", "#ffe53d", "#c0c8d0"], fx: "star", boss: "robot", special: ["metal", "explosive", "regen"], decor: ["🤖", "🏙️", "🔋", "📡"], notes: [55, 60, 62, 67, 62, 60] },
  { name: "Final Gnome Kingdom", sky: ["#14002a", "#4a0a5a", "#ff5a7a"], hills: ["#2a0a3a", "#160520"], palette: ["#ff3dd0", "#3dfcff", "#ffd23f", "#7aff3d", "#ff6a3d"], fx: "sparkle", boss: "gnome", special: ["metal", "explosive", "hidden", "regen", "rainbow"], decor: ["👑", "🏰", "🍄", "👑"], notes: [64, 68, 71, 76, 71, 68] },
];

export const TOTAL_LEVELS = WORLDS.length * LEVELS_PER_WORLD;

type Pat = (r: number, c: number, R: number) => boolean; // c is mirrored (0..4)
const PATTERNS: Pat[] = [
  () => true,
  (r, c) => (r + c) % 2 === 0,
  (r, c) => c >= r % 5 || r < 2,
  (r, c, R) => Math.abs(c - 2) + Math.abs(r - R / 2) < 4,
  (r, c) => r % 2 === 0 || c === 0 || c === 4,
  (r, c) => c !== 2 || r % 3 === 0,
  (r, c, R) => r < 2 || r === R - 1 || c === 0 || (c === 3 && r > 2),
  (r, c) => (r % 3) !== 1 || c % 2 === 0,
  (r, c, R) => c <= R - r || r < 3,
  (r, c) => !(r % 4 === 2 && c > 0),
];
const SHAPESETS: Shape[][] = [
  ["rect", "round"], ["hex", "rect"], ["diamond", "round"], ["gem", "hex"], ["star", "rect"], ["round", "gem"],
];

function prand(seed: number, a: number, b: number) {
  let h = (seed * 374761393 + a * 668265263 + b * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function isBossLevel(levelIndex: number) {
  return levelIndex % LEVELS_PER_WORLD === LEVELS_PER_WORLD - 1;
}

export function buildLevel(levelIndex: number, seed = levelIndex * 131 + 7): BrickSpec[] {
  const w = Math.floor(levelIndex / LEVELS_PER_WORLD) % WORLDS.length;
  const l = levelIndex % LEVELS_PER_WORLD;
  const world = WORLDS[w]!;
  const d = Math.min(1, levelIndex / 55);
  const out: BrickSpec[] = [];
  const shapes = SHAPESETS[(w + l) % SHAPESETS.length]!;

  if (isBossLevel(levelIndex)) {
    for (let r = 5; r < 7; r++)
      for (let c = 0; c < COLS; c++) {
        if ((c + r) % 3 === 0) continue;
        const tough = prand(seed, r, c) < 0.4 + d * 0.3;
        out.push({ col: c, row: r, type: tough ? "tough" : "std", hp: tough ? 2 : 1, color: world.palette[(c + r) % world.palette.length]!, shape: shapes[r % 2]! });
      }
    return out;
  }

  const R = Math.min(5 + Math.floor(w / 3) + l, 10);
  const pat = PATTERNS[(w * 3 + l + (seed % 5)) % PATTERNS.length]!;
  const movingRow = l >= 1 && prand(seed, 99, 1) < 0.5 + d * 0.3 ? 1 + Math.floor(prand(seed, 98, 2) * (R - 1)) : -1;

  for (let r = 0; r < R; r++) {
    for (let c = 0; c < COLS; c++) {
      const mc = Math.min(c, COLS - 1 - c);
      if (!pat(r, mc, R)) continue;
      const p = prand(seed, r, mc);
      let type: BrickType = "std";
      let acc = 0;
      const pick = (chance: number) => { acc += chance; return p < acc; };
      if (pick(0.05 + d * 0.04)) type = "explosive";
      else if (pick(0.035)) type = "mystery";
      else if (pick(0.025)) type = "rainbow";
      else if (pick(0.1)) type = world.special[Math.floor(prand(seed, mc, r) * world.special.length)] ?? "std";
      else if (d > 0.25 && pick(0.05)) type = "metal";
      else if (d > 0.35 && r > 1 && pick(0.03)) type = "stone";
      else if (d > 0.2 && pick(0.03)) type = "hidden";
      else if (d > 0.3 && pick(0.03)) type = "regen";
      else if (pick(0.03)) type = "bonus";
      else if (pick(0.12 + d * 0.3)) type = "tough";
      const hp = type === "tough" ? (p < 0.6 ? 2 : 3) : type === "metal" ? 4 : type === "crystal" ? 2 : 1;
      out.push({
        col: c, row: r, type, hp,
        color: world.palette[(r + (mc % 2)) % world.palette.length]!,
        shape: shapes[r % shapes.length]!,
        moving: r === movingRow && type !== "stone",
      });
    }
  }
  return out;
}
