import { createFileRoute } from "@tanstack/react-router";
import { Gamepad2 } from "lucide-react";
import { GameCard } from "@/components/site/GameCard";
import { SiteLayout } from "@/components/site/SiteLayout";
import { GAMES } from "@/games/registry";
import { GameFinder } from "@/components/site/GameFinder";

export const Route = createFileRoute("/games/")({
  head: () => ({
    meta: [
      { title: "Explore Games – Asha's Wonderland" },
      {
        name: "description",
        content:
          "Browse every game in Asha's Wonderland and start playing instantly on your phone, tablet or computer.",
      },
      { property: "og:title", content: "Explore Games – Asha's Wonderland" },
      {
        property: "og:description",
        content: "Every game in Asha's Wonderland, free to play in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesPage,
});

function GamesPage() {
  return (
    <SiteLayout>
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-14">
        <p className="hud-pill mb-3 w-fit">
          <Gamepad2 className="h-4 w-4" /> {GAMES.length} {GAMES.length === 1 ? "game" : "games"} to
          play
        </p>
        <h1 className="text-4xl font-bold sm:text-6xl">
          Explore <span className="wonder-text">Games</span>
        </h1>
        <p className="mt-2 max-w-xl text-lg text-muted-foreground">
          Tap a card to jump in. Every game works on phones, tablets and computers — no download
          needed.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((g, i) => (
            <GameCard key={g.id} game={g} eager={i < 3} />
          ))}
        </div>
        <div className="-mx-4 sm:-mx-6"><GameFinder /></div>
        <p className="mt-10 text-center text-muted-foreground">
          More worlds are on the way — check back soon!
        </p>
      </section>
    </SiteLayout>
  );
}
