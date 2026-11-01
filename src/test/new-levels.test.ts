import { describe, expect, it } from "vitest";
import { Engine, R } from "@/game/engine";
import { LEVELS } from "@/game/levels";
import { SMASH, canSmash, rockHurts, unlockAfter } from "@/game/rules";
import type { LevelDef, PointDef } from "@/game/types";

const ORIGINAL_NAMES = ["Sunny Meadow", "Thorny Trail", "Spring Hills", "Riverbend Falls", "Crystal Caverns"];
const NEW_LEVELS = LEVELS.slice(5);

function makeEngine(level: LevelDef) {
  const canvas = { getContext: () => ({}), width: 0, height: 0 } as unknown as HTMLCanvasElement;
  const events: string[] = [];
  const e = new Engine(canvas, level, {
    onHud: () => {},
    onEvent: (ev) => events.push(ev.type),
    trail: "none",
  });
  // Drive the private simulation step directly (no canvas drawing in tests).
  const step = (seconds: number) => {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) (e as unknown as { update: (dt: number) => void }).update(1 / 60);
  };
  return { e, step, events };
}

function place(e: Engine, x: number, surfaceY: number) {
  e.player.x = x;
  e.player.y = surfaceY - R - 1;
  e.player.vx = 0;
  e.player.vy = 0;
}

/** Is there something to stand on exactly at (x, y)? */
function supported(l: LevelDef, p: PointDef) {
  const tops = [...l.solids, ...l.breakables];
  return tops.some((s) => Math.abs(s.y - p.y) < 1 && p.x >= s.x - 2 && p.x <= s.x + s.w + 2);
}

