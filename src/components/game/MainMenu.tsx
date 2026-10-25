import { BookOpen, LayoutGrid, Play, Settings } from "lucide-react";
import { BallMascot, ScreenShell } from "./ScreenShell";

interface Props {
  onPlay: () => void;
  onLevels: () => void;
  onSettings: () => void;
  onHowTo: () => void;
  hasProgress: boolean;
}

export function MainMenu({ onPlay, onLevels, onSettings, onHowTo, hasProgress }: Props) {
  return (
    <ScreenShell>
      <div className="flex w-full max-w-4xl flex-col items-center gap-4 landscape:max-md:flex-row landscape:max-md:items-center landscape:max-md:justify-center landscape:max-md:gap-10">
        <div className="flex flex-col items-center">
          <BallMascot size={72} />
          <h1 className="title-text mt-1 text-center text-5xl leading-none sm:text-7xl">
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
        </nav>
      </div>
    </ScreenShell>
  );
}
