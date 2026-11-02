import { useEffect, useRef, useState } from "react";
import { Pause, Settings, Volume2, VolumeX, Heart, Play, RotateCcw, Home, Hand, ArrowLeft } from "lucide-react";
import bg from "./assets/farm-bg.jpg";
import { GameEngine, type Hud } from "./game/engine";
import { audio } from "./game/audio";
import { START_LIVES } from "./game/rules";


type Screen = "menu" | "play" | "paused" | "over";
const BEST_KEY = "eggcatcher.best";
const TUT_KEY = "eggcatcher.tutorialDone";
const SET_KEY = "eggcatcher.audio";

function EggIcon({ kind, size = 34 }: { kind: "normal" | "silver" | "golden" | "poop"; size?: number }) {
  const fills = {
    normal: ["#fffdf6", "#e2cfa8", "#b89c6c"],
    silver: ["#f4f7fb", "#8c97a6", "#4d5664"],
    golden: ["#fff3a8", "#e8a210", "#8a5600"],
  } as const;
  if (kind === "poop")
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
        <path d="M6 23C5 17 11 13 17 15C22 11 31 17 33 22C38 29 26 32 21 29C13 34 4 29 6 23Z" fill="#696046" />
        <path d="M9 20C9 14 18 14 23 18L25 22L20 23L17 21L13 24Z" fill="#e6e3d3" />
        <path d="M9 24L13 25M26 22L29 24M18 28L21 27" stroke="#3e422b" strokeWidth="1" opacity=".5" />
        <path d="M11 18Q15 16 18 18" fill="none" stroke="#f6f3e9" opacity=".7" />
      </svg>
    );
  const [a, b, c] = fills[kind];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <radialGradient id={`g-${kind}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </radialGradient>
      </defs>
      <path d="M20 3 C33 3 34 37 20 37 C6 37 7 3 20 3Z" fill={`url(#g-${kind})`} stroke={c} strokeWidth="1.5" />
      <ellipse cx="15" cy="13" rx="2.5" ry="5" fill="white" opacity=".8" transform="rotate(-20 15 13)" />
    </svg>
  );
}

