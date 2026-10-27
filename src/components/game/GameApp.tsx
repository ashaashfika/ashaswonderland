import { useCallback, useEffect, useState } from "react";
import { audio } from "@/game/audio";
import { LEVELS } from "@/game/levels";
import { unlockAfter } from "@/game/rules";
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  loadProgress,
  loadSettings,
  recordResult,
  saveProgress,
  saveSettings,
  type Progress,
  type Settings,
} from "@/game/storage";
import type { LevelResult } from "@/game/types";
import { GamePlay } from "./GamePlay";
import { HowToPlay } from "./HowToPlay";
import { LeaderboardScreen } from "./Leaderboard";
import { LevelSelect } from "./LevelSelect";
import { MainMenu } from "./MainMenu";
import { SettingsPanel } from "./SettingsPanel";

type Screen = "menu" | "levels" | "settings" | "howto" | "leaderboard" | "play";

export function GameApp({ onExit }: { onExit?: (() => void) | undefined } = {}) {
  const [screen, setScreen] = useState<Screen>("menu");
  const [levelIndex, setLevelIndex] = useState(0);
  const [progress, setProgress] = useState<Progress>(DEFAULT_PROGRESS);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setProgress(loadProgress());
    const s = loadSettings();
    setSettings(s);
    audio.setSettings(s);
  }, []);

  // While the game is on screen, stop the page from scrolling/zooming under the controls.
  useEffect(() => {
    document.documentElement.classList.add("game-lock");
    return () => {
      document.documentElement.classList.remove("game-lock");
      audio.stopMusic();
      audio.setRoll(0);
    };
  }, []);

  // Menu music runs whenever we're not in a level (after the first tap unlocks audio).
  useEffect(() => {
    if (screen !== "play" && audio.ctx) audio.startMusic("menu");
  }, [screen]);

  const updateSettings = useCallback((s: Settings) => {
    setSettings(s);
    audio.setSettings(s);
    saveSettings(s);
  }, []);

  const go = (s: Screen) => {
    audio.unlock();
    audio.play("click");
    if (s !== "play") audio.startMusic("menu");
    setScreen(s);
  };

  const startLevel = (i: number) => {
    audio.unlock();
    audio.play("click");
    setLevelIndex(i);
    setScreen("play");
  };

  const onComplete = useCallback((r: LevelResult, index: number) => {
    setProgress((p) => {
      const next = recordResult(p, r, unlockAfter(p.unlocked, index, LEVELS.length));
      saveProgress(next);
      return next;
    });
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-background">
      {screen === "menu" && (
        <MainMenu
          onPlay={() => startLevel(Math.min(progress.unlocked, LEVELS.length) - 1)}
          onLevels={() => go("levels")}
          onSettings={() => go("settings")}
          onHowTo={() => go("howto")}
          onLeaderboard={() => go("leaderboard")}
          hasProgress={progress.unlocked > 1 || Object.keys(progress.best).length > 0}
          onExit={onExit}
        />
      )}
      {screen === "levels" && (
        <LevelSelect progress={progress} onPick={startLevel} onBack={() => go("menu")} />
      )}
      {screen === "settings" && (
        <SettingsPanel
          settings={settings}
          progress={progress}
          onChange={updateSettings}
          onBack={() => go("menu")}
        />
      )}
      {screen === "leaderboard" && (
        <LeaderboardScreen progress={progress} onBack={() => go("menu")} />
      )}
      {screen === "howto" && <HowToPlay onBack={() => go("menu")} onPlay={() => startLevel(0)} />}
      {screen === "play" && (
        <GamePlay
          key={levelIndex}
          levelIndex={levelIndex}
          settings={settings}
          onSettings={updateSettings}
          onComplete={onComplete}
          onNext={(i) => startLevel(i)}
          onMenu={() => go("menu")}
          onLevels={() => go("levels")}
        />
      )}
    </div>
  );
}
