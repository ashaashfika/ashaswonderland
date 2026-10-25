import type { AudioSettings } from "./audio";
import type { LevelResult, Trail } from "./types";

export interface Progress {
  unlocked: number;
  best: Record<number, { score: number; stars: number; eggs: number }>;
}

export interface Settings extends AudioSettings {
  trail: Trail;
}

const PKEY = "bouncy-ball-progress-v1";
const SKEY = "bouncy-ball-settings-v1";

export const DEFAULT_PROGRESS: Progress = { unlocked: 1, best: {} };
export const DEFAULT_SETTINGS: Settings = { music: 0.5, sfx: 0.8, muted: false, trail: "none" };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode); progress just won't persist.
  }
}

export const loadProgress = () => read(PKEY, DEFAULT_PROGRESS);
export const saveProgress = (p: Progress) => write(PKEY, p);
export const loadSettings = () => read(SKEY, DEFAULT_SETTINGS);
export const saveSettings = (s: Settings) => write(SKEY, s);

export function recordResult(p: Progress, r: LevelResult, unlocked: number): Progress {
  const prev = p.best[r.levelId];
  return {
    unlocked,
    best: {
      ...p.best,
      [r.levelId]: {
        score: Math.max(prev?.score ?? 0, r.score),
        stars: Math.max(prev?.stars ?? 0, r.stars),
        eggs: Math.max(prev?.eggs ?? 0, r.eggs),
      },
    },
  };
}

export function totalStars(p: Progress) {
  return Object.values(p.best).reduce((n, b) => n + b.stars, 0);
}
