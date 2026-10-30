import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import bouncyBallThumb from "@/assets/games/bouncy-ball-thumb.jpg";
import riverCrossingThumb from "@/assets/games/river-crossing-thumb.jpg";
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
    tagline: "Roll, smash and bounce through twenty adventurous levels",
    description:
      "Guide a bouncy red ball across meadows, pyramids, ruins, castles, icy mountains, factories and hidden temples. Smash cracked walls, find secret rooms, collect eggs and stars, and reach the finish flag.",
    thumbnail: bouncyBallThumb,
    tags: ["Platformer", "20 levels", "All ages"],
    controls: "Touch buttons on phones · arrow keys & Space on computers",
    orientation: "landscape",
    load: () => import("./bouncy-ball"),
  },
  {
    kind: "component",
    id: "river-crossing",
    title: "River Crossing Quest",
    tagline: "Get everyone safely across – 10 puzzles, one little boat",
    description:
      "Ferry a farmer, a fox, a thief, a dragon and more across the river without leaving the wrong pair alone. Ten clever puzzles with hints, undo and a solution when you're stuck.",
    thumbnail: riverCrossingThumb,
    tags: ["Puzzle", "10 levels", "All ages"],
    controls: "Tap characters to board the boat, then press Cross River",
    orientation: "portrait",
    load: () => import("./river-crossing"),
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
