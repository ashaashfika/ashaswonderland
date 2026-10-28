import type { Kind } from "../game/engine";

/** Strictly faceless characters: only silhouettes, clothing, colors and accessories. */
const TINTS: Record<string, string> = {
  a: "oklch(0.65 0.19 25)",
  b: "oklch(0.6 0.15 240)",
  c: "oklch(0.65 0.16 150)",
  d: "oklch(0.72 0.15 70)",
  mum: "oklch(0.68 0.16 350)",
  dad: "oklch(0.55 0.12 220)",
};
const SKIN = "oklch(0.8 0.07 60)";
const SKIN2 = "oklch(0.62 0.08 50)";

function Person({ body, hat, skin = SKIN, small, extra }: { body: string; hat?: React.ReactNode; skin?: string; small?: boolean; extra?: React.ReactNode }) {
  return (
    <g transform={small ? "translate(10 14) scale(0.7)" : undefined}>
      <ellipse cx="32" cy="61" rx="14" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
      <rect x="24" y="48" width="6" height="12" rx="3" fill="oklch(0.3 0.04 260)" />
      <rect x="34" y="48" width="6" height="12" rx="3" fill="oklch(0.3 0.04 260)" />
      <path d="M18 52 Q18 30 32 29 Q46 30 46 52 Z" fill={body} />
      <rect x="13" y="33" width="6" height="16" rx="3" fill={body} transform="rotate(12 16 33)" />
      <rect x="45" y="33" width="6" height="16" rx="3" fill={body} transform="rotate(-12 48 33)" />
      <circle cx="32" cy="19" r="10" fill={skin} />
      {extra}
      {hat}
    </g>
  );
}

