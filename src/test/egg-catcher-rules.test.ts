import { describe, it, expect } from "vitest";
import { applyCatch, difficultyLevel, difficultyParams, pickKind, crossesBasket, START_LIVES } from "@/games/egg-catcher-farmyard/game/rules";

describe("egg catcher rules", () => {
  it("normal egg gives 5", () => expect(applyCatch(0, "normal")).toBe(5));
  it("silver egg gives 15", () => expect(applyCatch(0, "silver")).toBe(15));
  it("golden egg gives 30", () => expect(applyCatch(0, "golden")).toBe(30));
  it("dropping subtracts 10", () => expect(applyCatch(25, "poop")).toBe(15));
  it("score never goes below zero", () => expect(applyCatch(4, "poop")).toBe(0));
  it("difficulty gets faster over time", () => {
    expect(difficultyParams(5).layInterval).toBeLessThan(difficultyParams(0).layInterval);
    expect(difficultyParams(5).maxItems).toBeGreaterThan(difficultyParams(0).maxItems);
  });
  it("normal eggs are most common", () => expect(pickKind(0.9, 0)).toBe("normal"));
  it("keeps three starting lives", () => expect(START_LIVES).toBe(3));
  it("starts faster than the previous game", () => {
    expect(difficultyParams(0).gravity).toBeGreaterThan(1);
    expect(difficultyParams(0).layInterval).toBeLessThan(6.5);
  });
  it("increases falling speed as score grows", () => {
    expect(difficultyParams(difficultyLevel(0, 400)).gravity).toBeGreaterThan(difficultyParams(0).gravity);
  });
  it("caps speed and concurrency for fair play", () => {
    expect(difficultyParams(100).gravity).toBeCloseTo(1.95);
    expect(difficultyParams(100).maxItems).toBe(5);
    expect(difficultyParams(100).layInterval).toBe(2.1);
  });
  it("increases droppings gradually", () => {
    expect(difficultyParams(0).poopChance).toBe(0.16);
    expect(difficultyParams(8).poopChance).toBe(0.24);
  });
  it("increases silver and golden frequency while maintaining their rarity order", () => {
    for (const level of [0, 4, 100]) {
      const counts = { normal: 0, silver: 0, golden: 0, poop: 0 };
      for (let i = 0; i < 10000; i++) counts[pickKind((i + 0.5) / 10000, level)]++;
      expect(counts.golden).toBe(900);
      expect(counts.silver).toBe(2300);
      expect(counts.normal).toBeGreaterThan(counts.silver);
      expect(counts.silver).toBeGreaterThan(counts.golden);
    }
  });
  it("catches an object that crosses the shallow basket in one frame", () => {
    expect(crossesBasket(570, 620, 600, 120, 100, 100)).toBe(true);
  });
  it("rejects objects outside the opening or below the rim", () => {
    expect(crossesBasket(570, 620, 600, 143, 100, 100)).toBe(false);
    expect(crossesBasket(601, 620, 600, 100, 100, 100)).toBe(false);
  });
});
