import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import type { GameEntry } from "@/games/types";

export function GameCard({ game, eager = false }: { game: GameEntry; eager?: boolean }) {
  return (
    <article className="site-card flex flex-col overflow-hidden">
      <Link
        to="/games/$gameId"
        params={{ gameId: game.id }}
        className="relative block aspect-[5/3] overflow-hidden"
        tabIndex={-1}
        aria-hidden
      >
        <img
          src={game.thumbnail}
          alt=""
          width={960}
          height={576}
          loading={eager ? "eager" : "lazy"}
          className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {game.tags.map((t) => (
            <span key={t} className="hud-pill py-0.5 text-xs">
              {t}
            </span>
          ))}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-xl font-bold leading-tight sm:text-2xl">{game.title}</h3>
        <p className="font-display font-semibold text-candy-shade">{game.tagline}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">{game.description}</p>
        <div className="mt-auto pt-3">
          <Link
            to="/games/$gameId"
            params={{ gameId: game.id }}
            className="candy-btn candy-accent h-12 w-full text-lg"
          >
            <Play className="h-5 w-5 fill-current" /> Play Now
          </Link>
        </div>
      </div>
    </article>
  );
}
