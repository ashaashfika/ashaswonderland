import { describe, expect, it } from "vitest";
import { createGame, step, FH } from "@/games/skybound-tower/game/sim";

// The scene always advances the sim in 1/60 s slices, so a standing jump must
// clear one floor and land on it.
describe("Skybound Tower fixed step", () => {
  it("a standing jump lands on the next floor", () => {
    const g = createGame("classic", { seed: 7 });
    const inp = { left: false, right: false, down: false, jumpPressed: true };
    for (let i = 0; i < 90; i++) { step(g, 1 / 60, inp); inp.jumpPressed = false; }
    expect(g.p.ground).toBe(true);
    expect(g.p.y).toBeCloseTo(FH);
  });
});
