import type { Mode } from "./sim";

// All characters are faceless by rule: no eyes, nose, mouth or facial details ever.
export type Headwear = "cap" | "beanie" | "helmet" | "hood" | "crown" | "wizard" | "ninja";
export interface CharDef {
  id: string; name: string; price: number; head: Headwear; extra: "scarf" | "cape" | "backpack" | null;
  skin: string; hat: string; brim: string; shirt: string; pants: string; shoes: string; accent: string;
}
export const CHARACTERS: CharDef[] = [
  { id: "hopper", name: "Hopper", price: 0, head: "cap", extra: null, skin: "#e8b98f", hat: "#d62828", brim: "#9d0208", shirt: "#1d4ed8", pants: "#3f3f46", shoes: "#f5f5f4", accent: "#fbbf24" },
  { id: "winter", name: "Winter Explorer", price: 60, head: "beanie", extra: "scarf", skin: "#f1c9a5", hat: "#0ea5e9", brim: "#f8fafc", shirt: "#f8fafc", pants: "#1e3a8a", shoes: "#78350f", accent: "#ef4444" },
  { id: "adventurer", name: "Adventurer", price: 120, head: "cap", extra: "backpack", skin: "#c68b59", hat: "#65a30d", brim: "#3f6212", shirt: "#a16207", pants: "#57534e", shoes: "#44403c", accent: "#facc15" },
  { id: "climber", name: "Mountain Climber", price: 180, head: "helmet", extra: "backpack", skin: "#e0ac69", hat: "#f97316", brim: "#c2410c", shirt: "#dc2626", pants: "#27272a", shoes: "#1c1917", accent: "#fde047" },
  { id: "knight", name: "Knight", price: 260, head: "helmet", extra: "cape", skin: "#d4d4d8", hat: "#a1a1aa", brim: "#71717a", shirt: "#9ca3af", pants: "#52525b", shoes: "#3f3f46", accent: "#b91c1c" },
  { id: "ninja", name: "Shadow Runner", price: 340, head: "ninja", extra: "scarf", skin: "#1f2937", hat: "#111827", brim: "#111827", shirt: "#1f2937", pants: "#111827", shoes: "#0f172a", accent: "#dc2626" },
  { id: "royal", name: "Royal Explorer", price: 450, head: "crown", extra: "cape", skin: "#f3d2b3", hat: "#7c2d12", brim: "#eab308", shirt: "#7e22ce", pants: "#f5f5f4", shoes: "#713f12", accent: "#facc15" },
  { id: "space", name: "Space Explorer", price: 600, head: "helmet", extra: "backpack", skin: "#e5e7eb", hat: "#f8fafc", brim: "#cbd5e1", shirt: "#f1f5f9", pants: "#cbd5e1", shoes: "#64748b", accent: "#38bdf8" },
  { id: "mage", name: "Magical Adventurer", price: 750, head: "wizard", extra: "cape", skin: "#e8b98f", hat: "#4338ca", brim: "#312e81", shirt: "#3730a3", pants: "#1e1b4b", shoes: "#78350f", accent: "#22d3ee" },
];

