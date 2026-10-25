import { ArrowLeft, Lock, Sparkles } from "lucide-react";
import { TRAIL_UNLOCKS } from "@/game/rules";
import { totalStars, type Progress, type Settings } from "@/game/storage";
import type { Trail } from "@/game/types";
import { ScreenShell } from "./ScreenShell";
import { SoundControls } from "./SoundControls";

interface Props {
  settings: Settings;
  progress: Progress;
  onChange: (s: Settings) => void;
  onBack: () => void;
}

const TRAILS: { id: Trail; name: string }[] = [
  { id: "none", name: "Classic" },
  { id: "sparkle", name: "Sparkle trail" },
  { id: "rainbow", name: "Rainbow trail" },
];

export function SettingsPanel({ settings, progress, onChange, onBack }: Props) {
  const stars = totalStars(progress);
  return (
    <ScreenShell>
      <div className="game-panel w-full max-w-md animate-pop-in p-5 sm:p-7">
        <div className="mb-5 flex items-center gap-3">
          <button
            className="candy-btn candy-sun h-11 w-11 shrink-0"
            onClick={onBack}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-3xl font-bold">Settings</h2>
        </div>
        <SoundControls settings={settings} onChange={onChange} />
        <div className="mt-6">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <Sparkles className="h-5 w-5 text-secondary-shade" /> Ball style
          </h3>
          <p className="mb-3 text-sm text-muted-foreground">
            Collect stars to unlock trails. You have {stars} ★
          </p>
          <div className="grid grid-cols-3 gap-3">
            {TRAILS.map((t) => {
              const need = TRAIL_UNLOCKS[t.id];
              const locked = stars < need;
              const on = settings.trail === t.id;
              return (
                <button
                  key={t.id}
                  disabled={locked}
                  onClick={() => onChange({ ...settings, trail: t.id })}
                  className={`candy-btn ${on ? "candy-accent" : "candy-primary"} h-auto flex-col gap-1 rounded-2xl px-2 py-3 text-xs`}
                >
                  {locked ? <Lock className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
                  {t.name}
                  {locked && <span className="opacity-90">{need} ★ needed</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </ScreenShell>
  );
}
