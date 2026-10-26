import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Gamepad2 } from "lucide-react";
import { Suspense } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { getGame, getGameComponent, isValidEmbedUrl } from "@/games/registry";
import type { GameEntry } from "@/games/types";

export const Route = createFileRoute("/games/$gameId")({
  loader: ({ params }) => {
    const game = getGame(params.gameId);
    if (!game) throw notFound();
    // Only plain data goes through the loader (game code is loaded by the component).
    return { id: game.id, title: game.title, description: game.description };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData ? `${loaderData.title} – Asha's Wonderland` : "Game – Asha's Wonderland",
      },
      {
        name: "description",
        content: loaderData?.description ?? "Play free games in Asha's Wonderland.",
      },
      {
        property: "og:title",
        content: loaderData ? `${loaderData.title} – Asha's Wonderland` : "Asha's Wonderland",
      },
      {
        property: "og:description",
        content: loaderData?.description ?? "Play free games in Asha's Wonderland.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      // Games need the whole screen: stop pinch-zoom from fighting the touch controls.
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
    ],
  }),
  component: PlayPage,
  notFoundComponent: GameNotFound,
});

function PlayPage() {
  const { id } = Route.useLoaderData();
  const game = getGame(id);
  const navigate = useNavigate();
  if (!game) return <GameNotFound />;
  const exit = () => navigate({ to: "/games" });
  return <GameHost game={game} onExit={exit} />;
}

function GameHost({ game, onExit }: { game: GameEntry; onExit: () => void }) {
  if (game.kind === "embed") {
    if (!isValidEmbedUrl(game.url)) return <GameNotFound />;
    return (
      <div className="fixed inset-0 bg-foreground">
        <iframe
          src={game.url}
          title={game.title}
          className="h-full w-full border-0"
          allow="autoplay; fullscreen; gamepad; accelerometer; gyroscope"
          allowFullScreen
        />
        <button
          className="candy-btn candy-sun fixed left-3 top-3 h-10 px-4 text-sm"
          onClick={onExit}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      </div>
    );
  }
  const Game = getGameComponent(game);
  return (
    <Suspense fallback={<Loading title={game.title} />}>
      <Game onExit={onExit} />
    </Suspense>
  );
}

function Loading({ title }: { title: string }) {
  return (
    <div className="site-bg fixed inset-0 flex flex-col items-center justify-center gap-4">
      <div className="ball-css h-16 w-16 animate-bounce-ball" aria-hidden />
      <p className="font-display text-xl font-semibold">Loading {title}…</p>
    </div>
  );
}

function GameNotFound() {
  return (
    <SiteLayout>
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
        <Gamepad2 className="h-14 w-14 text-candy" />
        <h1 className="text-4xl font-bold">Game not found</h1>
        <p className="text-muted-foreground">
          This game isn't in Asha's Wonderland (yet). Pick another one to play!
        </p>
        <Link to="/games" className="candy-btn candy-pink h-12 px-6">
          Explore Games
        </Link>
      </div>
    </SiteLayout>
  );
}
