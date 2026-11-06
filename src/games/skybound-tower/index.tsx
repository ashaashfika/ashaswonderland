import { useEffect } from "react";
import type { GameHostProps } from "../types";
import SkyboundGame from "./game/Game";
import { stopMusic } from "./game/audio";

/**
 * Website adapter for Skybound Tower. The game's own code is unchanged apart
 * from a back button; `sbt` scopes its colours (see ./skybound.css).
 */
export default function SkyboundTower({ onExit }: GameHostProps) {
  useEffect(() => {
    document.documentElement.classList.add("game-lock");
    return () => {
      document.documentElement.classList.remove("game-lock");
      stopMusic();
    };
  }, []);

  return (
    <div className="sbt fixed inset-0 overflow-hidden">
      <SkyboundGame onExit={onExit} />
    </div>
  );
}
