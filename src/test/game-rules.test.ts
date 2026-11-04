import { describe, expect, it } from "vitest";
import {
  cleanNickname,
  isPlausibleResult,
  maxLevelScore,
  sameNickname,
} from "@/game/leaderboard-rules";
import { LEVELS } from "@/game/levels";
import {
  STARTING_LIVES,
  canFinishLevel,
  eggsStillNeeded,
  takeHit,
  transformAt,
  unlockAfter,
} from "@/game/rules";

describe("lives", () => {
  it("starts each level with three lives", () => {
    expect(STARTING_LIVES).toBe(3);
  });

  it("a hit costs exactly one life", () => {
    expect(takeHit(3, false)).toEqual({ applied: true, lives: 2, gameOver: false });
  });

  it("does not take another life while invulnerable after respawning", () => {
    expect(takeHit(2, true)).toEqual({ applied: false, lives: 2, gameOver: false });
  });

  it("losing the third life is game over", () => {
    expect(takeHit(1, false).gameOver).toBe(true);
    expect(takeHit(1, false).lives).toBe(0);
  });
});

describe("finish flag", () => {
  it("needs all required eggs before the level completes", () => {
    expect(canFinishLevel(4, 5)).toBe(false);
    expect(canFinishLevel(5, 5)).toBe(true);
    expect(eggsStillNeeded(3, 5)).toBe(2);
  });

  it("hidden eggs are bonus and not required", () => {
    for (const l of LEVELS) {
      expect(l.requiredEggs).toBe(l.eggs.filter((e) => !e.hidden).length);
    }
  });
});

describe("progression", () => {
  it("has at least five levels", () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(5);
  });

  it("finishing a level unlocks the next one", () => {
    expect(unlockAfter(1, 0, 5)).toBe(2);
    expect(unlockAfter(3, 0, 5)).toBe(3);
    expect(unlockAfter(5, 4, 5)).toBe(5);
  });
});

describe("transformation stations", () => {
  it("switches into the station's form and back to the red ball", () => {
    expect(transformAt("normal", "stone")).toBe("stone");
    expect(transformAt("stone", "stone")).toBe("normal");
    expect(transformAt("balloon", "normal")).toBe("normal");
  });
});

describe("leaderboard", () => {
  it("accepts nicknames of 2 to 16 letters or numbers", () => {
    expect(cleanNickname("  Asha  ")).toBe("Asha");
    expect(cleanNickname("A")).toBeNull();
    expect(cleanNickname("x".repeat(17))).toBeNull();
    expect(cleanNickname("<script>")).toBeNull();
  });

  it("treats nicknames that differ only in case or spacing as the same name", () => {
    expect(sameNickname("Asha", "asha")).toBe(true);
    expect(sameNickname("Asha  Star", " asha star ")).toBe(true);
    expect(sameNickname("Asha", "Asha2")).toBe(false);
  });

  it("only accepts scores that really finish the level", () => {
    const l1 = LEVELS[0]!;
    const ok = { levelId: 1, score: 1200, eggs: l1.requiredEggs, stars: 0 };
    expect(isPlausibleResult(ok)).toBe(true);
    expect(isPlausibleResult({ ...ok, eggs: l1.requiredEggs - 1 })).toBe(false);
    expect(isPlausibleResult({ ...ok, score: maxLevelScore(1) + 1 })).toBe(false);
    expect(isPlausibleResult({ ...ok, stars: l1.stars.length + 1 })).toBe(false);
    expect(isPlausibleResult({ ...ok, levelId: 99 })).toBe(false);
  });
});
