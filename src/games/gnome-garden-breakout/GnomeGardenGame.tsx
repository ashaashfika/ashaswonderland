import { useEffect, useRef, useState } from "react";
import menuBg from "./assets/menu-bg.jpg";
import { Engine, type GameSettings, type Mode, type GameEvent } from "./game/engine";
import { WORLDS, LEVELS_PER_WORLD, TOTAL_LEVELS, isBossLevel } from "./game/levels";
import { POWERS } from "./game/powers";
import { loadSave, writeSave, resetSave, DEFAULT_SAVE, type Save } from "./game/storage";
import { unlockAudio, setVolumes } from "./game/audio";


type Screen = "menu" | "levels" | "modes" | "guide" | "settings" | "credits" | "game";

/** The original Gnome Smash! app (was the "/" page). `onExit` returns to Asha's Wonderland. */
export function GnomeGardenGame({ onExit }: { onExit: () => void }) {
  const [save, setSave] = useState<Save>(DEFAULT_SAVE);
  const [screen, setScreen] = useState<Screen>("menu");
  const [run, setRun] = useState<{ mode: Mode; level: number; key: number } | null>(null);

  useEffect(() => { const s = loadSave(); setSave(s); setVolumes(s.settings.sfx, s.settings.music); }, []);
  const update = (s: Save) => { setSave(s); writeSave(s); };

  const start = (mode: Mode, level: number) => {
    unlockAudio();
    setRun({ mode, level, key: Date.now() });
    setScreen("game");
  };

  return (
    <main className="fixed inset-0 overflow-hidden bg-background">
      {screen === "game" && run ? (
        <GameView
          key={run.key}
          mode={run.mode}
          level={run.level}
          save={save}
          onSave={update}
          onQuit={() => setScreen("menu")}
          onRestart={() => setRun({ ...run, key: Date.now() })}
        />
      ) : (
        <div className="relative flex h-full flex-col">
          <img src={menuBg} alt="" width={768} height={1344} className="absolute inset-0 h-full w-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/30 to-background/90" />
          <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col px-5 pb-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
            {/* Asha's Wonderland: way back to the games list */}
            {screen === "menu" && (
              <button onClick={onExit} className="ggb-candy-btn-alt absolute left-5 top-[max(1.5rem,env(safe-area-inset-top))] h-11 w-11 text-xl" aria-label="Back to Asha's Wonderland">‹</button>
            )}
            {screen === "menu" && <Menu save={save} go={setScreen} start={start} />}
            {screen === "levels" && <Levels save={save} back={() => setScreen("menu")} start={(l) => start("classic", l)} />}
            {screen === "modes" && <Modes back={() => setScreen("menu")} start={start} />}
            {screen === "guide" && <Guide back={() => setScreen("menu")} />}
            {screen === "settings" && <SettingsPanel save={save} onSave={update} back={() => setScreen("menu")} />}
            {screen === "credits" && <Credits back={() => setScreen("menu")} />}
          </div>
        </div>
      )}
    </main>
  );
}

function Header({ title, back }: { title: string; back: () => void }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <button onClick={back} className="ggb-candy-btn-alt h-11 w-11 text-xl" aria-label="Back">‹</button>
      <h2 className="font-display text-3xl text-foreground drop-shadow">{title}</h2>
    </div>
  );
}

function Menu({ save, go, start }: { save: Save; go: (s: Screen) => void; start: (m: Mode, l: number) => void }) {
  const cont = Math.min(save.unlocked, TOTAL_LEVELS - 1);
  return (
    <div className="flex h-full flex-col">
      <div className="mt-6 text-center">
        <div className="ggb-animate-bob text-6xl">🍄</div>
        <h1 className="ggb-title-text text-6xl leading-none">Gnome<br />Smash!</h1>
        <p className="mt-3 font-display text-lg text-secondary">Bounce the gnomes. Break the bricks.</p>
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <button className="ggb-candy-btn py-4 text-2xl" onClick={() => start("classic", cont)}>
          {save.unlocked > 0 ? `▶ Continue · ${WORLDS[Math.floor(cont / LEVELS_PER_WORLD)]?.name} ${(cont % LEVELS_PER_WORLD) + 1}` : "▶ Play"}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <button className="ggb-candy-btn-alt py-3 text-lg" onClick={() => go("levels")}>Levels</button>
          <button className="ggb-candy-btn-alt py-3 text-lg" onClick={() => go("modes")}>Game Modes</button>
          <button className="ggb-candy-btn-alt py-3 text-lg" onClick={() => go("guide")}>Power-Ups</button>
          <button className="ggb-candy-btn-alt py-3 text-lg" onClick={() => go("settings")}>Settings</button>
        </div>
        <div className="flex items-center justify-between px-2 text-sm text-muted-foreground">
          <span>🏆 Best: <b className="text-gold">{save.best}</b></span>
          <button className="underline" onClick={() => go("credits")}>Credits</button>
        </div>
      </div>
    </div>
  );
}

