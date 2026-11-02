import { useEffect } from "react";
import type { GameHostProps } from "../types";
import { GnomeGardenGame } from "./GnomeGardenGame";

/**
 * Website adapter for Gnome Garden Breakout (Gnome Smash!). The game's own
 * screens and code are unchanged; `ggb` scopes its colours (see ./gnome-garden.css).
 */
export default function GnomeGardenBreakout({ onExit }: GameHostProps) {
  useEffect(() => {
    document.documentElement.classList.add("game-lock");
    return () => document.documentElement.classList.remove("game-lock");
  }, []);

  return (
    <div className="ggb fixed inset-0 overflow-hidden">
      <GnomeGardenGame onExit={onExit} />
    </div>
  );
}