/** The original Egg Catcher screen (was the "/" page). `onExit` returns to Asha's Wonderland. */
export function EggCatcherGame({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [screen, setScreen] = useState<Screen>("menu");
  const [hud, setHud] = useState<Hud>({ score: 0, lives: START_LIVES, stage: 1, time: 0 });
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [snd, setSnd] = useState({ sfx: 0.7, music: 0.4, muted: false });
  const bestRef = useRef(0);

  useEffect(() => {
    const b = Number(localStorage.getItem(BEST_KEY) || 0);
    setBest(b);
    bestRef.current = b;
    try {
      const s = JSON.parse(localStorage.getItem(SET_KEY) || "null");
      if (s) setSnd(s);
    } catch {}
    const canvas = canvasRef.current;
    if (!canvas) return;
    const eng = new GameEngine(canvas, bg);
    engineRef.current = eng;
    eng.onHud = setHud;
    eng.onFirstMove = () => {
      setTutorial(false);
      localStorage.setItem(TUT_KEY, "1");
    };
    eng.onGameOver = (score) => {
      const isBest = score > bestRef.current;
      setNewBest(isBest);
      if (isBest) {
        bestRef.current = score;
        setBest(score);
        localStorage.setItem(BEST_KEY, String(score));
      }
      setTutorial(false);
      setScreen("over");
    };
    const onVis = () => {
      if (document.hidden && eng.mode === "play") {
        eng.pause();
        setScreen("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      eng.destroy();
    };
  }, []);

  useEffect(() => {
    audio.set(snd);
    localStorage.setItem(SET_KEY, JSON.stringify(snd));
  }, [snd]);

  // live best during play
  const shownBest = Math.max(best, hud.score);

  const play = () => {
    audio.button();
    setNewBest(false);
    setShowSettings(false);
    engineRef.current?.start();
    setScreen("play");
    if (!localStorage.getItem(TUT_KEY)) {
      setTutorial(true);
      window.setTimeout(() => setTutorial(false), 5000);
    }
  };
  const pause = () => {
    audio.button();
    engineRef.current?.pause();
    setScreen("paused");
  };
  const resume = () => {
    audio.button();
    setShowSettings(false);
    engineRef.current?.resume();
    setScreen("play");
  };
  const menu = () => {
    audio.button();
    setShowSettings(false);
    engineRef.current?.toMenu();
    setScreen("menu");
  };

  const SoundControls = (
    <div className="space-y-3 text-left">
      <button
        className="ecf-btn-game ecf-btn-game-ghost flex w-full items-center justify-center gap-2 py-2"
        onClick={() => {
          audio.button();
          setSnd((s) => ({ ...s, muted: !s.muted }));
        }}
      >
        {snd.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        {snd.muted ? "Sound off" : "Sound on"}
      </button>
      <label className="block text-sm font-bold">
        Music
        <input className="ecf-game-range" type="range" min={0} max={1} step={0.05} value={snd.music} onChange={(e) => setSnd((s) => ({ ...s, music: +e.target.value }))} />
      </label>
      <label className="block text-sm font-bold">
        Effects
        <input
          className="ecf-game-range"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={snd.sfx}
          onChange={(e) => setSnd((s) => ({ ...s, sfx: +e.target.value }))}
          onPointerUp={() => audio.catchNormal()}
        />
      </label>
    </div>
  );

  return (
    <main className="ecf-game-stage flex h-[100dvh] w-full items-center justify-center overflow-hidden">
      <div className="relative h-full w-full max-w-[560px] overflow-hidden select-none sm:h-[min(100dvh,1000px)] sm:rounded-3xl sm:shadow-2xl">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="Egg Catcher game area" />

        {/* HUD */}
        {(screen === "play" || screen === "paused") && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="flex flex-col gap-1.5">
              <div className="ecf-hud-chip px-4 py-1 text-2xl font-bold leading-tight">{hud.score}</div>
              <div className="ecf-hud-chip px-3 py-0.5 text-xs font-semibold">Best {shownBest}</div>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="ecf-hud-chip flex gap-1 px-3 py-1.5">
                {Array.from({ length: START_LIVES }).map((_, i) => (
                  <Heart key={i} size={18} className={i < hud.lives ? "fill-primary text-primary" : "text-muted-foreground opacity-40"} />
                ))}
              </div>
              <div className="ecf-hud-chip px-3 py-0.5 text-xs font-semibold">Stage {hud.stage} · {Math.floor(hud.time / 60)}:{String(hud.time % 60).padStart(2, "0")}</div>
            </div>
            <div className="pointer-events-auto flex gap-1.5">
              <button className="ecf-hud-chip ecf-icon-btn" aria-label={snd.muted ? "Unmute" : "Mute"} onClick={() => setSnd((s) => ({ ...s, muted: !s.muted }))}>
                {snd.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button className="ecf-hud-chip ecf-icon-btn" aria-label="Pause" onClick={pause} disabled={screen !== "play"}>
                <Pause size={18} />
              </button>
            </div>
          </div>
        )}

        {tutorial && screen === "play" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[22%] flex flex-col items-center gap-2 ecf-fade-in">
            <div className="ecf-hand-swipe text-primary-foreground drop-shadow-lg">
              <Hand size={44} className="fill-card text-foreground" />
            </div>
            <p className="ecf-hud-chip px-4 py-2 text-center text-sm font-semibold">
              Drag left & right to move the basket
              <br />
              <span className="text-xs text-muted-foreground">Desktop: mouse or ← → keys</span>
            </p>
          </div>
        )}

        {/* Menu */}
        {screen === "menu" && (
          <div className="absolute inset-0 flex flex-col items-center justify-end p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] ecf-fade-in">
            {/* Asha's Wonderland: way back to the games list */}
            <button
              className="ecf-hud-chip absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] flex items-center gap-1 px-3 py-1 text-sm font-bold"
              onClick={() => { audio.button(); onExit(); }}
            >
              <ArrowLeft size={16} /> Wonderland
            </button>
            <div className="ecf-game-panel ecf-overlay-in w-full max-w-sm p-5 text-center">
              <h1 className="ecf-game-title text-4xl font-bold leading-none">Egg Catcher</h1>
              <p className="mt-1 font-display text-lg font-semibold text-barn">Farmyard Challenge</p>
              <p className="mt-3 text-sm font-bold">Swipe your basket to catch eggs. Avoid the droppings!</p>
              <div className="mt-3 grid grid-cols-4 gap-1 text-xs font-bold">
                {([
                  ["normal", "+5"],
                  ["silver", "+15"],
                  ["golden", "+30"],
                  ["poop", "−10"],
                ] as const).map(([k, v], i) => (
                  <div key={k} className="flex flex-col items-center ecf-bob" style={{ animationDelay: `${i * 0.2}s` }}>
                    <EggIcon kind={k} />
                    <span className={k === "poop" ? "text-destructive" : ""}>{v}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Miss 3 eggs and the game is over.</p>
              <button className="ecf-btn-game mt-4 flex w-full items-center justify-center gap-2 text-2xl" onClick={play}>
                <Play className="fill-primary-foreground" /> Play
              </button>
              <div className="mt-3 flex items-center justify-between text-sm font-bold">
                <span>Best: {best}</span>
                <button className="ecf-hud-chip flex items-center gap-1 px-3 py-1" onClick={() => { audio.button(); setShowSettings((v) => !v); }}>
                  <Settings size={16} /> Sound
                </button>
              </div>
              {showSettings && <div className="mt-3 ecf-fade-in">{SoundControls}</div>}
            </div>
          </div>
        )}

        {screen === "paused" && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 p-6 ecf-fade-in">
            <div className="ecf-game-panel ecf-overlay-in w-full max-w-xs space-y-3 p-6 text-center">
              <h2 className="ecf-game-title text-4xl font-bold">Paused</h2>
              <button className="ecf-btn-game flex w-full items-center justify-center gap-2" onClick={resume}><Play size={20} /> Resume</button>
              <button className="ecf-btn-game ecf-btn-game-alt flex w-full items-center justify-center gap-2" onClick={play}><RotateCcw size={20} /> Restart</button>
              <button className="ecf-btn-game ecf-btn-game-ghost flex w-full items-center justify-center gap-2" onClick={menu}><Home size={20} /> Main menu</button>
              <div className="pt-2">{SoundControls}</div>
            </div>
          </div>
        )}

        {screen === "over" && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 p-6 ecf-fade-in">
            <div className="ecf-game-panel ecf-overlay-in w-full max-w-xs space-y-3 p-6 text-center">
              <h2 className="ecf-game-title text-4xl font-bold">Game Over</h2>
              {newBest && <p className="font-display text-lg font-bold text-primary ecf-bob">New best score!</p>}
              <div>
                <p className="text-sm font-bold text-muted-foreground">Final score</p>
                <p className="font-display text-6xl font-bold">{hud.score}</p>
                <p className="text-sm font-bold">Best: {best} · Stage {hud.stage}</p>
              </div>
              <button className="ecf-btn-game flex w-full items-center justify-center gap-2" onClick={play}><RotateCcw size={20} /> Play again</button>
              <button className="ecf-btn-game ecf-btn-game-ghost flex w-full items-center justify-center gap-2" onClick={menu}><Home size={20} /> Main menu</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