export type SceneryKind = "ice" | "trees" | "dunes" | "crystals" | "clouds" | "volcano" | "planets";
export type Weather = "snow" | "leaves" | "sand" | "sparkle" | "cloud" | "ember" | "star";
export interface ThemeDef {
  id: string; name: string; price: number; desc: string;
  skyTop: string; skyBottom: string; fog: string; wall: string; mortar: string; back: string;
  platTop: string; platSide: string; sun: string; ambient: string; accent: string;
  weather: Weather; weatherColor: string; scenery: SceneryKind; sceneryColor: string; emissiveDecor: boolean;
  music: { scale: number[]; base: number; bpm: number; wave: OscillatorType };
}
export const THEMES: ThemeDef[] = [
  { id: "frozen", name: "Frozen Tower", price: 0, desc: "Ice walls, icicles and endless snowfall.", skyTop: "#9cc9ef", skyBottom: "#e8f4ff", fog: "#cfe6fb", wall: "#a9cfe8", mortar: "#e9f6ff", back: "#7fb2d8", platTop: "#ffffff", platSide: "#5b8db8", sun: "#ffffff", ambient: "#bfdcff", accent: "#7dd3fc", weather: "snow", weatherColor: "#ffffff", scenery: "ice", sceneryColor: "#dbeafe", emissiveDecor: false, music: { scale: [0, 2, 4, 7, 9], base: 330, bpm: 128, wave: "triangle" } },
  { id: "nature", name: "Green Nature Tower", price: 150, desc: "Wooden ledges wrapped in vines and flowers.", skyTop: "#7cc6ff", skyBottom: "#fff6d6", fog: "#d9f2c9", wall: "#7a5a3a", mortar: "#4b3621", back: "#5d7f3e", platTop: "#6abf3f", platSide: "#8b5a2b", sun: "#fff3c4", ambient: "#d5f5c0", accent: "#4ade80", weather: "leaves", weatherColor: "#86efac", scenery: "trees", sceneryColor: "#2f6b2f", emissiveDecor: false, music: { scale: [0, 2, 4, 5, 7, 9], base: 294, bpm: 118, wave: "sine" } },
  { id: "desert", name: "Desert Tower", price: 300, desc: "Sandstone steps under a blazing sun.", skyTop: "#f6a54c", skyBottom: "#ffe3a3", fog: "#f7d39a", wall: "#d9a066", mortar: "#a86f3c", back: "#c48a52", platTop: "#f2c478", platSide: "#b77a3f", sun: "#ffd28a", ambient: "#ffd9a8", accent: "#fbbf24", weather: "sand", weatherColor: "#fcd34d", scenery: "dunes", sceneryColor: "#e0a560", emissiveDecor: false, music: { scale: [0, 1, 4, 5, 7, 8], base: 277, bpm: 110, wave: "sawtooth" } },
  { id: "magic", name: "Magical Tower", price: 500, desc: "Glowing ledges and floating crystals.", skyTop: "#1e1b4b", skyBottom: "#4c1d95", fog: "#3b2a7a", wall: "#3b2f7a", mortar: "#22184f", back: "#2a2163", platTop: "#a78bfa", platSide: "#4c3a9e", sun: "#c4b5fd", ambient: "#7c6fd8", accent: "#22d3ee", weather: "sparkle", weatherColor: "#a5f3fc", scenery: "crystals", sceneryColor: "#818cf8", emissiveDecor: true, music: { scale: [0, 3, 5, 7, 10], base: 262, bpm: 100, wave: "triangle" } },
  { id: "sky", name: "Sky Tower", price: 700, desc: "Floating ledges high above the mountains.", skyTop: "#3b8fe0", skyBottom: "#cfeaff", fog: "#e4f2ff", wall: "#e8e2d4", mortar: "#bfb6a1", back: "#cfd8e6", platTop: "#f8fafc", platSide: "#94a3b8", sun: "#fff7d6", ambient: "#dbeafe", accent: "#fde68a", weather: "cloud", weatherColor: "#ffffff", scenery: "clouds", sceneryColor: "#ffffff", emissiveDecor: false, music: { scale: [0, 2, 4, 7, 9, 11], base: 349, bpm: 124, wave: "sine" } },
  { id: "lava", name: "Lava Tower", price: 900, desc: "Dark stone, glowing cracks and falling fire.", skyTop: "#1a0b07", skyBottom: "#5c1a0b", fog: "#3a120a", wall: "#2b211e", mortar: "#ff5a1f", back: "#1f1714", platTop: "#4a3a33", platSide: "#2a201c", sun: "#ff9a5a", ambient: "#7a2e1a", accent: "#f97316", weather: "ember", weatherColor: "#fb923c", scenery: "volcano", sceneryColor: "#3b1d14", emissiveDecor: true, music: { scale: [0, 1, 3, 6, 7, 10], base: 220, bpm: 140, wave: "sawtooth" } },
  { id: "space", name: "Space Tower", price: 1200, desc: "Neon platforms among planets and stars.", skyTop: "#020617", skyBottom: "#0f172a", fog: "#0b1226", wall: "#1e293b", mortar: "#38bdf8", back: "#0f172a", platTop: "#38bdf8", platSide: "#334155", sun: "#e0f2fe", ambient: "#475569", accent: "#f472b6", weather: "star", weatherColor: "#e0f2fe", scenery: "planets", sceneryColor: "#f472b6", emissiveDecor: true, music: { scale: [0, 2, 3, 7, 8], base: 247, bpm: 132, wave: "square" } },
];

export interface TrailDef { id: string; name: string; price: number; color: string | null }
export const TRAILS: TrailDef[] = [
  { id: "none", name: "No Trail", price: 0, color: null },
  { id: "spark", name: "Golden Sparks", price: 80, color: "#facc15" },
  { id: "frost", name: "Frost Trail", price: 150, color: "#7dd3fc" },
  { id: "flame", name: "Flame Trail", price: 250, color: "#f97316" },
  { id: "rainbow", name: "Rainbow Trail", price: 400, color: "rainbow" },
];

export const MODES: { id: Mode; name: string; desc: string }[] = [
  { id: "classic", name: "Classic", desc: "Climb as high as you can and beat your best." },
  { id: "time", name: "Time Challenge", desc: "90 seconds. How high can you go?" },
  { id: "endless", name: "Endless", desc: "Slower ramp, endless tower, no limits." },
  { id: "challenge", name: "Daily Challenge", desc: "Today's objective rotates every day." },
  { id: "survival", name: "Survival", desc: "Hazards and traps from the very start." },
];
