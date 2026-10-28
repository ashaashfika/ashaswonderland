# Adding a game to Asha's Wonderland

Every game on the website comes from one list: `GAMES` in `src/games/registry.ts`.
Cards on the home page and the Games page, and the play page at `/games/<id>`,
are all generated from it. Only add a game once it really works.

## Option A — bring the source code in (recommended)

Best for games built in another Lovable project with the same React setup.

1. Copy the game's own folders (for example its `src/game/` logic and its
   `src/components/...` screens) into this project under
   `src/games/<your-game-id>/`. Don't copy `src/routes`, `__root.tsx`,
   `router.tsx` or `styles.css` from the other project.
2. Fix imports so they point at the new folder. Replace links to the old
   project's pages with buttons that switch screens inside the game.
   If the game brings its own colours, scope them to a wrapper class (see
   `src/games/river-crossing/river.css`) so other games keep theirs.
3. Create `src/games/<your-game-id>/index.tsx` that default-exports a component
   taking `{ onExit }` (see `src/games/bouncy-ball/index.tsx`, or
   `src/games/river-crossing/index.tsx` for a game whose pages became screens). Render the game
   full screen (`fixed inset-0`) and call `onExit()` from a "back" button.
4. Add a thumbnail to `src/assets/games/` and an entry to `GAMES`:

```ts
{
  kind: "component",
  id: "my-game",
  title: "My Game",
  tagline: "One short line",
  description: "Two or three sentences.",
  thumbnail: myGameThumb, // import myGameThumb from "@/assets/games/my-game.jpg"
  tags: ["Puzzle"],
  controls: "Tap to play",
  orientation: "any",
  load: () => import("./my-game"),
},
```

## Option B — embed a published game

For a game that stays in its own project and is already published:

```ts
{
  kind: "embed",
  id: "my-game",
  // ...same card fields as above...
  url: "https://my-game.lovable.app",
},
```

The game page shows it full screen in a frame with a "Back" button. The address
must start with `https://`, and the other site must allow being shown inside
another site (Lovable-published apps do by default).

## Check

Run `bunx vitest run` — `src/test/games-registry.test.ts` checks that ids are
unique and every entry is complete.
