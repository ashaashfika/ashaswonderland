import { Link, createFileRoute } from "@tanstack/react-router";
import { Gamepad2, Heart, Smartphone, Sparkles } from "lucide-react";
import heroImg from "@/assets/wonderland-hero.jpg";
import { GameCard } from "@/components/site/GameCard";
import { SiteLayout } from "@/components/site/SiteLayout";
import { GAMES } from "@/games/registry";
import { GameFinder } from "@/components/site/GameFinder";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Asha's Wonderland – Free Games for Everyone" },
      {
        name: "description",
        content:
          "Asha's Wonderland is a colourful home for free, cheerful games you can play right in your phone or computer browser. No downloads needed.",
      },
      { property: "og:title", content: "Asha's Wonderland – Free Games for Everyone" },
      {
        property: "og:description",
        content: "Colourful, cheerful games for all ages. Play free in your browser on any device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const PERKS = [
  { icon: Heart, title: "Free for everyone", text: "No sign-up, no payments — just play." },
  {
    icon: Smartphone,
    title: "Phone or computer",
    text: "Touch buttons on phones, keyboard on computers.",
  },
  {
    icon: Sparkles,
    title: "Made with care",
    text: "Bright worlds and friendly challenges for all ages.",
  },
];

function HomePage() {
  const featured = GAMES.slice(0, 3);
  return (
    <SiteLayout>
      <section className="relative overflow-hidden">
        <img
          src={heroImg}
          alt=""
          width={1600}
          height={907}
          className="absolute inset-0 h-full w-full object-cover object-[70%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-card/90 via-card/55 to-transparent max-sm:bg-card/60" />
        <div className="relative mx-auto flex min-h-[70vh] max-w-6xl flex-col justify-center gap-5 px-4 py-16 sm:px-6">
          <p className="hud-pill w-fit animate-pop-in">
            <Sparkles className="h-4 w-4" /> Welcome, explorer!
          </p>
          <h1 className="max-w-2xl animate-pop-in text-5xl font-bold leading-[0.95] sm:text-7xl">
            <span className="wonder-text">Asha's</span>
            <br />
            <span className="text-foreground">Wonderland</span>
          </h1>
          <p className="max-w-lg text-lg font-semibold text-foreground sm:text-xl">
            A magical playground of cheerful games. Pick a world, press play and have fun — right in
            your browser.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link to="/games" className="candy-btn candy-pink h-14 px-8 text-xl">
              <Gamepad2 className="h-6 w-6" /> Explore Games
            </Link>
            {featured[0] && (
              <Link
                to="/games/$gameId"
                params={{ gameId: featured[0].id }}
                className="candy-btn candy-primary h-14 px-6 text-lg"
              >
                Play {featured[0].title.split(" –")[0]}
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Featured games</h2>
            <p className="text-muted-foreground">Ready to play now.</p>
          </div>
          <Link to="/games" className="nav-pill bg-card/70">
            See all games →
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((g, i) => (
            <GameCard key={g.id} game={g} eager={i === 0} />
          ))}
        </div>
      </section>

      <GameFinder />

      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {PERKS.map((p) => (
            <div key={p.title} className="site-card flex items-start gap-3 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                <p.icon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-lg font-semibold">{p.title}</h3>
                <p className="text-sm text-muted-foreground">{p.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