function Levels({ save, back, start }: { save: Save; back: () => void; start: (l: number) => void }) {
  return (
    <div className="flex h-full flex-col">
      <Header title="Worlds" back={back} />
      <div className="-mx-1 flex-1 space-y-3 overflow-y-auto px-1 pb-4">
        {WORLDS.map((w, wi) => {
          const locked = wi * LEVELS_PER_WORLD > save.unlocked;
          return (
            <div key={w.name} className="ggb-glass-panel p-3" style={{ background: `linear-gradient(135deg, ${w.sky[0]}cc, ${w.sky[1]}aa)` }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-lg text-foreground drop-shadow">{w.decor[0]} {wi + 1}. {w.name}</span>
                {locked && <span className="text-xl">🔒</span>}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: LEVELS_PER_WORLD }, (_, li) => {
                  const idx = wi * LEVELS_PER_WORLD + li;
                  const open = idx <= save.unlocked;
                  return (
                    <button
                      key={li}
                      disabled={!open}
                      onClick={() => start(idx)}
                      className={open ? "ggb-candy-btn py-2 text-lg" : "rounded-full bg-muted/60 py-2 text-lg text-muted-foreground"}
                    >
                      {isBossLevel(idx) ? "👑" : li + 1}
                      {open && save.stars[idx] ? <span className="block text-[10px] leading-none">{"★".repeat(save.stars[idx])}</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Modes({ back, start }: { back: () => void; start: (m: Mode, l: number) => void }) {
  const modes: { m: Mode; icon: string; name: string; desc: string }[] = [
    { m: "classic", icon: "🏰", name: "Classic", desc: "60 hand-tuned levels across 15 worlds, with a boss at the end of each." },
    { m: "endless", icon: "♾️", name: "Endless", desc: "Freshly generated formations every wave. How far can you go?" },
    { m: "time", icon: "⏱️", name: "Time Challenge", desc: "120 seconds. Clearing a level adds +20s. Score as much as you can." },
  ];
  return (
    <div className="flex h-full flex-col">
      <Header title="Game Modes" back={back} />
      <div className="space-y-3">
        {modes.map((x) => (
          <button key={x.m} onClick={() => start(x.m, 0)} className="ggb-glass-panel flex w-full items-center gap-4 p-4 text-left active:scale-[0.98]">
            <span className="text-4xl">{x.icon}</span>
            <span>
              <span className="block font-display text-xl text-foreground">{x.name}</span>
              <span className="text-sm text-muted-foreground">{x.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Guide({ back }: { back: () => void }) {
  const bricks = [
    ["💥", "Explosive", "Blows up its neighbours — chain them!"], ["?", "Mystery", "Drops a random item."],
    ["❄", "Ice", "Chills the ball for a moment."], ["🔥", "Fire", "May drop a Fireball."],
    ["◆", "Crystal", "Bonus points and coins."], ["★", "Bonus", "Coin shower."],
    ["▦", "Metal", "Needs four hits."], ["♻", "Regenerating", "Grows back once."],
    ["■", "Stone", "Unbreakable — go around it."], ["✧", "Hidden", "Invisible until hit or blasted."],
  ];
  return (
    <div className="flex h-full flex-col">
      <Header title="Guide" back={back} />
      <div className="flex-1 space-y-4 overflow-y-auto pb-4">
        <div className="ggb-glass-panel p-4 text-sm text-muted-foreground">
          <p><b className="text-foreground">Drag</b> anywhere to move the paddle. <b className="text-foreground">Tap</b> to launch. Knock gnomes off their bricks and <b className="text-foreground">bounce them 3 times</b> on your paddle for a prize. Flowerpots daze your paddle — dodge them!</p>
        </div>
        <div className="ggb-glass-panel p-4 text-sm text-muted-foreground">
          <p><b className="text-gold">🪙 Coins:</b> golden coins tumble out of crystal bricks, bonus bricks, bosses and the Bonus Rain power. <b className="text-foreground">Catch them with your paddle</b> for <b className="text-foreground">+25 points</b> each. The <b className="text-gold">🪙 counter at the top-right</b> counts every coin you catch — and every <b className="text-foreground">25 coins</b> earns you a <b className="text-good">free random power-up</b> on the spot!</p>
        </div>
        {[true, false].map((good) => (
          <div key={String(good)} className="ggb-glass-panel p-3">
            <h3 className={`mb-2 font-display text-xl ${good ? "text-good" : "text-bad"}`}>{good ? "● Helpful (round, green)" : "✸ Harmful (spiky, red)"}</h3>
            <div className="grid grid-cols-1 gap-2">
              {POWERS.filter((p) => p.good === good).map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center text-lg ${good ? "rounded-full bg-good/30" : "rounded-md bg-bad/30"}`}>{p.icon}</span>
                  <span className="text-sm"><b className="text-foreground">{p.name}</b> <span className="text-muted-foreground">— {p.desc}{p.dur ? ` (${p.dur}s)` : ""}</span></span>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="ggb-glass-panel p-3">
          <h3 className="mb-2 font-display text-xl text-secondary">Bricks</h3>
          {bricks.map(([i, n, d]) => (
            <div key={n} className="flex items-center gap-3 py-1 text-sm"><span className="w-6 text-center">{i}</span><b className="text-foreground">{n}</b><span className="text-muted-foreground">{d}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsPanel({ save, onSave, back }: { save: Save; onSave: (s: Save) => void; back?: () => void }) {
  const s = save.settings;
  const set = (patch: Partial<GameSettings>) => {
    const settings = { ...s, ...patch };
    setVolumes(settings.sfx, settings.music);
    onSave({ ...save, settings });
  };
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex h-full flex-col">
      {back && <Header title="Settings" back={back} />}
      <div className="ggb-glass-panel space-y-5 p-4">
        <Slider label="🎵 Music" value={s.music} onChange={(v) => set({ music: v })} />
        <Slider label="🔊 Sound effects" value={s.sfx} onChange={(v) => set({ sfx: v })} />
        <Slider label="👆 Paddle sensitivity" value={s.sensitivity} min={0.5} max={2} onChange={(v) => set({ sensitivity: v })} />
        <div>
          <div className="mb-2 font-display text-foreground">Difficulty</div>
          <div className="grid grid-cols-3 gap-2">
            {(["Relaxed", "Normal", "Hard"] as const).map((n, i) => (
              <button key={n} onClick={() => set({ difficulty: i as 0 | 1 | 2 })} className={s.difficulty === i ? "ggb-candy-btn py-2" : "rounded-full bg-muted py-2 font-display text-muted-foreground"}>{n}</button>
            ))}
          </div>
        </div>
        <Toggle label="📳 Screen shake" value={s.shake} onChange={(v) => set({ shake: v })} />
        <Toggle label="✨ Reduce effects & flashing" value={s.reduced} onChange={(v) => set({ reduced: v })} />
      </div>
      {back && (
        <div className="mt-4 text-center">
          {confirm ? (
            <div className="ggb-glass-panel p-3">
              <p className="mb-2 text-sm">Erase all unlocked levels and best score?</p>
              <div className="flex justify-center gap-2">
                <button className="rounded-full bg-destructive px-4 py-2 font-display text-destructive-foreground" onClick={() => { resetSave(); onSave({ ...DEFAULT_SAVE, settings: s }); setConfirm(false); }}>Erase</button>
                <button className="rounded-full bg-muted px-4 py-2 font-display" onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <button className="text-sm text-muted-foreground underline" onClick={() => setConfirm(true)}>Reset progress</button>
          )}
        </div>
      )}
    </div>
  );
}

function Slider({ label, value, onChange, min = 0, max = 1 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <label className="block">
      <div className="mb-1 flex justify-between font-display text-foreground"><span>{label}</span><span className="text-muted-foreground">{Math.round(((value - min) / (max - min)) * 100)}%</span></div>
      <input type="range" min={min} max={max} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
    </label>
  );
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="flex w-full items-center justify-between font-display text-foreground">
      <span>{label}</span>
      <span className={`flex h-7 w-12 items-center rounded-full p-1 transition ${value ? "bg-primary" : "bg-muted"}`}>
        <span className={`h-5 w-5 rounded-full bg-foreground transition ${value ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

function Credits({ back }: { back: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <Header title="Credits" back={back} />
      <div className="ggb-glass-panel space-y-3 p-4 text-sm text-muted-foreground">
        <p><b className="font-display text-lg text-foreground">Gnome Smash!</b> — an original brick-breaker lovingly inspired by the classic gnome-bouncing arcade games.</p>
        <p>All characters, bricks, levels, music and sound effects are original and generated in your browser.</p>
        <p>Gnomes were not harmed. Much.</p>
      </div>
    </div>
  );
}

function GameView({ mode, level, save, onSave, onQuit, onRestart }: { mode: Mode; level: number; save: Save; onSave: (s: Save) => void; onQuit: () => void; onRestart: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const [paused, setPaused] = useState(false);
  const [ev, setEv] = useState<GameEvent | null>(null);

  useEffect(() => {
    const e = new Engine({
      canvas: canvas.current!, mode, levelIndex: level, settings: saveRef.current.settings, best: saveRef.current.best,
      onEvent: (event) => {
        const s = saveRef.current;
        const next: Save = { ...s, best: Math.max(s.best, event.score) };
        if (event.type === "complete" && mode === "classic") {
          next.unlocked = Math.min(TOTAL_LEVELS - 1, Math.max(s.unlocked, event.levelIndex + 1));
          const stars = e.lives >= 3 ? 3 : e.lives === 2 ? 2 : 1;
          next.stars = { ...s.stars, [event.levelIndex]: Math.max(s.stars[event.levelIndex] ?? 0, stars) };
        }
        onSave(next);
        setEv(event);
      },
    });
    engine.current = e;
    const vis = () => { if (document.hidden) { e.paused = true; setPaused(true); } };
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); e.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { engine.current?.updateSettings(save.settings); }, [save.settings]);

  const togglePause = (p: boolean) => { if (engine.current) engine.current.paused = p; setPaused(p); };
  const last = ev?.levelIndex ?? level;
  const finished = ev?.type === "complete" && mode === "classic" && last >= TOTAL_LEVELS - 1;

  return (
    <div className="flex h-full flex-col items-center justify-center bg-background pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div ref={wrap} className="relative flex h-full w-full touch-none items-center justify-center">
        <canvas ref={canvas} className="block touch-none" />
        <button
          onClick={() => togglePause(true)}
          aria-label="Pause"
          className="absolute right-[max(0.5rem,calc(50%-min(50vw,28.125vh)+0.5rem))] top-1 h-9 w-9 rounded-full bg-muted/80 font-display text-lg text-foreground"
        >
          ❚❚
        </button>
        {paused && !ev && (
          <Overlay>
            <h2 className="ggb-title-text mb-4 text-center text-5xl">Paused</h2>
            <div className="max-h-[50vh] overflow-y-auto"><SettingsPanel save={save} onSave={onSave} /></div>
            <div className="mt-4 grid gap-3">
              <button className="ggb-candy-btn py-3 text-xl" onClick={() => togglePause(false)}>Resume</button>
              <div className="grid grid-cols-2 gap-3">
                <button className="ggb-candy-btn-alt py-3" onClick={onRestart}>Restart</button>
                <button className="ggb-candy-btn-alt py-3" onClick={onQuit}>Menu</button>
              </div>
            </div>
          </Overlay>
        )}
        {ev && (
          <Overlay>
            <div className="text-center">
              <div className="ggb-animate-bob text-6xl">{ev.type === "complete" ? (finished ? "👑" : "🎉") : "🪴"}</div>
              <h2 className="ggb-title-text mt-2 text-5xl">{ev.type === "complete" ? (finished ? "You won!" : "Level clear!") : mode === "time" ? "Time's up!" : "Game over"}</h2>
              {ev.type === "complete" && mode === "classic" && <p className="mt-2 text-3xl text-gold">{"★".repeat(save.stars[ev.levelIndex] ?? 1)}</p>}
              <p className="mt-3 font-display text-2xl text-foreground">Score {ev.score}</p>
              <p className="text-sm text-muted-foreground">Best {save.best}</p>
            </div>
            <div className="mt-6 grid gap-3">
              {ev.type === "complete" && !finished ? (
                <button className="ggb-candy-btn py-3 text-xl" onClick={() => { setEv(null); engine.current?.nextLevel(); }}>Next level ▶</button>
              ) : (
                <button className="ggb-candy-btn py-3 text-xl" onClick={onRestart}>Play again</button>
              )}
              <button className="ggb-candy-btn-alt py-3" onClick={onQuit}>Menu</button>
            </div>
          </Overlay>
        )}
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 p-5 backdrop-blur-sm">
      <div className="ggb-glass-panel w-full max-w-sm p-5">{children}</div>
    </div>
  );
}
