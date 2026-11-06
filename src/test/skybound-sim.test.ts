import { describe, it, expect } from "vitest";
import { createGame, step, comboLabel, collect, damage } from "@/games/skybound-tower/game/sim";

const idle = { left: false, right: false, down: false, jumpPressed: false };

describe("sim rules", () => {
  it("speed raises jump height", () => {
    const a = createGame("classic", { seed: 1 });
    step(a, 0.016, { ...idle, jumpPressed: true });
    const b = createGame("classic", { seed: 1 });
    b.p.vx = 12;
    step(b, 0.016, { ...idle, jumpPressed: true });
    expect(b.p.vy).toBeGreaterThan(a.p.vy + 5);
  });
  it("combo labels match tiers", () => {
    expect(comboLabel(4)).toBe("GREAT!");
    expect(comboLabel(80)).toBe("MEGA COMBO!");
  });
  it("shield absorbs one hit", () => {
    const g = createGame("classic", { seed: 2 });
    collect(g, "shield");
    damage(g);
    expect(g.over).toBe(false);
    expect(g.pw.shield).toBe(0);
  });
  it("extra life prevents game over once", () => {
    const g = createGame("classic", { seed: 3 });
    collect(g, "life");
    damage(g);
    expect(g.over).toBe(false);
    g.p.invuln = 0;
    damage(g);
    expect(g.over).toBe(true);
  });
});
