import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  LEADERBOARD_SIZE,
  cleanNickname,
  isPlausibleResult,
  sameNickname,
} from "@/game/leaderboard-rules";

const GAME_ID = "bouncy-ball";

export interface LeaderboardRow {
  playerId: string;
  nickname: string;
  score: number;
  eggs: number;
  stars: number;
}

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Public: top scores for one level. */
export const getLeaderboard = createServerFn({ method: "GET" })
  .inputValidator((input: { levelId: number }) =>
    z.object({ levelId: z.number().int().min(1).max(100) }).parse(input),
  )
  .handler(async ({ data }): Promise<LeaderboardRow[]> => {
    const { data: rows, error } = await publicClient()
      .from("leaderboard_scores")
      .select("player_id, nickname, score, eggs, stars")
      .eq("game_id", GAME_ID)
      .eq("level_id", data.levelId)
      .order("score", { ascending: false })
      .order("updated_at", { ascending: true })
      .limit(LEADERBOARD_SIZE);
    if (error) throw new Error("Could not load the leaderboard");
    return (rows ?? []).map((r) => ({
      playerId: r.player_id,
      nickname: r.nickname,
      score: r.score,
      eggs: r.eggs,
      stars: r.stars,
    }));
  });

const submitSchema = z.object({
  token: z.string().min(32).max(128),
  nickname: z.string().max(64),
  results: z
    .array(
      z.object({
        levelId: z.number().int(),
        score: z.number().int(),
        eggs: z.number().int(),
        stars: z.number().int(),
      }),
    )
    .max(50),
});

export type SubmitOutcome =
  | {
      ok: true;
      playerId: string;
      nickname: string;
      ranks: { levelId: number; best: number; rank: number }[];
    }
  | { ok: false; reason: "taken" | "invalid"; nickname: string };

export interface PlayerRow {
  playerId: string;
  nickname: string;
  totalScore: number;
  levelsDone: number;
}

/** Public: everyone who saved a nickname, best total first, optionally filtered by name. */
export const getPlayers = createServerFn({ method: "GET" })
  .inputValidator((input: { search?: string }) =>
    z.object({ search: z.string().max(32).optional() }).parse(input),
  )
  .handler(async ({ data }): Promise<PlayerRow[]> => {
    const { data: rows, error } = await publicClient().rpc("get_leaderboard_players", {
      p_game_id: GAME_ID,
      p_search: (data.search ?? "").trim(),
      p_limit: 50,
    });
    if (error) throw new Error("Could not load players");
    return (rows ?? []).map((r) => ({
      playerId: r.player_id,
      nickname: r.nickname,
      totalScore: Number(r.total_score),
      levelsDone: r.levels_done,
    }));
  });

/** True when another player already owns this nickname (ignoring upper/lower case). */
async function nicknameTaken(
  admin: typeof import("@/integrations/supabase/client.server").supabaseAdmin,
  nickname: string,
  myId: string | null,
) {
  const { data } = await admin
    .from("leaderboard_players")
    .select("id")
    .ilike(
      "nickname",
      nickname.replace(/[\\%_]/g, (c) => "\\" + c),
    );
  return (data ?? []).some((r) => r.id !== myId);
}

/**
 * Public: save a nickname and best scores. The caller proves they own the nickname
 * with a private random key kept on their device (only its hash is stored).
 */
export const submitScores = createServerFn({ method: "POST" })
  .inputValidator((input: z.input<typeof submitSchema>) => submitSchema.parse(input))
  .handler(async ({ data }): Promise<SubmitOutcome> => {
    const nickname = cleanNickname(data.nickname);
    if (!nickname) return { ok: false, reason: "invalid", nickname: data.nickname };
    const results = data.results.filter(isPlausibleResult);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const tokenHash = await sha256(data.token);

    // Find or create the player that owns this device key.
    let { data: player } = await supabaseAdmin
      .from("leaderboard_players")
      .select("id, nickname")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    const changing = !player || !sameNickname(player.nickname, nickname);
    if (changing && (await nicknameTaken(supabaseAdmin, nickname, player?.id ?? null)))
      return { ok: false, reason: "taken", nickname };
    if (!player) {
      const { data: created, error } = await supabaseAdmin
        .from("leaderboard_players")
        .insert({ token_hash: tokenHash, nickname })
        .select("id, nickname")
        .single();
      if (error?.code === "23505") return { ok: false, reason: "taken", nickname };
      if (error || !created) throw new Error("Could not join the leaderboard");
      player = created;
    } else if (player.nickname !== nickname) {
      const now = new Date().toISOString();
      const { error } = await supabaseAdmin
        .from("leaderboard_players")
        .update({ nickname, updated_at: now })
        .eq("id", player.id);
      if (error?.code === "23505") return { ok: false, reason: "taken", nickname };
      await supabaseAdmin
        .from("leaderboard_scores")
        .update({ nickname, updated_at: now })
        .eq("player_id", player.id);
    }

    const ranks: Extract<SubmitOutcome, { ok: true }>["ranks"] = [];
    for (const r of results) {
      const { data: existing } = await supabaseAdmin
        .from("leaderboard_scores")
        .select("id, score")
        .eq("player_id", player.id)
        .eq("game_id", GAME_ID)
        .eq("level_id", r.levelId)
        .maybeSingle();
      let best = existing?.score ?? 0;
      if (!existing) {
        await supabaseAdmin.from("leaderboard_scores").insert({
          player_id: player.id,
          game_id: GAME_ID,
          level_id: r.levelId,
          nickname,
          score: r.score,
          eggs: r.eggs,
          stars: r.stars,
        });
        best = r.score;
      } else if (r.score > existing.score) {
        await supabaseAdmin
          .from("leaderboard_scores")
          .update({
            score: r.score,
            eggs: r.eggs,
            stars: r.stars,
            nickname,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
        best = r.score;
      }
      const { count } = await supabaseAdmin
        .from("leaderboard_scores")
        .select("id", { count: "exact", head: true })
        .eq("game_id", GAME_ID)
        .eq("level_id", r.levelId)
        .gt("score", best);
      ranks.push({ levelId: r.levelId, best, rank: (count ?? 0) + 1 });
    }

    return { ok: true, playerId: player.id, nickname, ranks };
  });
