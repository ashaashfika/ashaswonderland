import type { Theme } from "../game/engine";

function Tree({ x, s = 1, kind = "round" }: { x: string; s?: number; kind?: "round" | "pine" | "palm" | "candy" }) {
  return (
    <svg viewBox="0 0 40 60" className="absolute bottom-[42%] animate-sway" style={{ left: x, width: 34 * s, animationDelay: `${s}s` }} aria-hidden>
      <rect x="17" y="34" width="6" height="26" rx="2" fill="var(--wood-dark)" />
      {kind === "pine" && <path d="M20 2 L36 40 L4 40Z" fill="var(--grass-dark)" />}
      {kind === "round" && <><circle cx="20" cy="22" r="16" fill="var(--grass-dark)" /><circle cx="13" cy="18" r="6" fill="oklch(1 0 0 / 0.12)" /></>}
      {kind === "palm" && <path d="M20 30 Q4 18 2 26 M20 30 Q36 18 38 26 M20 30 Q10 8 4 12 M20 30 Q30 8 36 12" stroke="var(--grass-dark)" strokeWidth="5" fill="none" strokeLinecap="round" />}
      {kind === "candy" && <><circle cx="20" cy="22" r="16" fill="oklch(0.82 0.12 350)" /><circle cx="14" cy="17" r="5" fill="oklch(1 0 0 / 0.35)" /></>}
    </svg>
  );
}

function Flower({ x, y, c }: { x: string; y: string; c: string | undefined }) {
  return (
    <svg viewBox="0 0 10 14" className="absolute w-3 animate-sway" style={{ left: x, top: y }} aria-hidden>
      <path d="M5 14 L5 6" stroke="var(--grass-dark)" strokeWidth="1.2" />
      {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="5" cy="3" rx="1.6" ry="2.4" fill={c} transform={`rotate(${r} 5 5)`} />)}
      <circle cx="5" cy="5" r="1.4" fill="var(--sun)" />
    </svg>
  );
}

function Rock({ x, y }: { x: string; y: string }) {
  return <div className="absolute h-3 w-5 rounded-[50%] bg-muted-foreground/40 shadow-[inset_-2px_-2px_0_oklch(0_0_0/0.15)]" style={{ left: x, top: y }} aria-hidden />;
}

export function BankDecor({ theme, side }: { theme: Theme; side: "L" | "R" }) {
  const treeKind = theme === "hills" || theme === "night" ? "pine" : theme === "jungle" ? "palm" : theme === "wonder" ? "candy" : "round";
  const flowers = theme === "wonder" ? ["oklch(0.8 0.15 330)", "oklch(0.85 0.12 200)", "oklch(0.9 0.14 95)"] : ["oklch(0.75 0.2 25)", "oklch(0.95 0.02 90)", "oklch(0.85 0.15 90)"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {side === "L" ? (
        <>
          <Flower x="6%" y="70%" c={flowers[0]} /><Flower x="88%" y="62%" c={flowers[1]} /><Flower x="50%" y="84%" c={flowers[2]} />
          <Rock x="78%" y="82%" /><Rock x="20%" y="88%" />
        </>
      ) : (
        <>
          <Flower x="10%" y="20%" c={flowers[1]} /><Flower x="82%" y="30%" c={flowers[0]} /><Flower x="40%" y="78%" c={flowers[2]} />
          <Rock x="70%" y="12%" /><Rock x="4%" y="60%" />
          <Tree x="2%" s={0.9} kind={treeKind} /><Tree x="86%" s={1.1} kind={treeKind} />
        </>
      )}
    </div>
  );
}

export function Sky({ theme }: { theme: Theme }) {
  const night = theme === "night";
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-sky-scene" aria-hidden>
      <div className={`absolute right-[10%] top-[18%] h-10 w-10 rounded-full bg-sun ${night ? "shadow-[0_0_30px_8px_oklch(0.95_0.04_95/0.5)]" : "shadow-[0_0_40px_10px_oklch(0.95_0.15_90/0.6)]"}`}>
        {night && <div className="absolute -right-1 -top-1 h-9 w-9 rounded-full bg-sky" />}
      </div>
      {night
        ? Array.from({ length: 22 }, (_, i) => (
            <div key={i} className="absolute h-1 w-1 rounded-full bg-sun animate-sparkle" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 80}%`, animationDelay: `${(i % 7) * 0.3}s` }} />
          ))
        : [0, 1].map((i) => (
            <div key={i} className="absolute animate-drift" style={{ top: `${20 + i * 30}%`, animationDelay: `${-i * 28}s`, animationDuration: `${50 + i * 20}s` }}>
              <div className="relative h-5 w-16 rounded-full bg-card/80"><div className="absolute -top-3 left-4 h-7 w-7 rounded-full bg-card/80" /></div>
            </div>
          ))}
      <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute bottom-0 h-1/2 w-full">
        <path d="M0 60 L0 30 Q60 0 120 26 Q180 8 240 28 Q320 2 400 24 L400 60Z" fill="var(--grass-dark)" opacity="0.55" />
      </svg>
      {theme === "wonder" && (
        <svg viewBox="0 0 60 50" className="absolute bottom-[30%] left-[40%] w-16" aria-hidden>
          <rect x="10" y="20" width="40" height="30" fill="oklch(0.92 0.05 330)" />
          <path d="M8 22 L16 4 L24 22Z M36 22 L44 4 L52 22Z M22 20 L30 0 L38 20Z" fill="oklch(0.65 0.15 300)" />
          <rect x="26" y="34" width="8" height="16" rx="4" fill="oklch(0.65 0.15 300)" />
        </svg>
      )}
      {theme === "town" && (
        <div className="absolute bottom-[25%] left-[28%] flex items-end gap-1 opacity-70">
          {[24, 34, 20, 30].map((h, i) => <div key={i} className="w-6 rounded-t-sm bg-card" style={{ height: h }} />)}
        </div>
      )}
      {theme === "sunset" && <div className="absolute bottom-[8%] left-[18%] h-2 w-24 -rotate-6 rounded bg-wood-dark/70" title="broken bridge" />}
    </div>
  );
}
