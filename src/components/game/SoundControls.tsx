import { Music, Volume2, VolumeX } from "lucide-react";
import { audio } from "@/game/audio";
import type { Settings } from "@/game/storage";

export function SoundControls({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-3">
        <Music className="h-5 w-5 shrink-0 text-primary" />
        <span className="w-16 shrink-0 font-display font-semibold">Music</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.music}
          className="game-range"
          onChange={(e) => onChange({ ...settings, music: Number(e.target.value) })}
        />
      </label>
      <label className="flex items-center gap-3">
        <Volume2 className="h-5 w-5 shrink-0 text-primary" />
        <span className="w-16 shrink-0 font-display font-semibold">Effects</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.sfx}
          className="game-range"
          onChange={(e) => onChange({ ...settings, sfx: Number(e.target.value) })}
          onPointerUp={() => audio.play("egg")}
        />
      </label>
      <button
        className={`candy-btn ${settings.muted ? "candy-accent" : "candy-sky"} h-11 text-base`}
        onClick={() => {
          audio.unlock();
          onChange({ ...settings, muted: !settings.muted });
        }}
      >
        {settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        {settings.muted ? "Sound is off — tap to unmute" : "Mute all sound"}
      </button>
    </div>
  );
}
