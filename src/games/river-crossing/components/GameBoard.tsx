import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence, LayoutGroup } from "motion/react";
import { ArrowLeft, Lightbulb, RotateCcw, Undo2, Volume2, VolumeX, Music, BookOpen, Sailboat, Check } from "lucide-react";
import type { Level, GameState, Side, Entity } from "../game/engine";
import { initState, canLoad, canCross, applyCross, isWon, passengers, solve, other } from "../game/engine";
import { LEVELS } from "../game/levels";
import { sound } from "../game/audio";
import { markCompleted, loadSoundPrefs, saveSoundPrefs } from "../game/progress";
import { Character } from "./Character";
import { Sky, BankDecor } from "./Scenery";
import { Celebration } from "./Celebration";
import boatImg from "../assets/boat.webp";

const CROSS_MS = 1900;
type Msg = { text: string; tone: "warn" | "info" | "ok" } | null;

function Token({ e, selected, onTap, dim, inBoat }: { e: Entity; selected?: boolean; onTap: () => void; dim?: boolean; inBoat?: boolean }) {
  return (
    <motion.button
      layoutId={e.id}
      layout
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      onClick={onTap}
      aria-label={`${e.name}${inBoat ? ", in the boat. Tap to step out" : ". Tap to board the boat"}`}
      className={`pointer-events-auto relative flex touch-manipulation flex-col items-center rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-ring ${dim ? "opacity-70" : ""}`}
      whileTap={{ scale: 0.9 }}
    >
      <motion.div
        className={`relative rounded-full ${inBoat ? "h-9 w-9 sm:h-11 sm:w-11" : "h-[68px] w-[68px] sm:h-24 sm:w-24"} ${selected ? "ring-4 ring-accent ring-offset-2 ring-offset-transparent" : ""}`}
        initial={false}
        animate={inBoat ? { y: [-14, 0], scale: [1.08, 1] } : { y: [-8, 0] }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      >
        <Character kind={e.kind} tint={e.tint} className="h-full w-full animate-breathe drop-shadow-[0_2px_0_oklch(0_0_0/0.15)]" />
      </motion.div>
      {!inBoat && (
        <span className="mt-0.5 max-w-[5.5rem] truncate rounded-full bg-card/85 px-2 text-[11px] font-bold leading-4 text-card-foreground shadow-sm sm:text-xs">
          {e.name}
        </span>
      )}
    </motion.button>
  );
}

export function GameBoard({ level, onLevels, onNext }: { level: Level; onLevels: () => void; onNext: () => void }) {
  const [state, setState] = useState<GameState>(() => initState(level));
  const [history, setHistory] = useState<GameState[]>([]);
  const [moving, setMoving] = useState(false);
  const [visual, setVisual] = useState<Side>("L");
  const [msg, setMsg] = useState<Msg>(null);
  const [warnings, setWarnings] = useState(0);
  const [hints, setHints] = useState(0);
  const [steps, setSteps] = useState(0);
  const [intro, setIntro] = useState(true);
  const [solution, setSolution] = useState<string[][] | null>(null);
  const [won, setWon] = useState(false);
  const [lastLoaded, setLastLoaded] = useState<string | null>(null);
  const [prefs, setPrefs] = useState({ sfx: true, amb: true });
  const river = useRef<HTMLDivElement>(null);
  const [riverH, setRiverH] = useState(200);
  const msgTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const p = loadSoundPrefs();
    setPrefs(p);
    sound.setSfx(p.sfx);
    sound.setAmb(p.amb);
    return () => sound.stopAmbience();
  }, []);

  useLayoutEffect(() => {
    const el = river.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRiverH(el.clientHeight));
    ro.observe(el);
    setRiverH(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  const say = (text: string, tone: "warn" | "info" | "ok" = "info") => {
    setMsg({ text, tone });
    clearTimeout(msgTimer.current);
    msgTimer.current = setTimeout(() => setMsg(null), tone === "warn" ? 5000 : 3500);
  };
  const warn = (text: string) => {
    sound.warn();
    setWarnings((w) => w + 1);
    say(text, "warn");
  };

  const byId = (id: string) => level.entities.find((e) => e.id === id)!;
  const inBoat = passengers(state);

  const start = () => {
    sound.init();
    sound.startAmbience(level.theme);
    setIntro(false);
  };

  const tap = (id: string) => {
    sound.init();
    sound.touch();
    if (moving || won || intro) return;
    const loc = state.pos[id];
    const e = byId(id);
    if (loc === "B") {
      setHistory((h) => [...h, state]);
      setState({ ...state, pos: { ...state.pos, [id]: state.boat } });
      setSteps((s) => s + 1);
      sound.unload(e.heavy);
      return;
    }
    const c = canLoad(level, state, id);
    if (!c.ok) return warn(c.reason);
    setHistory((h) => [...h, state]);
    setState({ ...state, pos: { ...state.pos, [id]: "B" } });
    setSteps((s) => s + 1);
    setLastLoaded(id);
    setTimeout(() => setLastLoaded((l) => (l === id ? null : l)), 1200);
    sound.load(e.heavy);
  };

  const cross = () => {
    sound.init();
    if (moving || won) return;
    const c = canCross(level, state);
    if (!c.ok) return warn(c.reason);
    setHistory((h) => [...h, state]);
    setMsg(null);
    setMoving(true);
    setVisual(other(state.boat));
    sound.startRow(CROSS_MS);
  };

  const arrived = () => {
    if (!moving) return;
    sound.dock();
    const next = applyCross(level, state);
    setMoving(false);
    setSteps((s) => s + 1);
    if (isWon(next)) {
      const pos = { ...next.pos };
      for (const k in pos) pos[k] = "R";
      setState({ ...next, pos });
      markCompleted(level.id);
      setTimeout(() => {
        setWon(true);
        if (level.id === 10) sound.victory();
        else { sound.success(); sound.unlock(); }
      }, 500);
    } else {
      setState(next);
      if (!solve(level, next)) say("Hmm, this path can't be finished anymore. Try Undo or Restart.", "warn");
    }
  };

  const undo = () => {
    if (moving || !history.length || won) return;
    const prev = history[history.length - 1]!;
    setHistory((h) => h.slice(0, -1));
    setState(prev);
    setVisual(prev.boat);
    sound.tap();
  };

  const restart = () => {
    if (moving) return;
    sound.stopRow();
    const s = initState(level);
    setState(s); setHistory([]); setVisual("L"); setWon(false); setSteps(0); setSolution(null); setMsg(null);
    sound.tap();
  };

  const hint = () => {
    sound.init();
    if (moving || won) return;
    const n = hints;
    setHints(n + 1);
    if (n < level.tips.length) return say(`Tip: ${level.tips[n]}`, "info");
    const sol = solve(level, state);
    if (!sol) return say("This path can't be finished. Press Undo or Restart.", "warn");
    const names = sol[0]!.map((id) => byId(id).name).join(" + ");
    say(`Next trip: ${names} → ${state.boat === "L" ? "goal bank" : "back to start"}.`, "ok");
  };

  const toggle = (k: "sfx" | "amb") => {
    sound.init();
    const p = { ...prefs, [k]: !prefs[k] };
    setPrefs(p);
    saveSoundPrefs(p);
    if (k === "sfx") sound.setSfx(p.sfx);
    else { sound.startAmbience(level.theme); sound.setAmb(p.amb); }
  };

  const canShowSolution = warnings >= 3 || hints >= level.tips.length + 1;
  const boatW = Math.min(196, 88 + level.capacity * 28, (riverH * 0.5) * (900 / 257));
  const hullH = (boatW * 257) / 900;
  const boatH = hullH + 46;
  // on the far bank the hull's visible rim (not the picture's top edge) must kiss the grass
  const boatY = visual === "L" ? riverH - boatH - 6 : -(boatH - hullH) - hullH * 0.13 + 7;
  const bankL = level.entities.filter((e) => state.pos[e.id] === "L");
  const bankR = level.entities.filter((e) => state.pos[e.id] === "R");
  const opsText = level.entities.filter((e) => e.operator).map((e) => e.name).join(", ");

  const bank = (side: Side, list: Entity[]) => (
    <div className="relative z-10 flex flex-wrap content-center items-end justify-center gap-x-1 gap-y-1 px-2 py-2">
      {list.map((e) => (
        <Token key={e.id} e={e} onTap={() => tap(e.id)} dim={state.boat !== side || moving} />
      ))}
    </div>
  );

  return (
    <div className={`theme-${level.theme} flex h-[100dvh] flex-col overflow-hidden bg-background`}>
      {/* Top bar */}
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2">
        <button type="button" onClick={onLevels} aria-label="Back to level select" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card shadow-pop">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Level {level.id} / 10</p>
          <h1 className="truncate text-lg font-semibold leading-tight">{level.title}</h1>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button onClick={() => toggle("amb")} aria-label={prefs.amb ? "Turn river sounds off" : "Turn river sounds on"} aria-pressed={prefs.amb}
            className={`grid h-10 w-10 place-items-center rounded-full shadow-pop ${prefs.amb ? "bg-secondary" : "bg-muted text-muted-foreground"}`}>
            <Music className={`h-4 w-4 ${prefs.amb ? "" : "opacity-40"}`} />
          </button>
          <button onClick={() => toggle("sfx")} aria-label={prefs.sfx ? "Mute sounds" : "Unmute sounds"} aria-pressed={prefs.sfx}
            className={`grid h-10 w-10 place-items-center rounded-full shadow-pop ${prefs.sfx ? "bg-secondary" : "bg-muted text-muted-foreground"}`}>
            {prefs.sfx ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Stats */}
      <div className="flex items-center gap-2 px-3 pb-2 text-xs font-bold">
        <span className="rounded-full bg-card px-2.5 py-1 shadow-sm">Moves {steps}</span>
        <span className="rounded-full bg-card px-2.5 py-1 shadow-sm">Trips {state.crossings}{level.maxCrossings ? ` / ${level.maxCrossings}` : ""}</span>
        {level.timeLimit !== undefined && <span className="rounded-full bg-accent px-2.5 py-1 shadow-sm">⏱ {state.time} / {level.timeLimit} min</span>}
        <div className="ml-auto flex min-w-16 flex-1 items-center gap-1.5" aria-label={`${bankR.length} of ${level.entities.length} across`}>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
            <motion.div className="h-full rounded-full bg-success" animate={{ width: `${(bankR.length / level.entities.length) * 100}%` }} />
          </div>
          <span>{bankR.length}/{level.entities.length}</span>
        </div>
      </div>

      {/* Scene */}
      <LayoutGroup>
        <div className="relative mx-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl shadow-soft">
          <Sky theme={level.theme} />
          {/* Goal bank (far) */}
          <div className="relative mt-[8%] min-h-[24%] flex-[1.05] bg-bank">
            <BankDecor theme={level.theme} side="R" />
            <span className="absolute left-2 top-1.5 z-10 rounded-full bg-card/80 px-2 text-[10px] font-extrabold uppercase tracking-wider">🏁 Goal bank</span>
            <div className="flex h-full items-center justify-center pt-4">{bank("R", bankR)}</div>
          </div>
          {/* River */}
          <div ref={river} className="relative min-h-[150px] flex-[1.25] bg-river">
            <div className="pointer-events-none absolute inset-0 bg-river-shimmer" />
            {/* glints, floating leaves, shoreline foam */}
            {[12, 30, 48, 66, 82, 22, 58, 90].map((x, i) => (
              <div key={x + "g" + i} className="pointer-events-none absolute h-0.5 w-6 rounded-full bg-card/80 animate-glint" style={{ left: `${x}%`, top: `${15 + ((i * 29) % 70)}%`, animationDelay: `${i * 0.4}s` }} />
            ))}
            {[0, 1, 2].map((i) => (
              <div key={"leaf" + i} className="pointer-events-none absolute left-0 h-2 w-3 rounded-[0_100%] bg-grass-dark/90 animate-leaf" style={{ top: `${20 + i * 28}%`, animationDelay: `${-i * 6}s`, animationDuration: `${14 + i * 5}s` }} />
            ))}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-grass-dark/80 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-2 h-1 bg-card/40 blur-[1px] animate-twinkle-slow" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-grass-dark/80 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-2 h-1 bg-card/40 blur-[1px] animate-twinkle" />
            {level.theme === "night" && <div className="absolute right-[12%] top-[20%] h-16 w-3 rounded-full bg-sun/30 blur-md animate-twinkle-slow" />}
            <motion.div
              className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2"
              style={{ height: boatH, width: boatW }}
              initial={false}
              animate={{ y: boatY }}
              transition={moving ? { duration: CROSS_MS / 1000, ease: [0.45, 0, 0.35, 1] } : { duration: 0.4 }}
              onAnimationComplete={arrived}
            >
              {/* ripples & wake */}
              <div className="pointer-events-none absolute inset-x-6 bottom-1 h-6">
                {[0, 0.5, 1].map((d) => <div key={d} className="absolute inset-0 rounded-[50%] border-2 border-card/60 animate-ripple" style={{ animationDelay: `${d}s`, animationDuration: moving ? "0.9s" : "2.4s" }} />)}
              </div>
              {moving && (
                <motion.div className={`pointer-events-none absolute left-1/2 h-16 w-24 -translate-x-1/2 ${visual === "R" ? "top-full" : "bottom-full rotate-180"}`}
                  initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} exit={{ opacity: 0 }}>
                  <div className="h-full w-full bg-[radial-gradient(ellipse_at_top,oklch(1_0_0/0.7),transparent_70%)] [clip-path:polygon(35%_0,65%_0,100%_100%,0_100%)]" />
                </motion.div>
              )}
              <motion.div className="relative h-full w-full"
                animate={moving ? { rotate: [0, -2.5, 2, -1.5, 1, 0], y: [0, -3, 1, -2, 0] } : { rotate: [0, 0.8, -0.8, 0], y: [0, -1.5, 0] }}
                transition={{ duration: moving ? CROSS_MS / 1000 : 3, repeat: moving ? 0 : Infinity, ease: "easeInOut" }}>
                {/* oars */}
                {["left", "right"].map((s) => (
                  <motion.div key={s} style={{ bottom: hullH * 0.5 }} className={`absolute z-20 h-1.5 w-9 rounded-full bg-wood-dark ${s === "left" ? "-left-6 origin-right" : "-right-6 origin-left"}`}
                    animate={moving ? { rotate: s === "left" ? [20, -25, 20] : [-20, 25, -20] } : { rotate: 0 }}
                    transition={{ duration: 0.52, repeat: moving ? Infinity : 0 }}>
                    <div className={`absolute top-1/2 h-3 w-5 -translate-y-1/2 rounded-[40%] bg-wood-dark ${s === "left" ? "left-0" : "right-0"}`} />
                  </motion.div>
                ))}
                {/* reflection + shadow in the water */}
                <div className="pointer-events-none absolute inset-x-4 -bottom-3 h-5 rounded-[50%] bg-water-deep/60 blur-md" />
                <img src={boatImg} alt="" aria-hidden width={900} height={257} draggable={false}
                  className="pointer-events-none absolute inset-x-0 top-full w-full -scale-y-100 select-none opacity-25 blur-[1px] [mask-image:linear-gradient(to_bottom,black,transparent_45%)]" />
                {/* hull (back) */}
                <img src={boatImg} alt="Wooden rowboat" width={900} height={257} draggable={false}
                  className="pointer-events-none absolute inset-x-0 bottom-0 w-full select-none drop-shadow-[0_6px_6px_oklch(0.2_0.05_250/0.45)]" />
                {/* waterline foam */}
                <div className="pointer-events-none absolute inset-x-[6%] bottom-0 z-20 h-2 rounded-full bg-card/50 blur-[2px] animate-twinkle-slow" />
                {/* passengers */}
                <div className="absolute inset-x-[8%] flex items-end justify-center gap-0.5" style={{ bottom: hullH * 0.24 }}>
                  {level.lantern && (
                    <div className="relative mr-1 h-9 w-6" aria-label="Lantern">
                      <div className="absolute -inset-4 rounded-full bg-sun/50 blur-lg animate-glow" />
                      <div className="relative mx-auto h-1.5 w-3 rounded-t bg-wood-dark" />
                      <div className="relative h-6 w-6 rounded-md border-2 border-wood-dark bg-sun" />
                    </div>
                  )}
                  {inBoat.map((id) => (
                    <div key={id} className="relative">
                      <AnimatePresence>
                        {lastLoaded === id && (
                          <motion.span initial={{ opacity: 0, y: 0 }} animate={{ opacity: 1, y: -24 }} exit={{ opacity: 0 }}
                            className="absolute -top-2 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-2 text-[11px] font-bold text-accent-foreground shadow">
                            {byId(id).name}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <Token e={byId(id)} inBoat selected={lastLoaded === id} onTap={() => tap(id)} />
                    </div>
                  ))}
                  {Array.from({ length: Math.max(0, level.capacity - inBoat.length) }, (_, i) => (
                    <div key={i} className="h-2 w-7" aria-hidden />
                  ))}
                </div>
                {/* front side of the hull drawn over passengers' legs so they sit inside */}
                <img src={boatImg} alt="" aria-hidden width={900} height={257} draggable={false}
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-10 w-full select-none [clip-path:inset(47%_0_0_0)]" />
              </motion.div>
            </motion.div>
          </div>
          {/* Start bank (near) */}
          <div className="relative min-h-[26%] flex-[1.1] bg-bank">
            <BankDecor theme={level.theme} side="L" />
            <span className="absolute bottom-1.5 left-2 z-10 rounded-full bg-card/80 px-2 text-[10px] font-extrabold uppercase tracking-wider">Start bank</span>
            <div className="flex h-full items-center justify-center pb-4">{bank("L", bankL)}</div>
          </div>

          <AnimatePresence>
            {msg && (
              <motion.div role="status" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
                className={`absolute inset-x-3 top-3 z-40 rounded-2xl px-4 py-2.5 text-sm font-bold shadow-pop ${msg.tone === "warn" ? "bg-destructive text-destructive-foreground" : msg.tone === "ok" ? "bg-success text-primary-foreground" : "bg-card text-card-foreground"}`}>
                {msg.tone === "warn" ? "⚠️ " : "💡 "}{msg.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>

      {/* Controls */}
      <div className="px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
        <motion.button onClick={cross} disabled={moving || won} whileTap={{ scale: 0.96 }}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary font-display text-xl font-semibold text-primary-foreground shadow-pop disabled:opacity-60">
          <Sailboat className="h-6 w-6" /> {moving ? "Rowing…" : state.boat === "L" ? "Cross River ↑" : "Cross Back ↓"}
        </motion.button>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {[
            { label: "Undo", icon: Undo2, fn: undo, off: !history.length || moving },
            { label: "Restart", icon: RotateCcw, fn: restart, off: moving },
            { label: "Hint", icon: Lightbulb, fn: hint, off: moving },
            { label: "Rules", icon: BookOpen, fn: () => setIntro(true), off: moving },
          ].map((b) => (
            <button key={b.label} onClick={b.fn} disabled={b.off}
              className="flex h-12 flex-col items-center justify-center rounded-xl bg-card text-[11px] font-bold shadow-pop disabled:opacity-50">
              <b.icon className="h-4 w-4" />{b.label}
            </button>
          ))}
        </div>
        {canShowSolution && !won && (
          <button onClick={() => setSolution(solve(level, state) ?? [])} className="mt-2 w-full rounded-xl bg-accent py-2 text-sm font-bold text-accent-foreground shadow-pop">
            Stuck? Open the solution guide
          </button>
        )}
      </div>

      {/* Intro / rules */}
      <AnimatePresence>
        {intro && (
          <motion.div className="fixed inset-0 z-50 grid place-items-end bg-foreground/50 p-3 sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} className="w-full max-w-md rounded-3xl bg-card p-5 shadow-soft">
              <div className="mb-3 flex justify-center gap-1">
                {level.entities.slice(0, 6).map((e, i) => (
                  <motion.div key={e.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.05 * i }}>
                    <Character kind={e.kind} tint={e.tint} className="h-12 w-12 animate-breathe" />
                  </motion.div>
                ))}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">Level {level.id}</p>
              <h2 className="text-2xl font-semibold">{level.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{level.intro}</p>
              <ul className="mt-3 space-y-1.5">
                {level.rules.map((r) => (
                  <li key={r} className="flex gap-2 text-sm font-semibold"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{r}</li>
                ))}
              </ul>
              <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-xs">
                Rowers: <b>{opsText}</b> · Seats: <b>{level.capacity}</b>. Tap a character to board, tap again to step off, then press <b>Cross River</b>.
              </p>
              <button onClick={start} className="mt-4 h-12 w-full rounded-2xl bg-primary font-display text-lg font-semibold text-primary-foreground shadow-pop">
                {state.crossings || steps ? "Back to the river" : "Let's go!"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Solution guide */}
      <AnimatePresence>
        {solution && (
          <motion.div className="fixed inset-0 z-50 grid place-items-end bg-foreground/50 p-3 sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSolution(null)}>
            <motion.div initial={{ y: 60 }} animate={{ y: 0 }} className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-card p-5" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-semibold">Solution guide</h2>
              <p className="mb-3 text-xs text-muted-foreground">From where you are now. Unload everyone each time you dock.</p>
              {solution.length === 0 ? <p className="text-sm">This path can't be finished – press Restart.</p> : (
                <ol className="space-y-1.5">
                  {solution.map((trip, i) => {
                    const dir = (state.boat === "L") === (i % 2 === 0);
                    return (
                      <li key={i} className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm font-semibold">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">{i + 1}</span>
                        <span className="min-w-0 flex-1">{trip.map((id) => byId(id).name).join(" + ")}</span>
                        <span className="shrink-0 text-xs">{dir ? "→ goal" : "← back"}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
              <button onClick={() => setSolution(null)} className="mt-4 h-11 w-full rounded-2xl bg-primary font-bold text-primary-foreground">Got it</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {won && <Celebration level={level} steps={steps} trips={state.crossings} onReplay={restart} onNext={onNext} onLevels={onLevels} isFinal={level.id === LEVELS.length} />}
    </div>
  );
}
