import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { GAMES, getGame, isValidEmbedUrl } from "@/games/registry";
import { routeTree } from "@/routeTree.gen";

describe("game list", () => {
  it("includes Bouncy Ball", () => {
    expect(getGame("bouncy-ball")?.title).toBe("Bouncy Ball – Greenfield Adventure");
  });

  it("has unique, URL-safe ids", () => {
    const ids = GAMES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("every card has a title, description, thumbnail and a way to play", () => {
    for (const g of GAMES) {
      expect(g.title.length).toBeGreaterThan(0);
      expect(g.description.length).toBeGreaterThan(0);
      expect(g.thumbnail.length).toBeGreaterThan(0);
      if (g.kind === "embed") expect(isValidEmbedUrl(g.url)).toBe(true);
      else expect(typeof g.load).toBe("function");
    }
  });

  it("includes River Crossing Quest as a playable game", () => {
    const g = getGame("river-crossing");
    expect(g?.title).toBe("River Crossing Quest");
    expect(g?.kind).toBe("component");
  });

  it("includes Egg Catcher Farmyard and Gnome Garden Breakout from their own code", () => {
    expect(getGame("egg-catcher-farmyard")?.title).toBe("Egg Catcher Farmyard");
    expect(getGame("egg-catcher-farmyard")?.kind).toBe("component");
    expect(getGame("gnome-garden-breakout")?.title).toBe("Gnome Garden Breakout");
    expect(getGame("gnome-garden-breakout")?.kind).toBe("component");
  });

  it("keeps the earlier games first, in their original order", () => {
    expect(GAMES.map((g) => g.id)).toEqual([
      "bouncy-ball",
      "river-crossing",
      "egg-catcher-farmyard",
      "gnome-garden-breakout",
      "skybound-tower",
    ]);
  });

  it("unknown games are not found", () => {
    expect(getGame("not-a-real-game")).toBeUndefined();
  });

  it("only allows secure embed addresses", () => {
    expect(isValidEmbedUrl("https://my-game.lovable.app")).toBe(true);
    expect(isValidEmbedUrl("http://my-game.example.com")).toBe(false);
    expect(isValidEmbedUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("website pages", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  it("has a Games page and a play page per game", () => {
    expect(router.matchRoutes("/games").at(-1)?.routeId).toBe("/games/");
    for (const g of GAMES) {
      expect(router.matchRoutes(`/games/${g.id}`).at(-1)?.routeId).toBe("/games/$gameId");
    }
  });
});
