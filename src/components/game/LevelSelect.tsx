import { ArrowLeft, Lock, Star } from "lucide-react";
import { LEVELS } from "@/game/levels";
import type { Progress } from "@/game/storage";
import { ScreenShell } from "./ScreenShell";

interface Props {
  progress: Progress;
  onPick: (i: number) => void;
  onBack: () => void;
}

export function LevelSelect({ progress, onPick, onBack }: Props) {
  return (
    <ScreenShell>
      <div className="game-panel w-full max-w-3xl animate-pop-in p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <button
            className="candy-btn candy-sun h-11 w-11 shrink-0"
            onClick={onBack}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-3xl font-bold text-foreground">Choose a Level</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {LEVELS.map((l, i) => {
            const locked = i + 1 > progress.unlocked;
            const best = progress.best[l.id];
            return (
              <button
                key={l.id}
                disabled={locked}
                onClick={() => onPick(i)}
                className={`candy-btn ${locked ? "candy-sky" : best ? "candy-primary" : "candy-accent"} h-auto flex-col gap-1 rounded-3xl px-2 py-4`}
              >
                <span className="text-4xl leading-none">
                  {locked ? <Lock className="h-9 w-9" /> : l.id}
                </span>
                <span className="text-sm leading-tight">{l.name}</span>
                <span
                  className="flex gap-0.5"
                  aria-label={`${best?.stars ?? 0} of ${l.stars.length} stars`}
                >
                  {l.stars.map((_, si) => (
                    <Star
                      key={si}
                      className={`h-4 w-4 ${si < (best?.stars ?? 0) ? "fill-star text-star" : "text-current opacity-40"}`}
                    />
                  ))}
                </span>
                {best && <span className="text-xs opacity-90">Best {best.score}</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Finish a level to unlock the next one. Progress is saved on this device.
        </p>
      </div>
    </ScreenShell>
  );
}
