import { describe, it, expect } from "vitest";
import { LEVELS } from "@/games/river-crossing/game/levels";
import { initState, solve, canCross, canLoad, applyCross, passengers, isWon, type GameState } from "@/games/river-crossing/game/engine";

function play(levelIdx: number, trips: string[][]) {
  const level = LEVELS[levelIdx]!;
  let s: GameState = initState(level);
  for (const trip of trips) {
    for (const id of passengers(s)) s.pos[id] = s.boat;
    for (const id of trip) {
      expect(canLoad(level, s, id).ok).toBe(true);
      s.pos[id] = "B";
    }
    expect(canCross(level, s)).toEqual({ ok: true });
    s = applyCross(level, s);
  }
  return s;
}

describe("levels", () => {
  it("has 10 levels", () => expect(LEVELS).toHaveLength(10));
  for (const [i, level] of LEVELS.entries()) {
    it(`level ${level.id} is solvable and the solution replays to a win`, () => {
      const sol = solve(level, initState(level));
      expect(sol).not.toBeNull();
      console.log(level.id, sol!.length, JSON.stringify(sol));
      expect(isWon(play(i, sol!))).toBe(true);
    });
  }
  it("level 1: leaving fox with chicken is blocked", () => {
    const l = LEVELS[0]!;
    const s = initState(l);
    s.pos['farmer'] = "B"; s.pos['grain'] = "B";
    expect(canCross(l, s).ok).toBe(false);
  });
  it("boat rejects passengers beyond capacity", () => {
    const l = LEVELS[0]!;
    const s = initState(l);
    s.pos['farmer'] = "B"; s.pos['fox'] = "B";
    expect(canLoad(l, s, "chicken").ok).toBe(false);
  });
  for (const side of ["L", "R"] as const) {
    it(`unloaded passengers can board again on the ${side} bank`, () => {
      const level = LEVELS[0];
      if (!level) throw new Error("Level 1 must exist");
      let state = initState(level);
      state.pos['farmer'] = "B";
      state.pos['chicken'] = "B";
      expect(canCross(level, state)).toEqual({ ok: true });
      state = applyCross(level, state);
      if (side === "L") {
        expect(canCross(level, state)).toEqual({ ok: true });
        state = applyCross(level, state);
      }
      expect(state.boat).toBe(side);
      for (const id of ["farmer", "chicken"]) {
        state.pos[id] = state.boat;
        expect(state.pos[id]).toBe(side);
        expect(canLoad(level, state, id)).toEqual({ ok: true });
        state.pos[id] = "B";
      }
      expect(passengers(state).sort()).toEqual(["chicken", "farmer"]);
    });
  }
  it("level 9: 17-minute limit is enforced", () => {
    const l = LEVELS[8]!;
    const s = initState(l);
    s.time = 10; s.pos['tug'] = "B"; s.pos['pip'] = "B";
    expect(canCross(l, s).ok).toBe(false);
  });
  it("level 8: only 3 lantern crossings", () => {
    const l = LEVELS[7]!;
    const s = initState(l);
    s.crossings = 3; s.pos['t1'] = "B";
    expect(canCross(l, s).ok).toBe(false);
  });
});
