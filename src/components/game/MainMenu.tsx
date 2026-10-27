import { BookOpen, Home, LayoutGrid, Play, Settings, Trophy } from "lucide-react";
import { BallMascot, ScreenShell } from "./ScreenShell";

interface Props {
  onPlay: () => void;
  onLevels: () => void;
  onSettings: () => void;
  onHowTo: () => void;
  onLeaderboard: () => void;
  hasProgress: boolean;
  /** Set when the game runs inside the Asha's Wonderland website. */
  onExit?: (() => void) | undefined;
}

export function MainMenu({
  onPlay,
  onLevels,
  onSettings,
  onHowTo,
  onLeaderboard,
  hasProgress,
  onExit,
}: Props) {
  return (
    <ScreenShell>
      {onExit && (
        <button
          className="candy-btn candy-sun fixed left-3 top-3 z-10 h-11 px-4 text-sm"
          style={{ top: "max(0.75rem, env(safe-area-inset-top))" }}
          onClick={onExit}
        >
          <Home className="h-4 w-4" /> Wonderland
        </button>
      )}
      <div className="flex w-full max-w-4xl flex-col items-center gap-4 short:flex-row short:justify-center short:gap-10">
        <div className="flex flex-col items-center">
          <BallMascot size={64} />
          <h1 className="title-text mt-1 text-center text-5xl leading-none sm:text-7xl short:text-5xl">
            Bouncy Ball
          </h1>
          <p className="mt-2 rounded-full bg-primary px-4 py-1 font-display text-lg font-semibold text-primary-foreground shadow-md sm:text-xl">
            Greenfield Adventure
          </p>
        </div>
        <nav className="flex w-full max-w-xs flex-col gap-4 pt-2">
          <button className="candy-btn candy-accent h-16 text-2xl" onClick={onPlay}>
            <Play className="h-7 w-7 fill-current" /> {hasProgress ? "Continue" : "Play"}
          </button>
          <div className="grid grid-cols-3 gap-3">
            <button
              className="candy-btn candy-primary h-14 flex-col gap-0 text-xs"
              onClick={onLevels}
            >
              <LayoutGrid className="h-5 w-5" /> Levels
            </button>
            <button className="candy-btn candy-sky h-14 flex-col gap-0 text-xs" onClick={onHowTo}>
              <BookOpen className="h-5 w-5" /> How to
            </button>
            <button
              className="candy-btn candy-sun h-14 flex-col gap-0 text-xs"
              onClick={onSettings}
            >
              <Settings className="h-5 w-5" /> Settings
            </button>
          </div>
          <button className="candy-btn candy-pink h-12 text-base" onClick={onLeaderboard}>
            <Trophy className="h-5 w-5" /> Leaderboard
          </button>
        </nav>
      </div>
    </ScreenShell>
  );
}
