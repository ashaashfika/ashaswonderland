export type ItemKind = "normal" | "silver" | "golden" | "poop";

export const POINTS: Record<ItemKind, number> = {
  normal: 5,
  silver: 15,
  golden: 30,
  poop: -10,
};

export const START_LIVES = 3;

/** Apply a catch to the score. Score never drops below zero. */
export function applyCatch(score: number, kind: ItemKind): number {
  return Math.max(0, score + POINTS[kind]);
}

/** Continuous difficulty level from elapsed seconds and score. */
export function difficultyLevel(seconds: number, score: number): number {
  return seconds / 35 + score / 400;
}

export function stageOf(level: number): number {
  return Math.min(10, Math.floor(level) + 1);
}

export function difficultyParams(level: number) {
  return {
    /** average seconds between lays for one hen */
    layInterval: Math.max(2.1, 4.6 / (1 + 0.3 * level)),
    /** gravity multiplier */
    gravity: 1.3 + 0.1 * Math.min(level, 6.5),
    /** max simultaneous falling items */
    maxItems: Math.min(5, 2 + Math.floor(level * 0.75)),
    poopChance: Math.min(0.24, 0.16 + 0.015 * level),
  };
}

/** Pick an item kind from a random number in [0,1). Normal is most common, golden rare. */
export function pickKind(r: number, level: number): ItemKind {
  const { poopChance } = difficultyParams(level);
  if (r < poopChance) return "poop";
  if (r < poopChance + 0.09) return "golden";
  if (r < poopChance + 0.09 + 0.23) return "silver";
  return "normal";
}

/** Swept rim crossing: high-speed items cannot tunnel through the basket. */
export function crossesBasket(previousBottom: number, bottom: number, rim: number, x: number, basketX: number, width: number) {
  return previousBottom <= rim && bottom >= rim && Math.abs(x - basketX) <= width * 0.42;
}
