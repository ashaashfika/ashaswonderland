import { createFileRoute } from "@tanstack/react-router";
import { GameApp } from "@/components/game/GameApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bouncy Ball – Greenfield Adventure | Free Browser Game" },
      {
        name: "description",
        content:
          "Roll, bounce and jump a red ball through five colourful levels. Free to play on any phone, tablet or computer browser — no download needed.",
      },
      { property: "og:title", content: "Bouncy Ball – Greenfield Adventure" },
      {
        property: "og:description",
        content:
          "A cheerful platform adventure for everyone. Play free in your mobile or desktop browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <GameApp />;
}
