-- Players who joined the leaderboard with a nickname. Only server code can read or write
-- this table (it holds a hash of each player's private device key).
CREATE TABLE public.leaderboard_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  nickname text NOT NULL CHECK (char_length(nickname) BETWEEN 2 AND 16),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.leaderboard_players TO service_role;
ALTER TABLE public.leaderboard_players ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: the public cannot read or change players directly.

-- Best score per player, game and level. Public to read; written only by server code.
CREATE TABLE public.leaderboard_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.leaderboard_players(id) ON DELETE CASCADE,
  game_id text NOT NULL DEFAULT 'bouncy-ball',
  level_id smallint NOT NULL CHECK (level_id BETWEEN 1 AND 100),
  nickname text NOT NULL CHECK (char_length(nickname) BETWEEN 2 AND 16),
  score integer NOT NULL CHECK (score >= 0),
  eggs smallint NOT NULL DEFAULT 0 CHECK (eggs >= 0),
  stars smallint NOT NULL DEFAULT 0 CHECK (stars >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, game_id, level_id)
);

CREATE INDEX leaderboard_scores_rank_idx ON public.leaderboard_scores (game_id, level_id, score DESC);

GRANT SELECT ON public.leaderboard_scores TO anon, authenticated;
GRANT ALL ON public.leaderboard_scores TO service_role;
ALTER TABLE public.leaderboard_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view leaderboard scores"
  ON public.leaderboard_scores
  FOR SELECT
  TO anon, authenticated
  USING (true);
