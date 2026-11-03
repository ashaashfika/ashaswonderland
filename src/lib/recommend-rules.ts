/** Keep only recommendations that point at games actually in the catalog, without duplicates. */
export function filterRecommendations<T extends { gameId: string }>(
  recs: T[],
  catalogIds: string[],
  max = 3,
): T[] {
  const allowed = new Set(catalogIds);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const r of recs) {
    if (!allowed.has(r.gameId) || seen.has(r.gameId)) continue;
    seen.add(r.gameId);
    out.push(r);
    if (out.length >= max) break;
  }
  return out;
}
