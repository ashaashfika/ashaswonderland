import { useEffect } from "react";
import type { GameHostProps } from "../types";
import { EggCatcherGame } from "./EggCatcherGame";
import { audio } from "./game/audio";

/*
 * Website adapter for Egg Catcher Farmyard. The original game plays its music
 * for as long as the page is open; on this website the player can leave, so the
 * adapter switches its sound fully off on exit and only lets it wake up again
 * while the game is on screen. The game's own code is unchanged.
 */
type AudioInternals = {
  ctx: AudioContext | null;
  sfxGain: GainNode | null;
  musicGain: GainNode | null;
  henGain: GainNode | null;
  musicTimer: number | null;
  unlock: () => void;
};
const internals = audio as unknown as AudioInternals;
const originalUnlock = internals.unlock.bind(audio);
let onScreen = false;
internals.unlock = () => {
  if (onScreen) originalUnlock();
};

function silenceAudio() {
  if (internals.musicTimer !== null) window.clearInterval(internals.musicTimer);
  internals.musicTimer = null;
  const ctx = internals.ctx;
  internals.ctx = null;
  internals.sfxGain = internals.musicGain = internals.henGain = null;
  if (ctx) void ctx.close().catch(() => {});
}

export default function EggCatcherFarmyard({ onExit }: GameHostProps) {
  useEffect(() => {
    onScreen = true;
    document.documentElement.classList.add("game-lock");
    return () => {
      onScreen = false;
      document.documentElement.classList.remove("game-lock");
      silenceAudio();
    };
  }, []);

  return (
    <div className="ecf fixed inset-0 overflow-hidden">
      <EggCatcherGame onExit={onExit} />
    </div>
  );
}
