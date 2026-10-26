import type { ComponentType } from "react";

/** Props every source-integrated game receives from the website. */
export interface GameHostProps {
  /** Return the player to the Asha's Wonderland games list. */
  onExit: () => void;
}

interface GameBase {
  /** URL slug: /games/<id>. Lowercase letters, numbers and dashes. */
  id: string;
  title: string;
  /** One short line shown on cards. */
  tagline: string;
  /** Two or three sentences for the card and the game page. */
  description: string;
  /** Imported image (e.g. `import thumb from "@/assets/games/x.jpg"`). */
  thumbnail: string;
  tags: string[];
  /** Short note about how to play, e.g. "Touch buttons or keyboard". */
  controls: string;
  /** Best way to hold a phone for this game. */
  orientation: "landscape" | "portrait" | "any";
}

/** Game whose source code lives inside this project (preferred). */
export interface ComponentGame extends GameBase {
  kind: "component";
  /** Lazy import so each game's code only loads on its own page. */
  load: () => Promise<{ default: ComponentType<GameHostProps> }>;
}

/** Game published elsewhere (e.g. another Lovable project) shown in a frame. */
export interface EmbedGame extends GameBase {
  kind: "embed";
  /** Full https:// address of the published game. */
  url: string;
}

export type GameEntry = ComponentGame | EmbedGame;
