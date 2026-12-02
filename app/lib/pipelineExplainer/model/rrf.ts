/**
 * Reciprocal rank fusion as `match_approved_experience_chunks_hybrid` computes it: each side contributes
 * `1 / (k + rank)` for a passage it ranked, and passages are ordered by the sum. Ties keep vector order, then ID.
 */
export interface FusedResult {
  id: string;
  vectorRank: number | null;
  keywordRank: number | null;
  score: number;
}

/** Keyword side: passages containing at least one key term as a phrase (case-folded), ordered by terms matched, then vector rank. */
export function keywordRanking(
  passages: ReadonlyArray<{ id: string; text: string }>,
  keyTerms: readonly string[],
  vectorOrder: readonly string[],
): string[] {
  const terms = keyTerms.map((term) => term.toLowerCase().trim()).filter(Boolean);
  if (terms.length === 0) return [];
  const vectorRank = new Map(vectorOrder.map((id, index) => [id, index]));
  return passages
    .map((passage) => ({ id: passage.id, matched: terms.filter((term) => containsPhrase(passage.text, term)).length }))
    .filter((entry) => entry.matched > 0)
    .sort((a, b) => b.matched - a.matched || (vectorRank.get(a.id) ?? Infinity) - (vectorRank.get(b.id) ?? Infinity))
    .map((entry) => entry.id);
}

/** Whole-token phrase match over lower-cased text, like a `simple` tsquery phrase. */
export function containsPhrase(text: string, phrase: string) {
  const tokens = (value: string) => value.toLowerCase().split(/[^\p{L}\p{N}.]+/u).map((token) => token.replace(/\.$/, "")).filter(Boolean);
  const haystack = tokens(text);
  const needle = tokens(phrase);
  if (needle.length === 0) return false;
  outer: for (let start = 0; start + needle.length <= haystack.length; start += 1) {
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[start + offset] !== needle[offset]) continue outer;
    }
    return true;
  }
  return false;
}

export function fuseRankings(vector: readonly string[], keyword: readonly string[], k: number): FusedResult[] {
  if (!Number.isFinite(k) || k < 0) throw new Error("k must be a non-negative number");
  const ids = [...new Set([...vector, ...keyword])];
  const vectorRank = new Map(vector.map((id, index) => [id, index + 1]));
  const keywordRank = new Map(keyword.map((id, index) => [id, index + 1]));
  return ids
    .map((id) => {
      const v = vectorRank.get(id) ?? null;
      const w = keywordRank.get(id) ?? null;
      const score = (v === null ? 0 : 1 / (k + v)) + (w === null ? 0 : 1 / (k + w));
      return { id, vectorRank: v, keywordRank: w, score };
    })
    .sort((a, b) => b.score - a.score || (a.vectorRank ?? Infinity) - (b.vectorRank ?? Infinity) || a.id.localeCompare(b.id));
}
