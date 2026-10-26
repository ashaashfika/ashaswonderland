import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import bouncyBallThumb from "@/assets/games/bouncy-ball-thumb.jpg";
import type { ComponentGame, GameEntry, GameHostProps } from "./types";

/**
 * The single list of games shown on Asha's Wonderland.
 * Only add a game here once it is really connected and playable.
 * See src/games/README.md for how to add one.
 */
export const GAMES: GameEntry[] = [
  {
    kind: "component",
    id: "bouncy-ball",
    title: "Bouncy Ball – Greenfield Adventure",
    tagline: "Roll, bounce and jump through five sunny worlds",
    description:
      "Guide a bouncy red ball across meadows, forests, rivers and crystal caves. Collect eggs and stars, become a heavy stone ball or a floating balloon, and reach the finish flag.",
    thumbnail: bouncyBallThumb,
    tags: ["Platformer", "5 levels", "All ages"],
    controls: "Touch buttons on phones · arrow keys & Space on computers",
    orientation: "landscape",
    load: () => import("./bouncy-ball"),
  },
];

export function getGame(id: string): GameEntry | undefined {
  return GAMES.find((g) => g.id === id);
}

const componentCache = new Map<string, LazyExoticComponent<ComponentType<GameHostProps>>>();

/** One stable lazy component per game, so React doesn't reload it on every render. */
export function getGameComponent(game: ComponentGame) {
  let c = componentCache.get(game.id);
  if (!c) {
    c = lazy(game.load);
    componentCache.set(game.id, c);
  }
  return c;
}

/** Embedded games must use a full, secure web address. */
export function isValidEmbedUrl(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}
