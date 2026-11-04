import { useState } from "react";
import { GameCard } from "@/components/site/GameCard";
import type { GameEntry } from "@/games/types";

/** The first tag of each game is its category (e.g. "Puzzle"). */
export function FilteredGameGrid({ games }: { games: GameEntry[] }) {
  const categories = ["All", ...Array.from(new Set(games.map((g) => g.tags[0]).filter((t): t is string => Boolean(t))))];
  const [active, setActive] = useState("All");
  const shown = active === "All" ? games : games.filter((g) => g.tags[0] === active);

  return (
    <div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter games">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setActive(c)}
            aria-pressed={active === c}
            className={`nav-pill shrink-0 ${active === c ? "bg-primary text-primary-foreground" : "bg-card/70"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((g, i) => (
          <GameCard key={g.id} game={g} eager={i < 3} />
        ))}
      </div>
    </div>
  );
}
