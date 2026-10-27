import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Crown, Pencil, Trophy, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cleanNickname, NICKNAME_MAX } from "@/game/leaderboard-rules";
import {
  identityFor,
  loadIdentity,
  saveIdentity,
  type LeaderboardIdentity,
} from "@/game/leaderboard-identity";
import { LEVELS } from "@/game/levels";
import type { Progress } from "@/game/storage";
import type { LevelResult } from "@/game/types";
import { getLeaderboard, submitScores, type SubmitOutcome } from "@/lib/leaderboard.functions";
import { ScreenShell } from "./ScreenShell";

export const leaderboardKey = (levelId: number) => ["leaderboard", "bouncy-ball", levelId] as const;

/** Send results to the global leaderboard and remember who we are. */
async function sync(
  id: LeaderboardIdentity,
  results: { levelId: number; score: number; eggs: number; stars: number }[],
) {
  const out: SubmitOutcome = await submitScores({
    data: { token: id.token, nickname: id.nickname, results },
  });
  saveIdentity({ ...id, nickname: out.nickname, playerId: out.playerId });
  return out;
}

function bestResults(progress: Progress) {
  return Object.entries(progress.best).map(([levelId, b]) => ({
    levelId: Number(levelId),
    score: b.score,
    eggs: b.eggs,
    stars: b.stars,
  }));
}

function NicknameForm({
  initial,
  onSave,
  busy,
}: {
  initial: string;
  onSave: (name: string) => void;
  busy: boolean;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanNickname(name);
    if (!clean) {
      setError("Use 2–16 letters, numbers, spaces, - or _");
      return;
    }
    setError(null);
    onSave(clean);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NICKNAME_MAX}
          placeholder="Your nickname"
          aria-label="Nickname"
          className="h-12 min-w-0 flex-1 select-text rounded-full border-2 border-input bg-card px-4 font-display text-lg text-card-foreground outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={busy}
          className="candy-btn candy-primary h-12 shrink-0 px-5"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">
        Don't use your real full name. Other players will see this nickname.
      </p>
    </form>
  );
}

