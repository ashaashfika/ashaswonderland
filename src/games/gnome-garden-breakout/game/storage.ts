import type { GameSettings } from "./engine";

export interface Save { unlocked: number; best: number; stars: Record<number, number>; settings: GameSettings }
const KEY = "gnome-smash-save-v1";
export const DEFAULT_SETTINGS: GameSettings = { sfx: 0.7, music: 0.4, shake: true, reduced: false, difficulty: 1, sensitivity: 1 };
export const DEFAULT_SAVE: Save = { unlocked: 0, best: 0, stars: {}, settings: DEFAULT_SETTINGS };

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SAVE;
    const s = JSON.parse(raw);
    return { ...DEFAULT_SAVE, ...s, settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) } };
  } catch { return DEFAULT_SAVE; }
}
export function writeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export function resetSave() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
