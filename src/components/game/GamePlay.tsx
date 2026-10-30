import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Egg,
  Heart,
  Home,
  LayoutGrid,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
  type ReactNode,
} from "react";
import { audio } from "@/game/audio";
import { Engine, type Input } from "@/game/engine";
import { LEVELS } from "@/game/levels";
import { drawBallPreview } from "@/game/render";
import type { Settings } from "@/game/storage";
import type { Form, HudState, LevelResult } from "@/game/types";
import { LeaderboardSubmit } from "./Leaderboard";
import { SoundControls } from "./SoundControls";

interface Props {
  levelIndex: number;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onComplete: (r: LevelResult, index: number) => void;
  onNext: (i: number) => void;
  onMenu: () => void;
  onLevels: () => void;
}

type Overlay = null | "pause" | "gameover" | "complete";

const FORM_NAME: Record<Form, string> = {
  normal: "Red Ball",
  stone: "Stone Ball",
  balloon: "Balloon",
};

export function GamePlay({
  levelIndex,
  settings,
  onSettings,
  onComplete,
  onNext,
  onMenu,
  onLevels,
}: Props) {
  const level = LEVELS[levelIndex] ?? LEVELS[0]!;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [result, setResult] = useState<LevelResult | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [touch, setTouch] = useState(false);
  const [intro, setIntro] = useState(true);
  const [portrait, setPortrait] = useState(false);
  const overlayRef = useRef<Overlay>(null);
  overlayRef.current = overlay;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const engine = new Engine(canvas, level, {
      trail: settings.trail,
      onHud: setHud,
      onEvent: (e) => {
        if (e.type === "toast") setToast({ text: e.text, id: Math.random() });
        else if (e.type === "pause") {
          if (overlayRef.current === null) {
            engine.setPaused(true);
            setOverlay("pause");
          } else if (overlayRef.current === "pause") {
            engine.setPaused(false);
            setOverlay(null);
          }
        } else if (e.type === "gameover") {
          setOverlay("gameover");
        } else if (e.type === "complete") {
          setResult(e.result);
          setOverlay("complete");
          onCompleteRef.current(e.result, levelIndex);
        }
      },
    });
    engineRef.current = engine;
    // Dev-only handle for automated play-testing.
    if (import.meta.env.DEV) (window as unknown as { __bb?: Engine }).__bb = engine;
    const ro = new ResizeObserver(() => {
      engine.resize(wrap.clientWidth, wrap.clientHeight);
      setPortrait(wrap.clientHeight > wrap.clientWidth);
    });
    ro.observe(wrap);
    engine.resize(wrap.clientWidth, wrap.clientHeight);
    engine.start();
    audio.unlock();
    audio.startMusic(level.theme);

    const onVis = () => {
      if (document.hidden && overlayRef.current === null) {
        engine.setPaused(true);
        setOverlay("pause");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    const mq = window.matchMedia("(pointer: coarse)");
    setTouch(mq.matches || "ontouchstart" in window);
    const onTouch = () => setTouch(true);
    window.addEventListener("touchstart", onTouch, { once: true });
    const t = window.setTimeout(() => setIntro(false), 3200);
    return () => {
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("touchstart", onTouch);
      window.clearTimeout(t);
    };
    // Engine is created once per level; settings.trail changes apply next level.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.opts.trail = settings.trail;
  }, [settings.trail]);

  const setInput = useCallback((k: keyof Input, v: boolean) => {
    const e = engineRef.current;
    if (!e) return;
    e.input[k] = v;
    if (v && (k === "jump" || k === "ability")) e.tap(k);
  }, []);

  const pause = () => {
    audio.play("click");
    engineRef.current?.setPaused(true);
    setOverlay("pause");
  };
  const resume = () => {
    audio.play("click");
    engineRef.current?.setPaused(false);
    setOverlay(null);
  };
  const restart = () => {
    audio.play("click");
    audio.startMusic(level.theme);
    engineRef.current?.restart();
    setResult(null);
    setOverlay(null);
  };
  const fullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await o.lock?.("landscape");
    } catch {
      // Not supported on this browser (e.g. iPhone Safari) — that's fine.
    }
  };

  const isFinal = levelIndex === LEVELS.length - 1;

  return (
    <div
      className="fixed inset-0 touch-none select-none overflow-hidden bg-foreground"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={wrapRef} className="absolute inset-0">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>

      {/* HUD */}
      {hud && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 sm:p-3"
          style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
        >
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="hud-pill" aria-label={`${hud.lives} lives`}>
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`h-5 w-5 ${i < hud.lives ? "fill-heart text-heart" : "text-hud-foreground opacity-40"}`}
                />
              ))}
            </span>
            <span
              className={`hud-pill ${hud.eggs >= hud.eggsRequired ? "ring-2 ring-primary" : ""}`}
            >
              <Egg className="h-5 w-5 fill-egg text-egg" />
              {hud.eggs}/{hud.eggsRequired}
              {hud.eggsTotal > hud.eggsRequired && (
                <span className="text-xs opacity-75">
                  (+{hud.eggsTotal - hud.eggsRequired} hidden)
                </span>
              )}
            </span>
            <span className="hud-pill">
              <Star className="h-5 w-5 fill-star text-star" />
              {hud.stars}/{hud.starsTotal}
            </span>
            <span className="hud-pill tabular-nums">{hud.score}</span>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <span className="hud-pill hidden sm:inline-flex">
              <FormIcon form={hud.form} /> {FORM_NAME[hud.form]}
            </span>
            <span className="hud-pill sm:hidden" aria-label={FORM_NAME[hud.form]}>
              <FormIcon form={hud.form} />
            </span>
            <button className="candy-btn candy-sun h-11 w-11" onClick={pause} aria-label="Pause">
              <Pause className="h-5 w-5 fill-current" />
            </button>
          </div>
        </div>
      )}

      {/* Level intro + toasts */}
      {intro && overlay === null && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] flex flex-col items-center gap-1 text-center">
          <div className="animate-pop-in font-display text-lg font-semibold text-hud-foreground drop-shadow">
            Level {level.id}
          </div>
          <h2 className="title-text animate-pop-in text-4xl sm:text-6xl">{level.name}</h2>
          <p className="hud-pill mt-1 animate-pop-in">{level.subtitle}</p>
          {touch && portrait && (
            <p className="hud-pill mt-3 text-sm">Tip: turn your phone sideways for a bigger view</p>
          )}
        </div>
      )}
      {toast && overlay === null && !intro && (
        <div
          key={toast.id}
          className="pointer-events-none absolute inset-x-0 top-16 flex justify-center px-4"
        >
          <div className="hud-pill animate-toast-in px-5 py-2 text-center text-lg">
            {toast.text}
          </div>
        </div>
      )}

      {/* Touch controls */}
      {touch && overlay === null && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-3 sm:p-5"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="pointer-events-auto flex gap-3">
            <TouchButton
              label="Move left"
              onChange={(v) => setInput("left", v)}
              className="h-20 w-20 sm:h-24 sm:w-24"
            >
              <ArrowLeft className="h-10 w-10" strokeWidth={3} />
            </TouchButton>
            <TouchButton
              label="Move right"
              onChange={(v) => setInput("right", v)}
              className="h-20 w-20 sm:h-24 sm:w-24"
            >
              <ArrowRight className="h-10 w-10" strokeWidth={3} />
            </TouchButton>
          </div>
          <div className="pointer-events-auto flex items-end gap-3">
            <TouchButton
              label={
                hud?.stationForm
                  ? `Transform to ${FORM_NAME[hud.stationForm]}`
                  : "Transform (stand at a station)"
              }
              onChange={(v) => setInput("ability", v)}
              className={`h-16 w-16 sm:h-20 sm:w-20 ${hud?.stationForm ? "touch-btn-glow" : "opacity-60"}`}
            >
              {hud?.stationForm ? (
                <FormIcon form={hud.stationForm} size={34} />
              ) : (
                <Sparkles className="h-7 w-7" />
              )}
            </TouchButton>
            <TouchButton
              label="Jump"
              onChange={(v) => setInput("jump", v)}
              className="h-24 w-24 sm:h-28 sm:w-28"
            >
              <ArrowUp className="h-12 w-12" strokeWidth={3} />
            </TouchButton>
          </div>
        </div>
      )}
      {!touch && hud?.stationForm && overlay === null && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
          <div className="hud-pill px-5 py-2 text-lg">
            Press <kbd className="rounded-md bg-card px-2 text-card-foreground">E</kbd> to become{" "}
            {FORM_NAME[hud.stationForm]}
          </div>
        </div>
      )}

      {/* Overlays */}
      {overlay === "pause" && (
        <Modal title="Paused">
          <div className="flex flex-col gap-3">
            <button className="candy-btn candy-primary h-14 text-xl" onClick={resume}>
              <Play className="h-6 w-6 fill-current" /> Resume
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button className="candy-btn candy-sun h-12" onClick={restart}>
                <RotateCcw className="h-5 w-5" /> Restart
              </button>
              <button className="candy-btn candy-sky h-12" onClick={onMenu}>
                <Home className="h-5 w-5" /> Menu
              </button>
            </div>
            <div className="mt-2 rounded-2xl bg-muted p-3">
              <SoundControls settings={settings} onChange={onSettings} />
            </div>
            {touch && (
              <button className="candy-btn candy-sky h-11 text-sm" onClick={fullscreen}>
                <Maximize className="h-4 w-4" /> Full screen
              </button>
            )}
          </div>
        </Modal>
      )}
      {overlay === "gameover" && (
        <Modal title="Game Over" tone="accent">
          <p className="mb-4 text-center text-muted-foreground">
            Out of lives! Give it another bounce.
          </p>
          <div className="flex flex-col gap-3">
            <button className="candy-btn candy-accent h-14 text-xl" onClick={restart}>
              <RotateCcw className="h-6 w-6" /> Restart Level
            </button>
            <button className="candy-btn candy-sky h-12" onClick={onMenu}>
              <Home className="h-5 w-5" /> Main Menu
            </button>
          </div>
        </Modal>
      )}
      {overlay === "complete" && result && (
        <Modal title={result.final ? "You saved Greenfield!" : "Level Complete!"}>
          {result.final && (
            <div className="mb-3 flex justify-center">
              <Trophy className="h-14 w-14 animate-float-slow fill-star text-secondary-shade" />
            </div>
          )}
          <div className="mb-4 grid grid-cols-3 gap-2 text-center">
            <Stat
              icon={<Egg className="h-6 w-6 fill-egg text-secondary-shade" />}
              label="Eggs"
              value={`${result.eggs}/${result.eggsTotal}`}
            />
            <Stat
              icon={<Star className="h-6 w-6 fill-star text-secondary-shade" />}
              label="Stars"
              value={`${result.stars}/${result.starsTotal}`}
            />
            <Stat
              icon={<Trophy className="h-6 w-6 fill-star text-secondary-shade" />}
              label="Score"
              value={String(result.score)}
            />
          </div>
          <LeaderboardSubmit result={result} />
          {result.final && (
            <p className="mb-4 text-center text-sm text-muted-foreground">
              All twenty lands are bouncing with joy. Replay levels to find every hidden egg, star and secret room!
            </p>
          )}
          <div className="flex flex-col gap-3">
            {!isFinal && (
              <button
                className="candy-btn candy-accent h-14 text-xl"
                onClick={() => onNext(levelIndex + 1)}
              >
                Next Level <ArrowRight className="h-6 w-6" />
              </button>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button className="candy-btn candy-sun h-12" onClick={restart}>
                <RotateCcw className="h-5 w-5" /> Replay
              </button>
              <button className="candy-btn candy-primary h-12" onClick={onLevels}>
                <LayoutGrid className="h-5 w-5" /> Levels
              </button>
            </div>
            {isFinal && (
              <button className="candy-btn candy-sky h-12" onClick={onMenu}>
                <Home className="h-5 w-5" /> Main Menu
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function TouchButton({
  children,
  label,
  onChange,
  className = "",
}: {
  children: ReactNode;
  label: string;
  onChange: (v: boolean) => void;
  className?: string;
}) {
  const [active, setActive] = useState(false);
  const set = (v: boolean) => {
    setActive(v);
    onChange(v);
  };
  const down = (e: RPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    // Allow sliding a finger from one button to another.
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    audio.unlock();
    set(true);
  };
  return (
    <button
      type="button"
      aria-label={label}
      data-active={active}
      className={`touch-btn ${className}`}
      onPointerDown={down}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onPointerLeave={() => set(false)}
      onPointerEnter={(e) => {
        if (e.buttons > 0 || e.pointerType === "touch") set(true);
      }}
    >
      {children}
    </button>
  );
}

function FormIcon({ form, size = 20 }: { form: Form; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawBallPreview(ref.current, form);
  }, [form]);
  return (
    <canvas ref={ref} width={96} height={96} style={{ width: size, height: size }} aria-hidden />
  );
}

function Modal({ title, children, tone }: { title: string; children: ReactNode; tone?: "accent" }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-foreground/45 p-4 backdrop-blur-sm">
      <div className="game-panel my-auto w-full max-w-sm animate-pop-in p-5 sm:p-6">
        <h2
          className={`mb-4 text-center text-3xl font-bold sm:text-4xl ${tone === "accent" ? "text-accent" : "text-primary-shade"}`}
        >
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-muted p-2">
      {icon}
      <span className="font-display text-xl font-bold tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
