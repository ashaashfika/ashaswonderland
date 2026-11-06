import type { Mode, Game } from "./sim";

export interface Save {
  coins: number; chars: string[]; char: string; towers: string[]; tower: string; trails: string[]; trail: string;
  best: Record<Mode, number>;
  stats: { maxFloor: number; bestCombo: number; jumps: number; coins: number; survival: number; games: number };
  ach: string[];
  settings: { music: number; sfx: number; shadows: boolean };
  board: { score: number; floor: number; mode: Mode; date: string }[];
  lastMode: Mode;
}
const KEY = "skybound-save-v1";
export const defaultSave = (): Save => ({
  coins: 0, chars: ["hopper"], char: "hopper", towers: ["frozen"], tower: "frozen", trails: ["none"], trail: "none",
  best: { classic: 0, time: 0, endless: 0, challenge: 0, survival: 0 },
  stats: { maxFloor: 0, bestCombo: 0, jumps: 0, coins: 0, survival: 0, games: 0 },
  ach: [], settings: { music: 0.5, sfx: 0.8, shadows: true }, board: [], lastMode: "classic",
});
export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const d = defaultSave(); const v = JSON.parse(raw);
    return { ...d, ...v, best: { ...d.best, ...v.best }, stats: { ...d.stats, ...v.stats }, settings: { ...d.settings, ...v.settings } };
  } catch { return defaultSave(); }
}
export function writeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

export const ACHIEVEMENTS: { id: string; name: string; desc: string; test: (s: Save, g: Game) => boolean }[] = [
  { id: "first", name: "First Steps", desc: "Finish your first climb", test: () => true },
  { id: "f50", name: "Getting High", desc: "Reach floor 50", test: (_, g) => g.maxFloor >= 50 },
  { id: "f100", name: "Sky Scraper", desc: "Reach floor 100", test: (_, g) => g.maxFloor >= 100 },
  { id: "f250", name: "Cloud Walker", desc: "Reach floor 250", test: (_, g) => g.maxFloor >= 250 },
  { id: "c10", name: "Combo Starter", desc: "Land a 10-floor combo", test: (_, g) => g.bestCombo >= 10 },
  { id: "c30", name: "Combo Master", desc: "Land a 30-floor combo", test: (_, g) => g.bestCombo >= 30 },
  { id: "coins50", name: "Treasure Hunter", desc: "Collect 50 coins in one run", test: (_, g) => g.coinsGot >= 50 },
  { id: "key", name: "Key Keeper", desc: "Find a special key", test: (_, g) => g.keys > 0 },
  { id: "rich", name: "Collector", desc: "Hold 500 coins", test: (s) => s.coins >= 500 },
  { id: "survivor", name: "Survivor", desc: "Survive 120s in Survival", test: (_, g) => g.mode === "survival" && g.time >= 120 },
  { id: "daily", name: "Daily Champion", desc: "Complete a daily challenge", test: (_, g) => g.mode === "challenge" && g.won },
];

/** Applies a finished run to the save. Returns newly unlocked achievement names and whether it's a new best. */
export function applyRun(save: Save, g: Game) {
  const s: Save = structuredClone(save);
  const newBest = g.score > s.best[g.mode];
  s.best[g.mode] = Math.max(s.best[g.mode], g.score);
  s.coins += g.coinValue;
  s.stats.maxFloor = Math.max(s.stats.maxFloor, g.maxFloor);
  s.stats.bestCombo = Math.max(s.stats.bestCombo, g.bestCombo);
  s.stats.jumps += g.jumps; s.stats.coins += g.coinsGot; s.stats.games++;
  s.stats.survival = Math.max(s.stats.survival, Math.round(g.time));
  s.board = [...s.board, { score: g.score, floor: g.maxFloor, mode: g.mode, date: new Date().toISOString().slice(0, 10) }]
    .sort((a, b) => b.score - a.score).slice(0, 10);
  const unlocked: string[] = [];
  for (const a of ACHIEVEMENTS) if (!s.ach.includes(a.id) && a.test(s, g)) { s.ach.push(a.id); unlocked.push(a.name); }
  return { save: s, unlocked, newBest };
}
