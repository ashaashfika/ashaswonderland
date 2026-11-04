// Pure leaderboard rules shared by the browser and the server.
import { LEVELS } from "./levels";
import { SCORE } from "./rules";

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 16;
export const LEADERBOARD_SIZE = 20;

/** Trim and validate a nickname. Returns null when it isn't allowed. */
export function cleanNickname(raw: string): string | null {
  const name = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (name.length < NICKNAME_MIN || name.length > NICKNAME_MAX) return null;
  if (!/^[\p{L}\p{N} _.-]+$/u.test(name)) return null;
  return name;
}

/** Highest score a level can possibly give (every egg, star, stomp and all lives kept). */
export function maxLevelScore(levelId: number): number {
  const l = LEVELS.find((x) => x.id === levelId);
  if (!l) return 0;
  return (
    l.eggs.length * SCORE.egg +
    l.stars.length * SCORE.star +
    l.enemies.length * SCORE.stomp +
    3 * SCORE.lifeBonus
  );
}

export interface ScoreSubmission {
  levelId: number;
  score: number;
  eggs: number;
  stars: number;
}

/** Reject results that can't come from really finishing the level. */
export function isPlausibleResult(r: ScoreSubmission): boolean {
  const l = LEVELS.find((x) => x.id === r.levelId);
  if (!l) return false;
  const ints = [r.score, r.eggs, r.stars].every((n) => Number.isInteger(n) && n >= 0);
  if (!ints) return false;
  if (r.eggs < l.requiredEggs || r.eggs > l.eggs.length) return false;
  if (r.stars > l.stars.length) return false;
  // Finishing gives at least the required eggs plus one life bonus.
  const min = l.requiredEggs * SCORE.egg + SCORE.lifeBonus;
  return r.score >= min && r.score <= maxLevelScore(r.levelId);
}

/** Nicknames are unique per player, ignoring upper/lower case and extra spaces. */
export function sameNickname(a: string, b: string): boolean {
  const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
  return norm(a) === norm(b);
}
