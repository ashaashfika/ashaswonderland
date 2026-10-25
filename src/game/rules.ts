// Pure game rules, kept separate from rendering so they can be unit tested.

export const STARTING_LIVES = 3;
export const INVULNERABLE_SECONDS = 2;

export interface HitResult {
  applied: boolean;
  lives: number;
  gameOver: boolean;
}

/**
 * Apply a hit to the ball. Hits during invulnerability/respawn are ignored,
 * unless `force` is set (falling out of the world or drowning must always respawn).
 */
export function takeHit(lives: number, invulnerable: boolean, force = false): HitResult {
  if (lives <= 0) return { applied: false, lives: 0, gameOver: true };
  if (invulnerable && !force) return { applied: false, lives, gameOver: false };
  const next = lives - 1;
  return { applied: true, lives: next, gameOver: next <= 0 };
}

export function canFinishLevel(collectedEggs: number, requiredEggs: number): boolean {
  return collectedEggs >= requiredEggs;
}

export function eggsStillNeeded(collectedEggs: number, requiredEggs: number): number {
  return Math.max(0, requiredEggs - collectedEggs);
}

export const SCORE = {
  egg: 100,
  star: 250,
  stomp: 150,
  lifeBonus: 300,
} as const;

export function finalScore(score: number, livesLeft: number): number {
  return score + livesLeft * SCORE.lifeBonus;
}

/** Number of levels unlocked after finishing `levelIndex` (0-based). */
export function unlockAfter(unlocked: number, levelIndex: number, totalLevels: number): number {
  return Math.min(totalLevels, Math.max(unlocked, levelIndex + 2));
}

/** Which form the ball becomes when using a station that offers `stationForm`. */
export function transformAt(
  current: "normal" | "stone" | "balloon",
  stationForm: "normal" | "stone" | "balloon",
) {
  if (stationForm === "normal") return "normal" as const;
  return current === stationForm ? ("normal" as const) : stationForm;
}

export const TRAIL_UNLOCKS = { none: 0, sparkle: 4, rainbow: 9 } as const;