export function LeaderboardScreen({
  progress,
  onBack,
}: {
  progress: Progress;
  onBack: () => void;
}) {
  const [level, setLevel] = useState(1);
  const [identity, setIdentity] = useState<LeaderboardIdentity | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const qc = useQueryClient();

  useEffect(() => setIdentity(loadIdentity()), []);

  const board = useQuery({
    queryKey: leaderboardKey(level),
    queryFn: () => getLeaderboard({ data: { levelId: level } }),
    staleTime: 15_000,
  });

  const saveName = async (name: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const id = identityFor(name);
      const out = await sync(id, bestResults(progress));
      setIdentity({ ...id, nickname: out.nickname, playerId: out.playerId });
      setEditing(false);
      setMsg(
        out.ranks.length
          ? "Your best scores are on the board!"
          : "Saved! Finish a level to get on the board.",
      );
      await qc.invalidateQueries({ queryKey: ["leaderboard"] });
    } catch {
      setMsg("Couldn't reach the leaderboard. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const rows = board.data ?? [];
  const mine = identity?.playerId;

  return (
    <ScreenShell>
      <div className="game-panel w-full max-w-xl animate-pop-in p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <button
            className="candy-btn candy-sun h-11 w-11 shrink-0"
            onClick={onBack}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="flex items-center gap-2 text-3xl font-bold">
            <Trophy className="h-7 w-7 text-secondary-shade" /> Leaderboard
          </h2>
        </div>

        <div className="mb-4 rounded-2xl bg-muted p-3">
          {identity && !editing ? (
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-display font-semibold">
                <UserRound className="h-5 w-5 text-primary" /> Playing as {identity.nickname}
              </p>
              <button
                className="candy-btn candy-sky h-9 px-3 text-sm"
                onClick={() => setEditing(true)}
              >
                <Pencil className="h-4 w-4" /> Change
              </button>
            </div>
          ) : (
            <>
              <p className="mb-2 font-display font-semibold">
                Pick a nickname to join the global leaderboard
              </p>
              <NicknameForm initial={identity?.nickname ?? ""} onSave={saveName} busy={busy} />
            </>
          )}
          {msg && <p className="mt-2 text-sm font-semibold text-primary-shade">{msg}</p>}
        </div>

        <div className="mb-3 grid grid-cols-5 gap-2" role="tablist" aria-label="Level">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              role="tab"
              aria-selected={level === l.id}
              onClick={() => setLevel(l.id)}
              className={`candy-btn ${level === l.id ? "candy-accent" : "candy-primary"} h-11 text-base`}
            >
              {l.id}
            </button>
          ))}
        </div>
        <p className="mb-2 text-center font-display font-semibold text-muted-foreground">
          Level {level}: {LEVELS[level - 1]?.name}
        </p>

        <ol className="flex max-h-[45vh] flex-col gap-1.5 overflow-y-auto pr-1">
          {board.isLoading && (
            <li className="py-6 text-center text-muted-foreground">Loading scores…</li>
          )}
          {board.isError && (
            <li className="py-6 text-center text-muted-foreground">
              Couldn't load scores right now.
            </li>
          )}
          {!board.isLoading && !board.isError && rows.length === 0 && (
            <li className="py-6 text-center text-muted-foreground">
              No scores yet — be the first!
            </li>
          )}
          {rows.map((r, i) => (
            <li
              key={r.playerId}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${r.playerId === mine ? "bg-secondary text-secondary-foreground" : "bg-card"}`}
            >
              <span className="w-8 shrink-0 text-center font-display text-lg font-bold">
                {i === 0 ? (
                  <Crown className="mx-auto h-5 w-5 fill-star text-secondary-shade" />
                ) : (
                  i + 1
                )}
              </span>
              <span className="min-w-0 flex-1 truncate font-display font-semibold">
                {r.nickname}
                {r.playerId === mine && " (you)"}
              </span>
              <span className="text-xs opacity-75">
                {r.eggs}🥚 {r.stars}★
              </span>
              <span className="w-16 text-right font-display font-bold tabular-nums">{r.score}</span>
            </li>
          ))}
        </ol>
      </div>
    </ScreenShell>
  );
}

/** Shown on the Level Complete screen: posts the score, or asks for a nickname first. */
export function LeaderboardSubmit({ result }: { result: LevelResult }) {
  const [identity, setIdentity] = useState<LeaderboardIdentity | null | undefined>(undefined);
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [rank, setRank] = useState<number | null>(null);
  const qc = useQueryClient();
  const sent = useRef(false);

  const send = async (id: LeaderboardIdentity) => {
    setState("saving");
    try {
      const out = await sync(id, [
        { levelId: result.levelId, score: result.score, eggs: result.eggs, stars: result.stars },
      ]);
      setIdentity({ ...id, nickname: out.nickname, playerId: out.playerId });
      setRank(out.ranks[0]?.rank ?? null);
      setState("done");
      await qc.invalidateQueries({ queryKey: leaderboardKey(result.levelId) });
    } catch {
      setState("error");
    }
  };

  useEffect(() => {
    const id = loadIdentity();
    setIdentity(id);
    if (id && !sent.current) {
      sent.current = true;
      void send(id);
    }
    // Send once when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (identity === undefined) return null;
  return (
    <div className="mb-4 rounded-2xl bg-muted p-3 text-center">
      {!identity && state !== "done" ? (
        <>
          <p className="mb-2 flex items-center justify-center gap-2 font-display font-semibold">
            <Trophy className="h-5 w-5 text-secondary-shade" /> Join the global leaderboard
          </p>
          <NicknameForm
            initial=""
            onSave={(name) => void send(identityFor(name))}
            busy={state === "saving"}
          />
        </>
      ) : state === "saving" ? (
        <p className="font-display font-semibold">Saving your score…</p>
      ) : state === "done" && rank ? (
        <p className="font-display text-lg font-semibold">
          <Trophy className="mr-1 inline h-5 w-5 text-secondary-shade" />
          {identity?.nickname}, you're #{rank} on Level {result.levelId}!
        </p>
      ) : state === "error" ? (
        <button
          className="candy-btn candy-sky h-10 px-4 text-sm"
          onClick={() => identity && void send(identity)}
        >
          Couldn't save — tap to retry
        </button>
      ) : null}
    </div>
  );
}
