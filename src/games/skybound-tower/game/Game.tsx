import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Pause, Play, Coins, Heart, Trophy, Lock, Check, Volume2, Music } from "lucide-react";
import { GameScene } from "./Scene";
import { CHARACTERS, MODES, THEMES, TRAILS } from "./content";
import { ACHIEVEMENTS, applyRun, loadSave, writeSave, defaultSave, type Save } from "./save";
import { createGame, dailyChallenge, POWER_INFO, type GEvent, type Game as GameState, type Input, type Mode, type PowerKind } from "./sim";
import { initAudio, playMusic, setVolumes, sfx, stopMusic } from "./audio";

type Screen = "menu" | "modes" | "chars" | "towers" | "shop" | "ach" | "settings" | "records" | "play" | "over";
interface Hud { floor: number; score: number; combo: number; comboJumps: number; comboT: number; coins: number; lives: number; time: number; pw: [PowerKind, number][]; shield: boolean }
interface Pop { id: number; text: string; big: boolean }

/** The original Skybound Tower app (was the "/" page). `onExit` returns to Asha's Wonderland. */
export default function SkyboundGame({ onExit }: { onExit?: () => void }) {
  const [save, setSave] = useState<Save>(defaultSave);
  const [screen, setScreen] = useState<Screen>("menu");
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const [result, setResult] = useState<{ g: GameState; unlocked: string[]; newBest: boolean } | null>(null);
  const gameRef = useRef<GameState>(createGame("classic", { seed: 7 }));
  const inputRef = useRef<Input>({ left: false, right: false, down: false, jumpPressed: false });
  const popId = useRef(0);
  const saveRef = useRef(save); saveRef.current = save;

  useEffect(() => { setSave(loadSave()); }, []);
  const update = (s: Save) => { setSave(s); writeSave(s); };
  const theme = THEMES.find((t) => t.id === save.tower) ?? THEMES[0]!;
  const char = CHARACTERS.find((c) => c.id === save.char) ?? CHARACTERS[0]!;
  const trail = TRAILS.find((t) => t.id === save.trail) ?? TRAILS[0]!;

  useEffect(() => { setVolumes(save.settings.music, save.settings.sfx); }, [save.settings.music, save.settings.sfx]);

  const start = useCallback((mode: Mode) => {
    initAudio(); sfx.click();
    gameRef.current = createGame(mode, { challenge: mode === "challenge" ? dailyChallenge() : undefined });
    inputRef.current = { left: false, right: false, down: false, jumpPressed: false };
    setPops([]); setPaused(false); setScreen("play");
    playMusic(theme.music);
    update({ ...saveRef.current, lastMode: mode });
  }, [theme]);

  const toMenu = () => { stopMusic(); gameRef.current = createGame("classic", { seed: 7 }); setPaused(false); setScreen("menu"); };

  const onEvent = useCallback((e: GEvent) => {
    const pop = (text: string, big = false) => {
      const id = ++popId.current;
      setPops((p) => [...p.slice(-3), { id, text, big }]);
      setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1300);
    };
    switch (e.t) {
      case "jump": sfx.jump(); break;
      case "hijump": sfx.hijump(); break;
      case "wall": sfx.wall(); if (e.text) pop(e.text); break;
      case "land": sfx.land(); break;
      case "coin": sfx.coin(); break;
      case "power": sfx.power(); pop(e.text ?? ""); break;
      case "break": sfx.brk(); break;
      case "spring": sfx.spring(); if (e.text) pop(e.text); break;
      case "combo": sfx.combo(e.big ?? 0); pop(`${e.text} ${e.big} FLOORS`, true); break;
      case "text": case "life": pop(e.text ?? ""); break;
      case "hurt": sfx.hurt(); break;
      case "shield": sfx.wall(); pop("SHIELD!"); break;
      case "dash": sfx.wall(); break;
      case "over": case "win": {
        stopMusic();
        const g = gameRef.current;
        const r = applyRun(saveRef.current, g);
        update(r.save);
        if (e.t === "win" || r.newBest) sfx.high(); else sfx.over();
        setTimeout(() => { setResult({ g, unlocked: r.unlocked, newBest: r.newBest }); setScreen("over"); }, 700);
      }
    }
  }, []);

  // HUD polling
  useEffect(() => {
    if (screen !== "play") return;
    const id = setInterval(() => {
      const g = gameRef.current;
      setHud({
        floor: g.maxFloor, score: g.score, combo: g.combo.floors, comboJumps: g.combo.jumps, comboT: g.combo.timer,
        coins: g.coinValue, lives: g.lives, time: g.mode === "time" ? g.timeLeft : g.time,
        pw: (Object.entries(g.pw) as [PowerKind, number][]).filter(([k, v]) => v > 0 && k !== "shield" && k !== "life"),
        shield: g.pw.shield > 0,
      });
    }, 100);
    return () => clearInterval(id);
  }, [screen]);

  // Keyboard
  useEffect(() => {
    const set = (e: KeyboardEvent, on: boolean) => {
      const i = inputRef.current;
      const k = e.code;
      if (k === "ArrowLeft" || k === "KeyA") i.left = on;
      else if (k === "ArrowRight" || k === "KeyD") i.right = on;
      else if (k === "ArrowDown" || k === "KeyS") i.down = on;
      else if (k === "Space" || k === "ArrowUp" || k === "KeyW") { if (on && !e.repeat) i.jumpPressed = true; }
      else if (k === "Escape" && on && screen === "play") setPaused((p) => !p);
      else return;
      e.preventDefault();
    };
    const d = (e: KeyboardEvent) => set(e, true), u = (e: KeyboardEvent) => set(e, false);
    window.addEventListener("keydown", d); window.addEventListener("keyup", u);
    return () => { window.removeEventListener("keydown", d); window.removeEventListener("keyup", u); };
  }, [screen]);

  const buy = (kind: "chars" | "towers" | "trails", id: string, price: number) => {
    if (save[kind].includes(id) || save.coins < price) return;
    sfx.coin(); update({ ...save, coins: save.coins - price, [kind]: [...save[kind], id] });
  };

  const running = screen === "play" && !paused;

  return (
    <div className="fixed inset-0 overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0">
        <GameScene gameRef={gameRef} inputRef={inputRef} running={running} theme={theme} char={char} trail={trail} shadows={save.settings.shadows} onEvent={onEvent} />
      </div>

      {screen === "play" && hud && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
            <div className="flex flex-col gap-1.5">
              <div className="sbt-hud-chip text-2xl">Floor {hud.floor}</div>
              <div className="sbt-hud-chip text-sm">Score {hud.score.toLocaleString()}</div>
              <div className="sbt-hud-chip flex items-center gap-1 text-sm text-gold"><Coins className="h-4 w-4" />{hud.coins}</div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <button className="pointer-events-auto sbt-hud-chip p-2" onClick={() => setPaused(true)} aria-label="Pause"><Pause className="h-5 w-5" /></button>
              <div className="sbt-hud-chip flex items-center gap-1 text-sm"><Heart className="h-4 w-4 text-destructive" />{hud.lives}{hud.shield && <span className="ml-1 text-gold">+Shield</span>}</div>
              <div className="sbt-hud-chip text-sm">{gameRef.current.mode === "time" ? `⏱ ${Math.ceil(hud.time)}s` : `${Math.floor(hud.time)}s`}</div>
              {gameRef.current.challenge && <div className="sbt-hud-chip max-w-40 text-right text-xs">{gameRef.current.challenge.label}</div>}
            </div>
          </div>
          {hud.comboJumps > 0 && (
            <div className="pointer-events-none absolute left-3 top-36 w-14">
              <div className="font-display text-center text-3xl text-gold sbt-title-glow">{hud.combo}</div>
              <div className="font-display text-center text-xs">COMBO x{hud.comboJumps}</div>
              <div className="mx-auto mt-1 h-28 w-3 overflow-hidden rounded-full bg-muted">
                <div className="mt-auto w-full rounded-full bg-primary transition-all" style={{ height: `${(hud.comboT / 3) * 100}%`, marginTop: `${(1 - hud.comboT / 3) * 100}%` }} />
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute right-3 top-44 flex flex-col items-end gap-1">
            {hud.pw.map(([k, v]) => (
              <div key={k} className="sbt-hud-chip flex items-center gap-2 text-xs">
                <span className="h-3 w-3 rounded-full" style={{ background: POWER_INFO[k].color }} />{POWER_INFO[k].name} {Math.ceil(v)}s
              </div>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-[30%] flex flex-col items-center gap-2">
            {pops.map((p) => <div key={p.id} className={`sbt-combo-pop text-center ${p.big ? "text-5xl" : "text-2xl"}`}>{p.text}</div>)}
          </div>
          <TouchControls inputRef={inputRef} />
        </>
      )}

      {screen === "play" && paused && (
        <Overlay>
          <h2 className="font-display text-4xl sbt-title-glow">Paused</h2>
          <button className="sbt-btn-game w-full text-xl" onClick={() => setPaused(false)}>Resume</button>
          <button className="sbt-btn-soft w-full" onClick={() => start(gameRef.current.mode)}>Restart</button>
          <button className="sbt-btn-soft w-full" onClick={toMenu}>Main Menu</button>
        </Overlay>
      )}

      {screen === "menu" && (
        <div className="absolute inset-0 flex flex-col items-center justify-end gap-3 bg-gradient-to-t from-background/90 via-background/30 to-transparent p-6 pb-10 sm:justify-center">
          {/* Asha's Wonderland: way back to the games list */}
          {onExit && <button className="sbt-btn-soft absolute left-4 top-[max(1rem,env(safe-area-inset-top))] p-2" onClick={() => { stopMusic(); onExit(); }} aria-label="Back to Asha's Wonderland"><ArrowLeft className="h-5 w-5" /></button>}
          <h1 className="font-display text-center text-6xl leading-none sbt-title-glow sm:text-7xl">SKYBOUND<br />TOWER</h1>
          <p className="mb-2 text-center text-sm text-muted-foreground">Climb. Combo. Never look down.</p>
          <div className="grid w-full max-w-sm grid-cols-2 gap-2.5">
            <button className="sbt-btn-game col-span-2 text-2xl" onClick={() => start("classic")}><Play className="mr-2 inline h-6 w-6" />Play</button>
            <button className="sbt-btn-soft" onClick={() => start(save.lastMode)}>Continue</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("modes")}>Game Modes</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("chars")}>Characters</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("towers")}>Towers</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("shop")}>Shop</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("ach")}>Achievements</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("records")}>Records</button>
            <button className="sbt-btn-soft" onClick={() => setScreen("settings")}>Settings</button>
          </div>
          <div className="sbt-hud-chip mt-1 flex items-center gap-1 text-gold"><Coins className="h-4 w-4" />{save.coins} coins · Best {save.best.classic}</div>
          <p className="hidden text-xs text-muted-foreground sm:block">← → / A D move · Space jump · ↓ fast fall · Esc pause</p>
        </div>
      )}

      {screen === "modes" && (
        <Sheet title="Game Modes" onBack={() => setScreen("menu")}>
          {MODES.map((m) => (
            <button key={m.id} className="sbt-panel flex w-full items-center justify-between p-4 text-left" onClick={() => start(m.id)}>
              <div>
                <div className="font-display text-xl">{m.name}</div>
                <div className="text-sm text-muted-foreground">{m.id === "challenge" ? `Today: ${dailyChallenge().label}` : m.desc}</div>
              </div>
              <div className="text-right text-xs text-muted-foreground">Best<div className="font-display text-lg text-gold">{save.best[m.id]}</div></div>
            </button>
          ))}
        </Sheet>
      )}

      {screen === "chars" && (
        <Sheet title="Characters" onBack={() => setScreen("menu")} coins={save.coins}>
          <div className="grid grid-cols-2 gap-2">
            {CHARACTERS.map((c) => {
              const own = save.chars.includes(c.id);
              return (
                <ItemCard key={c.id} name={c.name} sub={c.id === "hopper" ? "Signature cap" : c.head} swatch={[c.hat, c.shirt, c.pants]} own={own} active={save.char === c.id} price={c.price} canBuy={save.coins >= c.price}
                  onClick={() => own ? update({ ...save, char: c.id }) : buy("chars", c.id, c.price)} />
              );
            })}
          </div>
        </Sheet>
      )}

      {screen === "towers" && (
        <Sheet title="Towers" onBack={() => setScreen("menu")} coins={save.coins}>
          {THEMES.map((t) => {
            const own = save.towers.includes(t.id);
            return (
              <ItemCard key={t.id} wide name={t.name} sub={t.desc} swatch={[t.skyTop, t.platTop, t.accent]} own={own} active={save.tower === t.id} price={t.price} canBuy={save.coins >= t.price}
                onClick={() => own ? update({ ...save, tower: t.id }) : buy("towers", t.id, t.price)} />
            );
          })}
        </Sheet>
      )}

      {screen === "shop" && (
        <Sheet title="Shop · Trails" onBack={() => setScreen("menu")} coins={save.coins}>
          <p className="text-sm text-muted-foreground">Cosmetic jump trails. Earn coins by climbing — nothing costs real money.</p>
          {TRAILS.map((t) => {
            const own = save.trails.includes(t.id);
            return (
              <ItemCard key={t.id} wide name={t.name} sub={own ? "Owned" : "Cosmetic trail"} swatch={t.color === "rainbow" ? ["#ef4444", "#facc15", "#22c55e", "#3b82f6"] : t.color ? [t.color] : ["#64748b"]} own={own} active={save.trail === t.id} price={t.price} canBuy={save.coins >= t.price}
                onClick={() => own ? update({ ...save, trail: t.id }) : buy("trails", t.id, t.price)} />
            );
          })}
        </Sheet>
      )}

      {screen === "ach" && (
        <Sheet title="Achievements" onBack={() => setScreen("menu")}>
          {ACHIEVEMENTS.map((a) => {
            const got = save.ach.includes(a.id);
            return (
              <div key={a.id} className={`sbt-panel flex items-center gap-3 p-3 ${got ? "" : "opacity-60"}`}>
                <Trophy className={`h-7 w-7 ${got ? "text-gold" : "text-muted-foreground"}`} />
                <div><div className="font-display">{a.name}</div><div className="text-xs text-muted-foreground">{a.desc}</div></div>
              </div>
            );
          })}
        </Sheet>
      )}

      {screen === "records" && (
        <Sheet title="Records" onBack={() => setScreen("menu")}>
          <div className="sbt-panel grid grid-cols-2 gap-2 p-4 text-sm">
            <Stat k="Highest floor" v={save.stats.maxFloor} /><Stat k="Best combo" v={save.stats.bestCombo} />
            <Stat k="Total jumps" v={save.stats.jumps} /><Stat k="Coins collected" v={save.stats.coins} />
            <Stat k="Longest run" v={`${save.stats.survival}s`} /><Stat k="Games played" v={save.stats.games} />
            {MODES.map((m) => <Stat key={m.id} k={`Best · ${m.name}`} v={save.best[m.id]} />)}
          </div>
          <h3 className="font-display mt-2 text-xl">Local leaderboard</h3>
          <div className="sbt-panel divide-y divide-border">
            {save.board.length === 0 && <div className="p-4 text-sm text-muted-foreground">No runs yet. Go climb!</div>}
            {save.board.map((b, i) => (
              <div key={i} className="flex items-center justify-between p-3 text-sm">
                <span className="font-display w-6 text-gold">{i + 1}</span>
                <span className="flex-1">{MODES.find((m) => m.id === b.mode)?.name} · floor {b.floor}</span>
                <span className="font-display">{b.score}</span>
              </div>
            ))}
          </div>
        </Sheet>
      )}

      {screen === "settings" && (
        <Sheet title="Settings" onBack={() => setScreen("menu")}>
          <div className="sbt-panel flex flex-col gap-4 p-4">
            <label className="flex items-center gap-3"><Music className="h-5 w-5" /><span className="w-16">Music</span>
              <input type="range" min={0} max={1} step={0.05} value={save.settings.music} className="flex-1 accent-primary" onChange={(e) => update({ ...save, settings: { ...save.settings, music: +e.target.value } })} /></label>
            <label className="flex items-center gap-3"><Volume2 className="h-5 w-5" /><span className="w-16">Sound</span>
              <input type="range" min={0} max={1} step={0.05} value={save.settings.sfx} className="flex-1 accent-primary" onChange={(e) => { initAudio(); update({ ...save, settings: { ...save.settings, sfx: +e.target.value } }); sfx.coin(); }} /></label>
            <label className="flex items-center justify-between"><span>Shadows (turn off for speed)</span>
              <input type="checkbox" className="h-5 w-5 accent-primary" checked={save.settings.shadows} onChange={(e) => update({ ...save, settings: { ...save.settings, shadows: e.target.checked } })} /></label>
            <button className="sbt-btn-soft" onClick={() => { if (confirm("Reset all progress?")) update(defaultSave()); }}>Reset progress</button>
          </div>
        </Sheet>
      )}

      {screen === "over" && result && (
        <Overlay>
          <h2 className="font-display text-4xl sbt-title-glow">{result.g.won ? (result.g.mode === "time" ? "Time's Up!" : "Challenge Complete!") : "Game Over"}</h2>
          {result.newBest && <div className="sbt-combo-pop text-2xl" style={{ animation: "none" }}>NEW HIGH SCORE!</div>}
          <div className="grid w-full grid-cols-2 gap-2 text-sm">
            <Stat k="Score" v={result.g.score} /><Stat k="Highest floor" v={result.g.maxFloor} />
            <Stat k="Best combo" v={result.g.bestCombo} /><Stat k="Coins" v={result.g.coinValue} />
            <Stat k="Jumps" v={result.g.jumps} /><Stat k="Time" v={`${Math.floor(result.g.time)}s`} />
          </div>
          {result.unlocked.length > 0 && <div className="text-center text-sm text-gold">🏆 {result.unlocked.join(", ")}</div>}
          <button className="sbt-btn-game w-full text-xl" onClick={() => start(result.g.mode)}>Restart</button>
          <button className="sbt-btn-soft w-full" onClick={toMenu}>Main Menu</button>
        </Overlay>
      )}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: number | string }) {
  return <div className="rounded-lg bg-muted/60 p-2"><div className="text-xs text-muted-foreground">{k}</div><div className="font-display text-lg">{v}</div></div>;
}
function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 flex items-center justify-center bg-background/50 p-6"><div className="sbt-panel flex w-full max-w-sm flex-col items-center gap-3 p-6">{children}</div></div>;
}
function Sheet({ title, onBack, children, coins }: { title: string; onBack: () => void; children: React.ReactNode; coins?: number }) {
  return (
    <div className="absolute inset-0 flex justify-center bg-background/60 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col gap-3 overflow-y-auto p-4">
        <div className="flex items-center gap-3">
          <button className="sbt-btn-soft p-2" onClick={() => { sfx.click(); onBack(); }} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
          <h2 className="font-display flex-1 text-3xl">{title}</h2>
          {coins !== undefined && <div className="sbt-hud-chip flex items-center gap-1 text-gold"><Coins className="h-4 w-4" />{coins}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}
function ItemCard({ name, sub, swatch, own, active, price, canBuy, onClick, wide }: { name: string; sub: string; swatch: string[]; own: boolean; active: boolean; price: number; canBuy: boolean; onClick: () => void; wide?: boolean }) {
  return (
    <button onClick={onClick} className={`sbt-panel flex ${wide ? "items-center gap-3" : "flex-col gap-2"} p-3 text-left ${active ? "ring-4 ring-primary" : ""}`}>
      <div className="flex shrink-0 overflow-hidden rounded-lg">{swatch.map((c, i) => <span key={i} className="h-10 w-5" style={{ background: c }} />)}</div>
      <div className="min-w-0 flex-1">
        <div className="font-display truncate">{name}</div>
        <div className="line-clamp-2 text-xs capitalize text-muted-foreground">{sub}</div>
      </div>
      <div className="text-sm">
        {active ? <span className="flex items-center gap-1 text-primary"><Check className="h-4 w-4" />Selected</span>
          : own ? <span className="text-muted-foreground">Select</span>
          : <span className={`flex items-center gap-1 ${canBuy ? "text-gold" : "text-muted-foreground"}`}><Lock className="h-3.5 w-3.5" />{price}</span>}
      </div>
    </button>
  );
}

function TouchControls({ inputRef }: { inputRef: React.MutableRefObject<Input> }) {
  const [on, setOn] = useState({ l: false, r: false, j: false });
  const bind = (k: "l" | "r" | "j") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      if (k === "l") inputRef.current.left = true; else if (k === "r") inputRef.current.right = true; else inputRef.current.jumpPressed = true;
      setOn((o) => ({ ...o, [k]: true }));
    },
    onPointerUp: () => { if (k === "l") inputRef.current.left = false; if (k === "r") inputRef.current.right = false; setOn((o) => ({ ...o, [k]: false })); },
    onPointerCancel: () => { if (k === "l") inputRef.current.left = false; if (k === "r") inputRef.current.right = false; setOn((o) => ({ ...o, [k]: false })); },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 pb-8 [@media(pointer:fine)]:hidden">
      <div className="flex gap-3">
        <button aria-label="Left" data-on={on.l ? "1" : "0"} className="sbt-touch-btn flex h-20 w-20 items-center justify-center" {...bind("l")}><ArrowLeft className="h-9 w-9" /></button>
        <button aria-label="Right" data-on={on.r ? "1" : "0"} className="sbt-touch-btn flex h-20 w-20 items-center justify-center" {...bind("r")}><ArrowRight className="h-9 w-9" /></button>
      </div>
      <button aria-label="Jump" data-on={on.j ? "1" : "0"} className="sbt-touch-btn flex h-24 w-24 items-center justify-center" {...bind("j")}><ArrowUp className="h-11 w-11" /></button>
    </div>
  );
}
