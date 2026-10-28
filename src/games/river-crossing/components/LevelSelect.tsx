import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Lock, Star, Play } from "lucide-react";
import { LEVELS } from "../game/levels";
import { loadCompleted, isUnlocked, nextLevel } from "../game/progress";
import { Character } from "./Character";
import { sound } from "../game/audio";

/**
 * River Crossing Quest's original level select (was the source project's "/" page).
 * Links became buttons so the game runs inside Asha's Wonderland at /games/river-crossing.
 */
export function LevelSelect({ onPlay, onExit }: { onPlay: (levelId: number) => void; onExit: () => void }) {
  const [completed, setCompleted] = useState<number[]>([]);
  useEffect(() => setCompleted(loadCompleted()), []);
  const cont = nextLevel(completed);
  const play = (id: number) => {
    sound.init();
    onPlay(id);
  };

  return (
    <div className="theme-meadow min-h-[100dvh] overflow-x-hidden bg-background">
      <header className="relative overflow-hidden bg-sky-scene px-5 pb-16 pt-8 text-center">
        <button type="button" onClick={onExit} aria-label="Back to Asha's Wonderland games"
          className="absolute left-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-card shadow-pop">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="absolute right-6 top-6 h-12 w-12 rounded-full bg-sun shadow-[0_0_40px_10px_oklch(0.95_0.15_90/0.6)]" />
        <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-primary">Asha's Wonderland</p>
        <h1 className="mt-1 text-4xl font-semibold leading-none text-foreground sm:text-5xl">River<br />Crossing</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm font-semibold text-muted-foreground">Get everyone safely across – 10 puzzles, one little boat.</p>
        <motion.div className="mx-auto mt-4 flex w-fit items-end gap-1" animate={{ y: [0, -4, 0], rotate: [0, 1.5, -1.5, 0] }} transition={{ duration: 3, repeat: Infinity }}>
          <Character kind="farmer" className="h-14 w-14" />
          <Character kind="fox" className="h-12 w-12" />
          <Character kind="chicken" className="h-11 w-11" />
        </motion.div>
        <div className="mx-auto -mt-3 h-6 w-48 rounded-b-[50%] border-[3px] border-wood-dark bg-wood" />
        <div className="absolute inset-x-0 bottom-0 h-10 bg-river" />
      </header>

      <main className="mx-auto max-w-2xl px-4 pb-10">
        <button type="button" onClick={() => play(cont)}
          className="-mt-7 relative z-10 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary font-display text-xl font-semibold text-primary-foreground shadow-pop">
          <Play className="h-5 w-5 fill-current" /> {completed.length ? `Continue · Level ${cont}` : "Start playing"}
        </button>
        <p className="mt-3 text-center text-xs font-bold text-muted-foreground">{completed.length} / 10 completed</p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LEVELS.map((l, i) => {
            const open = isUnlocked(l.id, completed);
            const done = completed.includes(l.id);
            const card = (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className={`theme-${l.theme} relative h-full overflow-hidden rounded-2xl bg-card shadow-pop ${open ? "" : "opacity-60 grayscale"}`}>
                <div className="relative flex h-20 items-end justify-center bg-sky-scene">
                  <div className="absolute inset-x-0 bottom-0 h-5 bg-river" />
                  <div className="relative mb-1 flex">
                    {l.entities.slice(0, 3).map((e) => <Character key={e.id} kind={e.kind} tint={e.tint} className="h-11 w-11 animate-breathe" />)}
                  </div>
                  <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-card font-display text-sm font-bold">{l.id}</span>
                  {done && <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-accent"><Star className="h-4 w-4 fill-current" /></span>}
                  {!open && <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-muted"><Lock className="h-4 w-4" /></span>}
                </div>
                <div className="p-2.5">
                  <h2 className="text-sm font-semibold leading-tight">{l.title}</h2>
                  <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{open ? l.tagline : "Finish the previous level"}</p>
                </div>
              </motion.div>
            );
            return open ? (
              <button type="button" key={l.id} onClick={() => play(l.id)} className="block h-full w-full text-left" aria-label={`Level ${l.id}: ${l.title}${done ? ", completed" : ""}`}>{card}</button>
            ) : (
              <div key={l.id} aria-label={`Level ${l.id}: locked`}>{card}</div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
