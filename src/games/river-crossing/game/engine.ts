export type Side = "L" | "R";
export type Loc = Side | "B";

export type Kind =
  | "farmer" | "fox" | "chicken" | "grain" | "worker" | "rabbit" | "bird"
  | "adult" | "child" | "police" | "thief" | "civilian" | "shepherd" | "wolf"
  | "sheep" | "grass" | "dog" | "cat" | "carrots" | "explorer" | "crate"
  | "traveler" | "wizard" | "fairy" | "dragon" | "unicorn" | "key";

export interface Entity {
  id: string;
  name: string;
  kind: Kind;
  operator?: boolean;
  speed?: number;
  heavy?: boolean;
  tint?: string;
}

/** Violation when a group contains any of `a` AND any of `b` but none of `guards`. */
export interface Conflict {
  a: string[];
  b: string[];
  guards: string[];
  msg: string;
}

export type Theme =
  | "farm" | "forest" | "meadow" | "town" | "hills" | "orchard"
  | "jungle" | "night" | "sunset" | "wonder";

export interface Level {
  id: number;
  title: string;
  tagline: string;
  theme: Theme;
  intro: string;
  rules: string[];
  capacity: number; // total seats including the rower
  entities: Entity[];
  conflicts: Conflict[];
  maxCrossings?: number;
  timeLimit?: number;
  lantern?: boolean;
  tips: string[];
}

export interface GameState {
  pos: Record<string, Loc>;
  boat: Side;
  crossings: number;
  time: number;
}

export const other = (s: Side): Side => (s === "L" ? "R" : "L");

export function initState(level: Level): GameState {
  const pos: Record<string, Loc> = {};
  for (const e of level.entities) pos[e.id] = "L";
  return { pos, boat: "L", crossings: 0, time: 0 };
}

export const passengers = (s: GameState) =>
  Object.keys(s.pos).filter((id) => s.pos[id] === "B");

export function findConflict(level: Level, ids: Iterable<string>): Conflict | null {
  const set = new Set(ids);
  for (const c of level.conflicts) {
    if (c.a.some((x) => set.has(x)) && c.b.some((x) => set.has(x)) && !c.guards.some((x) => set.has(x)))
      return c;
  }
  return null;
}

export type Check = { ok: true } | { ok: false; reason: string };

export function canLoad(level: Level, s: GameState, id: string): Check {
  const loc = s.pos[id];
  const name = level.entities.find((e) => e.id === id)?.name ?? id;
  if (loc === "B") return { ok: false, reason: `${name} is already in the boat.` };
  if (loc !== s.boat) return { ok: false, reason: `The boat is on the other bank. ${name} can't reach it.` };
  if (passengers(s).length >= level.capacity)
    return { ok: false, reason: `The boat only has ${level.capacity} seats. Take someone out first.` };
  return { ok: true };
}

export function crossCost(level: Level, ids: string[]) {
  return Math.max(0, ...ids.map((id) => level.entities.find((e) => e.id === id)?.speed ?? 0));
}

export function canCross(level: Level, s: GameState): Check {
  const p = passengers(s);
  if (p.length === 0) return { ok: false, reason: "The boat is empty. Tap someone who can row first." };
  const ops = level.entities.filter((e) => e.operator);
  if (!p.some((id) => ops.some((o) => o.id === id)))
    return { ok: false, reason: `Nobody here can row! Only ${ops.map((o) => o.name).join(" or ")} can row the boat.` };
  if (level.maxCrossings !== undefined && s.crossings >= level.maxCrossings)
    return { ok: false, reason: `No crossings left (limit ${level.maxCrossings}). Try Undo or Restart.` };
  if (level.timeLimit !== undefined) {
    const cost = crossCost(level, p);
    if (s.time + cost > level.timeLimit)
      return { ok: false, reason: `That trip takes ${cost} min, but only ${level.timeLimit - s.time} min of daylight is left.` };
  }
  const leftBehind = Object.keys(s.pos).filter((id) => s.pos[id] === s.boat);
  const c1 = findConflict(level, leftBehind);
  if (c1) return { ok: false, reason: `Not safe to leave behind: ${c1.msg}` };
  const arrive = Object.keys(s.pos).filter((id) => s.pos[id] === other(s.boat)).concat(p);
  const c2 = findConflict(level, arrive);
  if (c2) return { ok: false, reason: `Not safe on the other bank: ${c2.msg}` };
  return { ok: true };
}

export function applyCross(level: Level, s: GameState): GameState {
  return {
    pos: { ...s.pos },
    boat: other(s.boat),
    crossings: s.crossings + 1,
    time: s.time + crossCost(level, passengers(s)),
  };
}

export const isWon = (s: GameState) =>
  s.boat === "R" && Object.values(s.pos).every((l) => l !== "L");

function combos<T>(arr: T[], max: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, cur: T[]) => {
    if (cur.length) out.push([...cur]);
    if (cur.length === max) return;
    for (let i = start; i < arr.length; i++) rec(i + 1, [...cur, arr[i]!]);
  };
  rec(0, []);
  return out;
}

/** BFS solver. Returns list of trips (who rides) from state s, or null when unsolvable. */
export function solve(level: Level, start: GameState): string[][] | null {
  const norm = (s: GameState): GameState => {
    const pos = { ...s.pos };
    for (const k in pos) if (pos[k] === "B") pos[k] = s.boat;
    return { ...s, pos };
  };
  const key = (s: GameState) =>
    level.entities.map((e) => s.pos[e.id]).join("") + s.boat + s.crossings * (level.maxCrossings ? 1 : 0) + "|" + s.time;
  const s0 = norm(start);
  const queue: { s: GameState; path: string[][] }[] = [{ s: s0, path: [] }];
  const seen = new Set([key(s0)]);
  while (queue.length) {
    const { s, path } = queue.shift()!;
    if (Object.values(s.pos).every((l) => l === "R")) return path;
    const here = level.entities.filter((e) => s.pos[e.id] === s.boat).map((e) => e.id);
    for (const group of combos(here, level.capacity)) {
      const t: GameState = { ...s, pos: { ...s.pos } };
      for (const id of group) t.pos[id] = "B";
      if (!canCross(level, t).ok) continue;
      const n = norm(applyCross(level, t));
      const k = key(n);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ s: n, path: [...path, group] });
    }
  }
  return null;
}
