import { describe, expect, it } from "vitest";
import { filterRecommendations } from "@/lib/recommend-rules";
import { GAMES } from "@/games/registry";

const ids = GAMES.map((g) => g.id);

describe("game finder recommendations", () => {
  it("drops games that are not in the connected catalog", () => {
    const r = filterRecommendations(
      [{ gameId: "fake-game" }, { gameId: "bouncy-ball" }],
      ids,
    );
    expect(r.map((x) => x.gameId)).toEqual(["bouncy-ball"]);
  });

  it("removes duplicates and caps at three", () => {
    const r = filterRecommendations(
      [...ids, "bouncy-ball"].map((gameId) => ({ gameId })),
      ids,
    );
    expect(r).toHaveLength(3);
    expect(new Set(r.map((x) => x.gameId)).size).toBe(3);
  });
});
