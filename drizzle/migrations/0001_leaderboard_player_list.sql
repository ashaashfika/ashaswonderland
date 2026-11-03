-- Remove the one test player created while checking the leaderboard.
DELETE FROM public.leaderboard_scores WHERE player_id IN (SELECT id FROM public.leaderboard_players WHERE nickname IN ('TestAsha'));
DELETE FROM public.leaderboard_players WHERE nickname IN ('TestAsha');

-- Each nickname belongs to one player (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS leaderboard_players_nickname_lower_key
  ON public.leaderboard_players (lower(nickname));

-- Public list of everyone who saved a nickname, with their totals for one game.
-- Exposes only nickname, totals and join date; never the device key hash.
CREATE OR REPLACE FUNCTION public.get_leaderboard_players(p_game_id text, p_search text DEFAULT '', p_limit integer DEFAULT 50)
RETURNS TABLE (player_id uuid, nickname text, total_score bigint, levels_done integer, joined_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id,
         p.nickname,
         COALESCE(SUM(s.score), 0)::bigint,
         COUNT(s.id)::integer,
         p.created_at
  FROM public.leaderboard_players p
  LEFT JOIN public.leaderboard_scores s
    ON s.player_id = p.id AND s.game_id = p_game_id
  WHERE COALESCE(p_search, '') = ''
     OR strpos(lower(p.nickname), lower(left(p_search, 32))) > 0
  GROUP BY p.id, p.nickname, p.created_at
  ORDER BY COALESCE(SUM(s.score), 0) DESC, p.created_at ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
$$;

REVOKE ALL ON FUNCTION public.get_leaderboard_players(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_leaderboard_players(text, text, integer) TO anon, authenticated, service_role;