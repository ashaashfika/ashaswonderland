import { motion } from "motion/react";
import type { Level } from "../game/engine";
import { Character } from "./Character";

const COLORS = ["bg-primary", "bg-accent", "bg-success", "bg-secondary", "bg-destructive", "bg-sun"];

export function Celebration({ level, steps, trips, onReplay, onNext, onLevels, isFinal }: { level: Level; steps: number; trips: number; onReplay: () => void; onNext: () => void; onLevels: () => void; isFinal: boolean }) {
  const pieces = isFinal ? 70 : 40;
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-foreground/55 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {Array.from({ length: pieces }, (_, i) => (
        <motion.div key={i} className={`absolute top-0 h-3 w-2 rounded-sm ${COLORS[i % COLORS.length]}`}
          style={{ left: `${(i * 53) % 100}%` }}
          initial={{ y: -40, rotate: 0, opacity: 1 }}
          animate={{ y: "105vh", rotate: 720 * (i % 2 ? 1 : -1), x: [0, 30, -30, 0] }}
          transition={{ duration: 2.4 + (i % 5) * 0.4, delay: (i % 10) * 0.12, repeat: isFinal ? Infinity : 0, ease: "easeIn" }} />
      ))}
      <motion.div initial={{ scale: 0.6, y: 40 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 14 }}
        className="relative w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-soft">
        <div className="-mt-14 mb-2 flex justify-center gap-1">
          {level.entities.slice(0, 5).map((e, i) => (
            <motion.div key={e.id} animate={{ y: [0, -16, 0] }} transition={{ duration: 0.6, delay: i * 0.1, repeat: Infinity, repeatDelay: 0.6 }}>
              <Character kind={e.kind} tint={e.tint} className="h-14 w-14" />
            </motion.div>
          ))}
        </div>
        <h2 className="text-3xl font-semibold text-primary">{isFinal ? "Wonderland Master!" : "Everyone's safe!"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isFinal ? "You solved every river in Asha's Wonderland! 🏰" : `Level ${level.id} complete · Level ${level.id + 1} unlocked ✨`}
        </p>
        <p className="mt-2 text-sm font-bold">{steps} moves · {trips} trips</p>
        <div className="mt-5 grid gap-2">
          {!isFinal && (
            <button type="button" onClick={onNext} className="grid h-12 place-items-center rounded-2xl bg-primary font-display text-lg font-semibold text-primary-foreground shadow-pop">
              Next level →
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onReplay} className="h-11 rounded-2xl bg-muted font-bold">Replay</button>
            <button type="button" onClick={onLevels} className="grid h-11 place-items-center rounded-2xl bg-secondary font-bold text-secondary-foreground">All levels</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
