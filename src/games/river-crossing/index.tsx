import { useEffect, useState } from "react";
import type { GameHostProps } from "../types";
import { GameBoard } from "./components/GameBoard";
import { LevelSelect } from "./components/LevelSelect";
import { LEVELS } from "./game/levels";
import { isUnlocked, loadCompleted } from "./game/progress";

/**
 * Website adapter for River Crossing Quest. The source project's two pages
 * ("/" level select and "/play/$levelId") become two screens here; gameplay is unchanged.
 * The `rcq` class scopes the game's own colours (see ./river.css).
 */
export default function RiverCrossingQuest({ onExit }: GameHostProps) {
  const [levelId, setLevelId] = useState<number | null>(null);

  // While the game is on screen, stop the page itself from scrolling/zooming.
  useEffect(() => {
    document.documentElement.classList.add("game-lock");
    return () => document.documentElement.classList.remove("game-lock");
  }, []);

  const play = (id: number) => {
    // Same guard as the original play page: locked levels go back to the level list.
    setLevelId(isUnlocked(id, loadCompleted()) ? id : null);
  };

  const level = levelId ? LEVELS[levelId - 1] : undefined;

  return (
    <div className="rcq fixed inset-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-background text-foreground">
      {level ? (
        <GameBoard
          key={level.id}
          level={level}
          onLevels={() => setLevelId(null)}
          onNext={() => play(level.id + 1)}
        />
      ) : (
        <LevelSelect onPlay={play} onExit={onExit} />
      )}
    </div>
  );
}
