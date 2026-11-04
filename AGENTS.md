<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Bouncy Ball lives in `src/game/` as plain TypeScript (engine, renderer, levels, audio, rules) with no React imports; React in `src/components/game/` only handles menus, HUD and touch controls. Why: keeps the 60fps canvas loop free of React re-renders.
- Pure game rules (lives, egg requirement, unlocking, transformations) live in `src/game/rules.ts` and are covered by `src/test/game-rules.test.ts`. Why: rules stay testable without a canvas.
- Levels are data built with the `LevelBuilder` in `src/game/levels.ts`; add new levels there and append to `LEVELS`. Only the last level is built with `build(true)` (finale). Obstacles beyond the originals (cracked `breakables`, fake-wall `secrets`, `gates` + `buttons`, `rockfalls`, `belt` floors) are optional level data the engine handles generically, and every level from 6 on must pass `src/test/new-levels.test.ts` (support, buried items, spring/exit simulations). Why: one place to extend content, and layouts stay provably playable.
- All audio is synthesized with the Web Audio API in `src/game/audio.ts`, unlocked on the first user gesture. Why: no paid or licensed audio files, and mobile autoplay rules.
- Characters and creatures must never be drawn with faces; canvas art colours live in `src/game/render.ts`, UI colours in `src/styles.css` tokens.
- Bouncy Ball progress and settings are stored in localStorage (`src/game/storage.ts`).
- The website lists games only from `GAMES` in `src/games/registry.ts`; each game plays at `/games/$gameId` either as a lazily imported source component (`kind: "component"`, code under `src/games/<id>/`) or an https iframe (`kind: "embed"`). Why: one place to add games without touching pages. Never list a game that isn't actually connected. Guide: `src/games/README.md`.
- Games must not change page-wide styles directly; a mounted game adds the `game-lock` class on `<html>` to block scrolling/zoom and removes it on unmount. Why: the website pages must keep scrolling.
- The global leaderboard uses nickname-only players: each device keeps a random private key (`src/game/leaderboard-identity.ts`), the server stores only its hash in `leaderboard_players` (no public access), and best scores live in `leaderboard_scores` (public read, keyed by `game_id` + `level_id`). All writes go through `submitScores` in `src/lib/leaderboard.functions.ts`, which rejects impossible results using `src/game/leaderboard-rules.ts`. Nicknames are unique per player ignoring case (`sameNickname`, plus a unique index), and the public "All players" list comes from the `get_leaderboard_players` database function, which never returns key hashes. The Bouncy Ball engine ignores key presses aimed at text inputs. Why: no sign-in needed, nobody can change someone else's nickname or scores, and every saved name can be found.
- River Crossing Quest is kept whole in `src/games/river-crossing/` (its own `game/`, `components/`, `assets/`); its styles live in `river.css` there, imported once from `src/styles.css`, with its colour tokens scoped to the `.rcq` wrapper. Every level must pass `src/test/river-crossing-levels.test.ts`. Why: the game keeps its original look and rules without changing the website's or Bouncy Ball's colours.
- Egg Catcher Farmyard (`src/games/egg-catcher-farmyard/`) and Gnome Garden Breakout (`src/games/gnome-garden-breakout/`) are copied whole from their own Lovable projects; their original "/" page became `EggCatcherGame.tsx` / `GnomeGardenGame.tsx` with only import paths, a back-to-Wonderland button and an `ecf-` / `ggb-` class prefix changed. Their styles live in the folder's CSS file with tokens scoped to `.ecf` / `.ggb`. The Egg Catcher adapter shuts its endless music off on exit. Why: the games keep their original look and play while their class names can't clash with the website's (`candy-btn`, `game-panel`, `title-text`).
- The Game Finder (`src/components/site/GameFinder.tsx`) asks the AI through `recommendGames` in `src/lib/recommend.functions.ts`, sending only the `GAMES` registry as the catalog; results pass through `filterRecommendations` (`src/lib/recommend-rules.ts`, tested) so only connected games can appear. Why: the AI can never suggest a game that is not on the site.