export function CharacterArt({ kind, tint }: { kind: Kind; tint?: string | undefined }) {
  const t = tint ? TINTS[tint] : undefined;
  switch (kind) {
    case "farmer":
      return <Person body="oklch(0.55 0.12 250)" extra={<rect x="22" y="38" width="20" height="12" rx="2" fill="oklch(0.45 0.12 250)" />}
        hat={<><ellipse cx="32" cy="12" rx="17" ry="4" fill="oklch(0.82 0.13 85)" /><path d="M24 12 Q24 3 32 3 Q40 3 40 12Z" fill="oklch(0.78 0.13 85)" /><rect x="24" y="9" width="16" height="2.5" fill="oklch(0.6 0.18 25)" /></>} />;
    case "shepherd":
      return <Person body="oklch(0.6 0.1 120)" skin={SKIN2}
        hat={<path d="M21 17 Q21 5 32 5 Q43 5 43 17 Q32 12 21 17Z" fill="oklch(0.45 0.08 60)" />}
        extra={<path d="M52 60 L52 24 Q52 18 46 18" stroke="oklch(0.45 0.08 60)" strokeWidth="3" fill="none" strokeLinecap="round" />} />;
    case "worker":
      return <Person body="oklch(0.72 0.18 50)" extra={<><rect x="18" y="40" width="28" height="4" fill="oklch(0.95 0.05 100)" /></>}
        hat={<path d="M21 17 Q21 6 32 6 Q43 6 43 17 L46 17 L46 19 L18 19 L18 17Z" fill="oklch(0.85 0.16 95)" />} />;
    case "adult":
      return <Person body={t!} skin={tint === "dad" ? SKIN2 : SKIN}
        hat={tint === "mum" ? <path d="M21 22 Q19 6 32 7 Q45 6 43 22 Q42 12 32 12 Q22 12 21 22Z" fill="oklch(0.4 0.08 40)" /> : <path d="M22 16 Q23 8 32 8 Q41 8 42 16 Q32 11 22 16Z" fill="oklch(0.25 0.03 40)" />} />;
    case "child":
      return <Person small body={t!} hat={tint === "a"
        ? <><path d="M22 18 Q22 8 32 8 Q42 8 42 18 Q32 13 22 18Z" fill="oklch(0.55 0.1 50)" /><circle cx="44" cy="12" r="4" fill="oklch(0.7 0.2 0)" /></>
        : <path d="M22 16 Q22 7 32 7 Q42 7 42 16Z M40 15 L48 15" stroke="oklch(0.6 0.18 140)" strokeWidth="2" fill="oklch(0.6 0.18 140)" />} />;
    case "police":
      return <Person body="oklch(0.38 0.12 260)" skin={SKIN2}
        extra={<path d="M28 37 L32 34 L36 37 L35 42 L29 42Z" fill="oklch(0.85 0.15 90)" />}
        hat={<><path d="M21 14 Q22 4 32 4 Q42 4 43 14Z" fill="oklch(0.3 0.1 260)" /><rect x="20" y="13" width="24" height="3" rx="1.5" fill="oklch(0.2 0.05 260)" /><circle cx="32" cy="9" r="2" fill="oklch(0.85 0.15 90)" /></>} />;
    case "thief":
      return <Person body="oklch(0.95 0 0)" extra={<>{[34, 40, 46].map((y) => <rect key={y} x="18" y={y} width="28" height="3" fill="oklch(0.25 0 0)" />)}<path d="M44 40 Q54 42 52 54 Q44 56 44 48Z" fill="oklch(0.6 0.08 70)" /></>}
        hat={<path d="M21 17 Q21 6 32 6 Q43 6 43 17Z" fill="oklch(0.25 0 0)" />} />;
    case "civilian":
      return <Person body={t!} skin={tint === "b" ? SKIN2 : SKIN}
        hat={tint === "a" ? <path d="M21 22 Q20 7 32 8 Q44 7 43 22 Q40 13 32 13 Q24 13 21 22Z" fill="oklch(0.55 0.15 40)" /> : <><path d="M22 15 Q22 7 32 7 Q42 7 42 15Z" fill="oklch(0.45 0.12 150)" /><rect x="34" y="13" width="12" height="3" rx="1.5" fill="oklch(0.45 0.12 150)" /></>} />;
    case "explorer":
      return <Person body={t!} extra={<rect x="36" y="32" width="9" height="14" rx="2" fill="oklch(0.55 0.08 70)" />}
        hat={<><ellipse cx="32" cy="13" rx="15" ry="3.5" fill="oklch(0.75 0.08 85)" /><path d="M24 13 Q24 4 32 4 Q40 4 40 13Z" fill="oklch(0.72 0.08 85)" /><rect x="24" y="10" width="16" height="2" fill={t} /></>} />;
    case "traveler":
      return <Person body={t!} hat={<path d="M20 22 Q18 4 32 5 Q46 4 44 22 Q42 12 32 11 Q22 12 20 22Z" fill={t} opacity="0.8" />}
        extra={<path d="M18 52 Q14 40 20 32 L24 52Z" fill="oklch(0 0 0 / 0.15)" />} />;
    case "wizard":
      return <Person body="oklch(0.42 0.13 280)"
        extra={<><path d="M26 22 Q32 40 38 22Z" fill="oklch(0.95 0.01 90)" /><path d="M52 60 L50 28" stroke="oklch(0.5 0.08 60)" strokeWidth="3" strokeLinecap="round" /><circle cx="50" cy="26" r="4" fill="oklch(0.85 0.15 200)" className="animate-twinkle" /></>}
        hat={<><path d="M19 14 L32 -8 L45 14Z" fill="oklch(0.42 0.13 280)" /><ellipse cx="32" cy="14" rx="15" ry="3" fill="oklch(0.36 0.13 280)" /><path d="M31 2 l1.5 3 3 .5 -2.2 2 .6 3 -2.9 -1.5 -2.9 1.5 .6 -3 -2.2 -2 3 -.5z" fill="oklch(0.9 0.15 95)" /></>} />;
    case "fairy":
      return <Person small body="oklch(0.78 0.13 350)"
        extra={<><ellipse cx="14" cy="34" rx="10" ry="14" fill="oklch(0.9 0.08 200 / 0.75)" className="animate-flutter origin-right" /><ellipse cx="50" cy="34" rx="10" ry="14" fill="oklch(0.9 0.08 200 / 0.75)" className="animate-flutter origin-left" /></>}
        hat={<><path d="M22 20 Q20 7 32 8 Q44 7 42 20 Q38 12 32 12 Q26 12 22 20Z" fill="oklch(0.85 0.12 90)" /><path d="M27 8 L29 3 L32 7 L35 3 L37 8Z" fill="oklch(0.88 0.16 90)" /></>} />;
    case "fox":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="18" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M44 46 Q62 40 58 24 Q56 34 44 38Z" fill="oklch(0.68 0.18 45)" className="animate-wag origin-left" />
          <path d="M57 26 Q58 30 54 33 Q56 28 57 26Z" fill="oklch(0.97 0 0)" />
          <ellipse cx="34" cy="44" rx="15" ry="10" fill="oklch(0.68 0.18 45)" />
          <rect x="24" y="50" width="4" height="10" rx="2" fill="oklch(0.3 0.03 40)" /><rect x="38" y="50" width="4" height="10" rx="2" fill="oklch(0.3 0.03 40)" />
          <path d="M8 30 Q14 20 24 24 Q26 34 18 36 Q10 36 8 30Z" fill="oklch(0.68 0.18 45)" />
          <path d="M14 23 L16 12 L21 22Z M20 22 L25 13 L26 25Z" fill="oklch(0.6 0.18 40)" />
          <path d="M8 30 Q12 36 18 36 Q12 33 8 30Z" fill="oklch(0.97 0 0)" />
        </g>
      );
    case "wolf":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="19" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M46 44 Q62 44 60 30 Q56 38 46 38Z" fill="oklch(0.5 0.02 250)" className="animate-wag origin-left" />
          <ellipse cx="34" cy="43" rx="16" ry="10" fill="oklch(0.55 0.02 250)" />
          <rect x="22" y="49" width="5" height="11" rx="2" fill="oklch(0.42 0.02 250)" /><rect x="40" y="49" width="5" height="11" rx="2" fill="oklch(0.42 0.02 250)" />
          <path d="M6 30 Q12 18 24 22 Q28 34 18 37 Q8 37 6 30Z" fill="oklch(0.6 0.02 250)" />
          <path d="M13 21 L15 9 L20 20Z M19 20 L24 10 L25 23Z" fill="oklch(0.45 0.02 250)" />
        </g>
      );
    case "dog":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="18" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M46 40 Q56 30 54 22" stroke="oklch(0.55 0.1 60)" strokeWidth="5" fill="none" strokeLinecap="round" className="animate-wag origin-left" />
          <ellipse cx="34" cy="43" rx="15" ry="10" fill="oklch(0.62 0.1 60)" />
          <ellipse cx="38" cy="40" rx="6" ry="5" fill="oklch(0.92 0.03 80)" />
          <rect x="23" y="49" width="5" height="11" rx="2.5" fill="oklch(0.55 0.1 60)" /><rect x="40" y="49" width="5" height="11" rx="2.5" fill="oklch(0.55 0.1 60)" />
          <circle cx="17" cy="28" r="11" fill="oklch(0.62 0.1 60)" />
          <path d="M8 22 Q4 34 10 38 Q14 30 12 22Z" fill="oklch(0.42 0.08 50)" />
          <rect x="11" y="36" width="14" height="3" rx="1.5" fill="oklch(0.6 0.2 25)" />
        </g>
      );
    case "cat":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="16" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M44 50 Q58 50 54 34 Q52 28 56 26" stroke="oklch(0.35 0.02 260)" strokeWidth="4" fill="none" strokeLinecap="round" className="animate-wag origin-left" />
          <path d="M20 58 Q18 36 32 34 Q46 36 44 58Z" fill="oklch(0.38 0.02 260)" />
          <circle cx="32" cy="24" r="11" fill="oklch(0.38 0.02 260)" />
          <path d="M22 18 L22 7 L30 15Z M42 18 L42 7 L34 15Z" fill="oklch(0.38 0.02 260)" />
          <path d="M23.5 15 L23.5 10 L27 14Z M40.5 15 L40.5 10 L37 14Z" fill="oklch(0.75 0.1 0)" />
        </g>
      );
    case "rabbit":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="15" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <ellipse cx="34" cy="48" rx="13" ry="11" fill="oklch(0.93 0.01 80)" />
          <circle cx="47" cy="50" r="4" fill="oklch(0.99 0 0)" />
          <circle cx="27" cy="32" r="9" fill="oklch(0.93 0.01 80)" />
          <g className="animate-ears origin-bottom">
            <ellipse cx="23" cy="15" rx="3.5" ry="11" fill="oklch(0.93 0.01 80)" transform="rotate(-10 23 15)" />
            <ellipse cx="31" cy="14" rx="3.5" ry="11" fill="oklch(0.93 0.01 80)" transform="rotate(10 31 14)" />
            <ellipse cx="31" cy="14" rx="1.5" ry="8" fill="oklch(0.85 0.07 0)" transform="rotate(10 31 14)" />
          </g>
        </g>
      );
    case "bird":
      return (
        <g transform="translate(6 10) scale(0.82)">
          <ellipse cx="32" cy="61" rx="12" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M46 40 L60 34 L58 46Z" fill="oklch(0.55 0.15 230)" />
          <ellipse cx="34" cy="42" rx="14" ry="12" fill="oklch(0.68 0.15 220)" />
          <ellipse cx="36" cy="44" rx="8" ry="6" fill="oklch(0.88 0.12 90)" />
          <path d="M30 38 Q42 32 48 42 Q38 46 30 38Z" fill="oklch(0.55 0.15 230)" className="animate-flutter origin-left" />
          <circle cx="24" cy="30" r="9" fill="oklch(0.68 0.15 220)" />
          <path d="M28 54 L28 60 M36 54 L36 60" stroke="oklch(0.6 0.12 60)" strokeWidth="2" />
        </g>
      );
    case "chicken":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="14" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M44 38 Q56 28 52 44Z" fill="oklch(0.95 0.01 90)" />
          <path d="M18 44 Q18 30 30 28 Q46 30 46 46 Q44 56 32 56 Q20 56 18 44Z" fill="oklch(0.97 0.01 90)" />
          <circle cx="24" cy="24" r="9" fill="oklch(0.97 0.01 90)" />
          <path d="M18 17 Q20 11 23 15 Q25 10 28 15 Q31 12 30 18Z" fill="oklch(0.6 0.22 25)" />
          <path d="M30 40 Q40 36 42 46 Q34 48 30 40Z" fill="oklch(0.9 0.02 90)" className="animate-flutter origin-left" />
          <path d="M28 56 L28 61 M36 56 L36 61" stroke="oklch(0.75 0.15 70)" strokeWidth="2.5" />
        </g>
      );
    case "sheep":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="18" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <rect x="24" y="48" width="4" height="12" rx="2" fill="oklch(0.25 0.01 0)" /><rect x="40" y="48" width="4" height="12" rx="2" fill="oklch(0.25 0.01 0)" />
          {[[26, 38], [36, 34], [44, 40], [34, 46], [24, 46], [44, 48]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="oklch(0.97 0.01 90)" />)}
          <ellipse cx="14" cy="34" rx="7" ry="9" fill="oklch(0.25 0.01 0)" />
          <ellipse cx="9" cy="28" rx="4" ry="2" fill="oklch(0.25 0.01 0)" transform="rotate(-30 9 28)" />
          <circle cx="18" cy="26" r="5" fill="oklch(0.97 0.01 90)" />
        </g>
      );
    case "grass":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="14" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          {[-24, -12, 0, 12, 24].map((r, i) => <path key={i} d="M32 58 Q30 30 32 10" stroke={`oklch(${0.6 + i * 0.04} 0.17 135)`} strokeWidth="5" fill="none" strokeLinecap="round" transform={`rotate(${r} 32 58)`} />)}
          <rect x="22" y="44" width="20" height="5" rx="2" fill="oklch(0.6 0.15 40)" />
        </g>
      );
    case "grain":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="16" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M16 58 Q12 34 22 24 L42 24 Q52 34 48 58Z" fill="oklch(0.78 0.08 75)" />
          <path d="M22 24 Q20 16 26 14 L38 14 Q44 16 42 24Z" fill="oklch(0.72 0.08 75)" />
          <rect x="21" y="22" width="22" height="4" rx="2" fill="oklch(0.5 0.08 50)" />
          {[0, 1, 2].map((i) => <path key={i} d={`M${26 + i * 6} 14 Q${27 + i * 6} 6 ${28 + i * 6} 4`} stroke="oklch(0.82 0.15 85)" strokeWidth="2" fill="none" />)}
          <path d="M26 40 L38 40 M28 46 L36 46" stroke="oklch(0.65 0.08 70)" strokeWidth="2" />
        </g>
      );
    case "carrots":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="18" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          {[20, 28, 36, 44].map((x, i) => <g key={i}><path d={`M${x} 34 L${x + 3} 12 L${x + 6} 34Z`} fill="oklch(0.72 0.18 50)" /><path d={`M${x + 3} 13 L${x} 5 M${x + 3} 13 L${x + 6} 5`} stroke="oklch(0.6 0.17 140)" strokeWidth="2.5" strokeLinecap="round" /></g>)}
          <path d="M12 32 L52 32 L46 58 L18 58Z" fill="oklch(0.62 0.1 60)" />
          {[38, 44, 50].map((y) => <path key={y} d={`M14 ${y} L50 ${y}`} stroke="oklch(0.5 0.08 55)" strokeWidth="2" />)}
        </g>
      );
    case "crate":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="18" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <rect x="12" y="24" width="40" height="34" rx="3" fill="oklch(0.62 0.1 60)" />
          <path d="M12 24 L52 58 M52 24 L12 58" stroke="oklch(0.5 0.09 55)" strokeWidth="4" />
          <rect x="12" y="24" width="40" height="34" rx="3" fill="none" stroke="oklch(0.45 0.08 55)" strokeWidth="3" />
          <rect x="24" y="16" width="16" height="10" rx="2" fill={t} />
        </g>
      );
    case "dragon":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="20" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M46 46 Q62 52 60 36 Q58 44 48 40Z" fill="oklch(0.6 0.16 150)" className="animate-wag origin-left" />
          <path d="M28 34 Q20 10 40 14 Q36 24 36 34Z" fill="oklch(0.72 0.14 170)" className="animate-flutter origin-bottom" />
          <ellipse cx="34" cy="44" rx="15" ry="11" fill="oklch(0.6 0.16 150)" />
          <ellipse cx="32" cy="48" rx="8" ry="6" fill="oklch(0.85 0.12 110)" />
          <rect x="22" y="50" width="5" height="10" rx="2.5" fill="oklch(0.5 0.15 150)" /><rect x="40" y="50" width="5" height="10" rx="2.5" fill="oklch(0.5 0.15 150)" />
          <path d="M8 28 Q12 18 22 22 Q24 32 16 34 Q8 34 8 28Z" fill="oklch(0.6 0.16 150)" />
          <path d="M14 20 L12 12 L18 19Z M20 20 L22 12 L23 22Z" fill="oklch(0.85 0.14 90)" />
          {[30, 36, 42].map((x) => <path key={x} d={`M${x} 34 L${x + 2} 29 L${x + 4} 34Z`} fill="oklch(0.85 0.14 90)" />)}
        </g>
      );
    case "unicorn":
      return (
        <g>
          <ellipse cx="32" cy="61" rx="19" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <path d="M46 40 Q60 40 56 56" stroke="oklch(0.75 0.15 330)" strokeWidth="5" fill="none" strokeLinecap="round" className="animate-wag origin-left" />
          <ellipse cx="34" cy="42" rx="15" ry="10" fill="oklch(0.98 0.01 300)" />
          {[22, 28, 38, 44].map((x) => <rect key={x} x={x} y="48" width="4" height="12" rx="2" fill="oklch(0.95 0.01 300)" />)}
          <path d="M20 40 Q16 26 18 20 L26 22 Q24 32 28 38Z" fill="oklch(0.98 0.01 300)" />
          <ellipse cx="17" cy="20" rx="9" ry="6" fill="oklch(0.98 0.01 300)" transform="rotate(-20 17 20)" />
          <path d="M18 14 L24 1 L22 15Z" fill="oklch(0.88 0.14 85)" />
          <path d="M22 16 Q30 18 28 36 Q24 28 22 16Z" fill="oklch(0.72 0.15 300)" />
          <path d="M24 18 Q32 22 30 32" stroke="oklch(0.8 0.13 200)" strokeWidth="2" fill="none" />
        </g>
      );
    case "key":
      return (
        <g className="animate-twinkle-slow">
          <ellipse cx="32" cy="61" rx="12" ry="2.5" fill="oklch(0 0 0 / 0.18)" />
          <circle cx="32" cy="20" r="11" fill="none" stroke="oklch(0.82 0.16 85)" strokeWidth="6" />
          <rect x="29" y="30" width="6" height="26" rx="2" fill="oklch(0.82 0.16 85)" />
          <rect x="35" y="44" width="8" height="4" fill="oklch(0.82 0.16 85)" /><rect x="35" y="51" width="6" height="4" fill="oklch(0.82 0.16 85)" />
          <circle cx="28" cy="16" r="2" fill="oklch(1 0 0 / 0.8)" />
        </g>
      );
  }
}

export function Character({ kind, tint, className }: { kind: Kind; tint?: string | undefined; className?: string }) {
  return (
    <svg viewBox="-4 -10 72 74" className={className} aria-hidden="true">
      <CharacterArt kind={kind} tint={tint} />
    </svg>
  );
}
