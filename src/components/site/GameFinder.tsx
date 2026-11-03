import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Play, Sparkles } from "lucide-react";
import { getGame } from "@/games/registry";
import { recommendGames, type Recommendation } from "@/lib/recommend.functions";

const IDEAS = [
  "Brain-teasing puzzles",
  "Jumping and exploring secret rooms",
  "Fast arcade high scores",
  "Something relaxing and cute",
];

export function GameFinder() {
  const ask = useServerFn(recommendGames);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recs, setRecs] = useState<Recommendation[] | null>(null);

  async function submit(value = text) {
    const v = value.trim();
    if (v.length < 3 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const r = await ask({ data: { preferences: v } });
      if (r.error) setError(r.error);
      setRecs(r.recommendations);
    } catch {
      setError("The game finder couldn't answer just now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <div className="site-card p-5 sm:p-7">
        <p className="hud-pill mb-3 w-fit">
          <Sparkles className="h-4 w-4" /> Game Finder
        </p>
        <h2 className="text-3xl font-bold sm:text-4xl">
          What do you <span className="wonder-text">love to play?</span>
        </h2>
        <p className="mt-1 text-muted-foreground">
          Tell us the kind of games you enjoy and we'll pick the best matches for you.
        </p>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="e.g. I like tricky puzzles and cute animals"
            aria-label="Describe the games you enjoy"
            className="h-12 flex-1 rounded-2xl border-2 border-border bg-background px-4 text-base outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={loading || text.trim().length < 3}
            className="candy-btn candy-accent h-12 px-6 text-lg disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            Find games
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {IDEAS.map((i) => (
            <button
              key={i}
              type="button"
              disabled={loading}
              onClick={() => {
                setText(i);
                void submit(i);
              }}
              className="hud-pill cursor-pointer text-sm"
            >
              {i}
            </button>
          ))}
        </div>
        {error && <p className="mt-4 font-semibold text-destructive">{error}</p>}
        {recs && recs.length > 0 && (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recs.map((r) => {
              const g = getGame(r.gameId);
              if (!g) return null;
              return (
                <li key={g.id} className="flex flex-col overflow-hidden rounded-2xl border-2 border-border bg-background">
                  <img src={g.thumbnail} alt={g.title} className="aspect-[5/3] w-full object-cover" loading="lazy" />
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <h3 className="text-lg font-bold leading-tight">{g.title}</h3>
                    <p className="text-sm text-muted-foreground">{r.reason}</p>
                    <Link
                      to="/games/$gameId"
                      params={{ gameId: g.id }}
                      className="candy-btn candy-accent mt-auto h-11 w-full"
                    >
                      <Play className="h-4 w-4 fill-current" /> Play Now
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
