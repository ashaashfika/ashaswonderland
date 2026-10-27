// The player's leaderboard identity on this device: a nickname plus a private random key.

export interface LeaderboardIdentity {
  token: string;
  nickname: string;
  playerId: string | null;
}

const KEY = "bouncy-ball-leaderboard-v1";

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function loadIdentity(): LeaderboardIdentity | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LeaderboardIdentity>;
    if (typeof v.token !== "string" || typeof v.nickname !== "string") return null;
    return { token: v.token, nickname: v.nickname, playerId: v.playerId ?? null };
  } catch {
    return null;
  }
}

export function saveIdentity(id: LeaderboardIdentity) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(id));
  } catch {
    // Storage unavailable — the nickname just won't be remembered.
  }
}

export function identityFor(nickname: string): LeaderboardIdentity {
  const existing = loadIdentity();
  return {
    token: existing?.token ?? randomToken(),
    nickname,
    playerId: existing?.playerId ?? null,
  };
}