describe("level list", () => {
  it("has the original 5 levels plus exactly 15 new ones", () => {
    expect(LEVELS).toHaveLength(20);
    expect(LEVELS.map((l) => l.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it("keeps the first five levels in place", () => {
    expect(LEVELS.slice(0, 5).map((l) => l.name)).toEqual(ORIGINAL_NAMES);
  });

  it("only level 20 is the grand finale", () => {
    expect(LEVELS.filter((l) => l.final).map((l) => l.id)).toEqual([20]);
  });

  it("finishing level 5 unlocks level 6, and level 19 unlocks 20", () => {
    expect(unlockAfter(5, 4, LEVELS.length)).toBe(6);
    expect(unlockAfter(19, 18, LEVELS.length)).toBe(20);
    expect(unlockAfter(20, 19, LEVELS.length)).toBe(20);
  });

  it("every new level has a unique name and new world themes", () => {
    const names = new Set(LEVELS.map((l) => l.name));
    expect(names.size).toBe(20);
    const themes = new Set(NEW_LEVELS.map((l) => l.theme));
    for (const t of ["desert", "ruins", "castle", "mountain", "snow", "factory", "temple"]) {
      expect(themes.has(t as LevelDef["theme"])).toBe(true);
    }
  });

  it("every new level uses the new tricks somewhere", () => {
    const total = (k: "breakables" | "secrets" | "gates" | "rockfalls") =>
      NEW_LEVELS.reduce((n, l) => n + l[k].length, 0);
    expect(total("breakables")).toBeGreaterThan(15);
    expect(total("secrets")).toBeGreaterThan(8);
    expect(total("gates")).toBeGreaterThan(6);
    expect(total("rockfalls")).toBeGreaterThan(15);
    // Eggs hidden inside cracked blocks.
    const sealed = NEW_LEVELS.flatMap((l) =>
      l.eggs.filter((g) =>
        l.breakables.some((b) => g.x > b.x && g.x < b.x + b.w && g.y > b.y && g.y < b.y + b.h),
      ),
    );
    expect(sealed.length).toBeGreaterThanOrEqual(10);
  });
});

describe.each(NEW_LEVELS.map((l) => [l.id, l] as const))("level %i layout", (_id, l) => {
  it("start, checkpoints, flag, springs, stations and buttons stand on solid ground", () => {
    const points = [l.start, l.flag, ...l.checkpoints, ...l.springs, ...l.stations, ...l.buttons];
    for (const p of points) expect(supported(l, p), `${l.name} at ${p.x},${p.y}`).toBe(true);
  });

  it("no egg or star is buried inside a solid block (cracked blocks excepted)", () => {
    for (const item of [...l.eggs, ...l.stars]) {
      const buried = l.solids.some(
        (s) =>
          !s.oneWay &&
          item.x > s.x + 4 &&
          item.x < s.x + s.w - 4 &&
          item.y > s.y + 4 &&
          item.y < s.y + s.h - 4,
      );
      expect(buried, `${l.name} item at ${item.x},${item.y}`).toBe(false);
    }
  });

  it("needs at least 8 eggs and every button opens a real gate", () => {
    expect(l.requiredEggs).toBeGreaterThanOrEqual(8);
    for (const b of l.buttons) expect(l.gates[b.gate]).toBeDefined();
    for (let g = 0; g < l.gates.length; g++) expect(l.buttons.some((b) => b.gate === g)).toBe(true);
  });

  it("the ball can be dropped at every checkpoint without falling or getting hurt", () => {
    for (const c of [l.start, ...l.checkpoints]) {
      const { e, step } = makeEngine(l);
      place(e, c.x, c.y);
      step(1.2);
      expect(e.player.dead, `${l.name} checkpoint ${c.x}`).toBeLessThanOrEqual(0);
      expect(e.lives).toBe(3);
      expect(Math.abs(e.player.y + R - c.y)).toBeLessThan(2);
    }
  });
});

describe("smashing cracked blocks", () => {
  it("the red ball smashes by rolling fast, slamming down or bumping from below", () => {
    expect(canSmash("normal", false, "side", SMASH.ram)).toBe(true);
    expect(canSmash("normal", false, "side", SMASH.ram - 1)).toBe(false);
    expect(canSmash("normal", false, "top", 700)).toBe(true);
    expect(canSmash("normal", false, "top", 100)).toBe(false);
    expect(canSmash("normal", false, "bottom", 400)).toBe(true);
  });

  it("iron-cornered blocks only break for the Stone Ball", () => {
    expect(canSmash("normal", true, "side", 300)).toBe(false);
    expect(canSmash("stone", true, "side", 60)).toBe(true);
    expect(canSmash("stone", true, "top", 0)).toBe(true);
  });

  it("the balloon never breaks anything", () => {
    expect(canSmash("balloon", false, "side", 999)).toBe(false);
  });

  it("falling rocks hurt every form except the Stone Ball", () => {
    expect(rockHurts("normal")).toBe(true);
    expect(rockHurts("balloon")).toBe(true);
    expect(rockHurts("stone")).toBe(false);
  });
});

describe("new obstacles in the running game", () => {
  const L = (id: number) => LEVELS[id - 1]!;

  it("level 6: rolling right smashes the first cracked wall and grabs the egg inside", () => {
    const { e, step } = makeEngine(L(6));
    e.input.right = true;
    step(2.5);
    expect(e.breakables[0]!.broken).toBe(true);
    expect(e.eggsTaken[1]).toBe(true);
    expect(e.lives).toBe(3);
  });

  it("level 6: a slow roll just bumps the cracked wall", () => {
    const { e, step } = makeEngine(L(6));
    place(e, 590, 760);
    e.player.vx = 120;
    step(0.3);
    expect(e.breakables[0]!.broken).toBe(false);
  });

  it("level 7: rolling onto the ledge button opens the first gate", () => {
    const { e, step } = makeEngine(L(7));
    place(e, 520, 640);
    e.input.right = true;
    step(0.25);
    e.input.right = false;
    step(1.5);
    expect(e.buttonsOn[0]).toBe(true);
    expect(e.gates[0]!.open).toBe(1);
  });

  it("level 7: the red ball can't break the iron wall, the Stone Ball can", () => {
    const red = makeEngine(L(7));
    place(red.e, 1800, 760);
    red.e.player.vx = 300;
    red.e.input.right = true;
    red.step(0.6);
    expect(red.e.breakables.find((b) => b.def.strong)!.broken).toBe(false);

    const stone = makeEngine(L(7));
    place(stone.e, 1800, 760);
    stone.e.player.form = "stone";
    stone.e.input.right = true;
    stone.step(1);
    expect(stone.e.breakables.find((b) => b.def.strong)!.broken).toBe(true);
  });

  it("level 7: standing under a falling rock costs a life, the Stone Ball shrugs it off", () => {
    const red = makeEngine(L(7));
    place(red.e, 1000, 760);
    red.step(2);
    expect(red.e.lives).toBe(2);

    const stone = makeEngine(L(7));
    place(stone.e, 1000, 760);
    stone.e.player.form = "stone";
    stone.step(2);
    expect(stone.e.lives).toBe(3);
  });

  it("level 8: rolling over the fake floor drops into the secret cellar", () => {
    const { e, step } = makeEngine(L(8));
    place(e, 1300, 760);
    e.player.vx = 200;
    e.input.right = true;
    step(0.6);
    expect(e.secretFound[0]).toBe(true);
  });

  it("level 10: the Stone Ball smashes the iron floor and drops into the tunnel", () => {
    const { e, step } = makeEngine(L(10));
    place(e, 1450, 760);
    e.player.form = "stone";
    e.input.right = true;
    step(1.5);
    expect(e.breakables[0]!.broken).toBe(true);
    expect(e.player.y).toBeGreaterThan(800);
  });

  it("level 15: the conveyor belt carries a resting ball along", () => {
    const { e, step } = makeEngine(L(15));
    place(e, 760, 760);
    step(1);
    expect(e.player.x).toBeGreaterThan(860);
  });

  it("level 16: bumping a cracked block from below breaks it", () => {
    const { e, step } = makeEngine(L(16));
    const crate = e.breakables.find((b) => b.def.x === 3300)!;
    place(e, 3340, 660);
    step(0.1);
    e.tap("jump");
    e.input.jump = true;
    step(0.4);
    expect(crate.broken).toBe(true);
  });

  /** Where the ball rests after a scripted run (null while airborne or dead). */
  function settle(e: Engine) {
    return e.player.onGround && e.player.dead <= 0 ? { x: e.player.x, top: e.player.y + R } : null;
  }

  it("level 6: the spring lifts the ball onto the high ledge egg", () => {
    const { e, step } = makeEngine(L(6));
    place(e, 2540, 760);
    e.input.right = true;
    step(1.1);
    e.input.right = false;
    step(1.5);
    const idx = L(6).eggs.findIndex((g) => g.x === 2740);
    expect(e.eggsTaken[idx]).toBe(true);
  });

  it("level 10: the tunnel spring throws the ball back up to the surface", () => {
    const { e, step } = makeEngine(L(10));
    place(e, 1950, 760 + 160);
    e.input.right = true;
    step(0.3);
    step(1.5);
    e.input.right = false;
    step(1);
    const s = settle(e);
    expect(s?.top).toBeCloseTo(760, 0);
    expect(s!.x).toBeGreaterThan(2100);
  });

  it("level 11: the big spring reaches the high mountain ledge", () => {
    const G = 1560;
    const { e, step } = makeEngine(L(11));
    place(e, 2890, G - 640);
    e.input.right = true;
    step(1);
    e.input.right = false;
    step(1.5);
    expect(settle(e)?.top).toBeCloseTo(G - 1100, 0);
  });

  it("level 13: slamming the cracked rampart floor reaches the cellar button and springs back out", () => {
    const { e, step } = makeEngine(L(13));
    place(e, 3250, 760 - 420);
    step(0.8);
    expect(e.breakables.find((b) => b.def.x === 3200)!.broken).toBe(true);
    expect(e.buttonsOn[1]).toBe(true);
    e.input.right = true;
    step(0.6);
    step(1);
    e.input.right = false;
    step(1);
    const s = settle(e);
    expect(s?.top).toBeCloseTo(760 - 200, 0);
    expect(s!.x).toBeGreaterThan(3320);
  });

  it("level 16: the Stone Ball can climb out of the frozen pool", () => {
    const { e, step } = makeEngine(L(16));
    place(e, 4250, 760 + 200);
    e.player.form = "stone";
    e.input.right = true;
    for (let i = 0; i < 12; i++) {
      e.tap("jump");
      e.input.jump = true;
      step(0.25);
      e.input.jump = false;
      step(0.25);
    }
    const s = settle(e);
    expect(s?.top).toBeCloseTo(760, 0);
    expect(s!.x).toBeGreaterThan(4400);
  });

  it("levels 19 and 20: vault springs lead back out", () => {
    const a = makeEngine(L(19));
    a.e.breakables.find((x) => x.def.x === 1700)!.broken = true;
    place(a.e, 1800, 760 + 200);
    a.e.input.right = true;
    a.step(1.2);
    a.e.input.right = false;
    a.step(1.5);
    expect(settle(a.e)?.top).toBeCloseTo(760, 0);

    const b = makeEngine(L(20));
    b.e.breakables.find((x) => x.def.x === 5420)!.broken = true;
    place(b.e, 5470, 500);
    b.e.input.right = true;
    b.step(0.4);
    b.step(0.6);
    b.e.input.right = false;
    b.step(1.2);
    expect(settle(b.e)?.top).toBeCloseTo(300, 0);
  });
});

