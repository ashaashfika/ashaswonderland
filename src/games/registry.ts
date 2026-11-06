import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import bouncyBallThumb from "@/assets/games/bouncy-ball-thumb.jpg";
import riverCrossingThumb from "@/assets/games/river-crossing-thumb.jpg";
import eggCatcherThumb from "@/assets/games/egg-catcher-farmyard-thumb.jpg";
import gnomeGardenThumb from "@/assets/games/gnome-garden-breakout-thumb.jpg";
import skyboundThumb from "@/assets/games/skybound-tower-thumb.jpg";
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
  {
    kind: "component",
    id: "egg-catcher-farmyard",
    title: "Egg Catcher Farmyard",
    tagline: "Catch the eggs, dodge the droppings!",
    description:
      "Five busy hens are laying eggs on the farm. Swipe your basket to catch farm-fresh, silver and golden eggs, dodge the droppings, and see how long you can keep going.",
    thumbnail: eggCatcherThumb,
    tags: ["Arcade", "Endless", "All ages"],
    controls: "Drag left and right on phones · mouse or arrow keys on computers",
    orientation: "portrait",
    load: () => import("./egg-catcher-farmyard"),
  },
  {
    kind: "component",
    id: "gnome-garden-breakout",
    title: "Gnome Garden Breakout",
    tagline: "Bounce the gnomes, break the bricks",
    description:
      "A colourful brick-breaker in a glowing gnome garden. Smash through 60 levels across 15 worlds, catch power-ups and coins, dodge flowerpots, and try Endless and Time Challenge modes.",
    thumbnail: gnomeGardenThumb,
    tags: ["Brick-breaker", "60 levels", "All ages"],
    controls: "Drag to move the paddle, tap to launch · mouse or keyboard on computers",
    orientation: "portrait",
    load: () => import("./gnome-garden-breakout"),
  },
  {
    kind: "component",
    id: "skybound-tower",
    title: "Skybound Tower",
    tagline: "Climb, combo and wall-jump up seven 3D towers",
    description:
      "Jump higher and higher up an endless 3D tower. Chain wall jumps into huge combos, grab power-ups and coins, and unlock new towers, characters and trails.",
    thumbnail: skyboundThumb,
    tags: ["Platformer", "Endless", "All ages"],
    controls: "Touch arrows on phones · arrow keys / A D & Space on computers",
    orientation: "portrait",
    load: () => import("./skybound-tower"),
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
