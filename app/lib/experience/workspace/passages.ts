import { orderedBlocks } from "./gate";
import type { EvidenceItem, SourceBlock, SourceSpan } from "./types";

/** One sentence of a block, with offsets into the block's retained text. */
export interface Sentence {
  start: number;
  end: number;
  text: string;
}

const ABBREVIATIONS = new Set(["e.g", "i.e", "etc", "vs", "mr", "mrs", "ms", "dr", "prof", "inc", "ltd", "co", "jr", "sr", "st", "no", "approx", "dept", "fig", "u.s", "u.k"]);

/**
 * Splits a block's text into sentences for the keyboard passage picker (design D3). A sentence ends at `.`, `!` or
 * `?` (optionally followed by a closing quote or bracket) when whitespace and then a capital letter, digit or opening
 * quote follow, and the word before the stop is not a known abbreviation or a single initial. Line breaks also end a
 * sentence, since bullet lists rarely carry stops. Offsets reproduce the text exactly; surrounding whitespace is
 * trimmed, and a text with one sentence returns one entry covering it.
 */
export function splitSentences(text: string): Sentence[] {
  const sentences: Sentence[] = [];
  let start = 0;
  const push = (end: number) => {
    let s = start;
    let e = end;
    while (s < e && /\s/.test(text[s])) s += 1;
    while (e > s && /\s/.test(text[e - 1])) e -= 1;
    if (e > s) sentences.push({ start: s, end: e, text: text.slice(s, e) });
    start = end;
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\n") {
      push(index + 1);
      continue;
    }
    if (char !== "." && char !== "!" && char !== "?") continue;
    let end = index + 1;
    while (end < text.length && /["')\]’”]/.test(text[end])) end += 1;
    const rest = text.slice(end);
    const next = /^[ \t]+(\S)/.exec(rest);
    if (!next || !/[A-Z0-9"'(“‘]/.test(next[1])) continue;
    if (char === ".") {
      const word = /([A-Za-z][A-Za-z.]*)$/.exec(text.slice(start, index))?.[1]?.toLowerCase() ?? "";
      if (ABBREVIATIONS.has(word) || /^[a-z]$/.test(word)) continue;
    }
    push(end);
  }
  push(text.length);
  return sentences;
}

const WORD = /[a-z0-9][a-z0-9+#.-]*/g;
const STOP = new Set(["the", "and", "for", "with", "that", "this", "from", "into", "our", "was", "were", "are", "has", "had", "have", "a", "an", "of", "to", "in", "on", "at", "by", "as", "or", "is", "it"]);

function words(text: string): Set<string> {
  return new Set((text.toLowerCase().match(WORD) ?? []).filter((word) => word.length > 1 && !STOP.has(word)));
}

/**
 * The paragraph a passage is most likely in, for the picker's initial focus and "Select from source" (F26): the first
 * block the item already cites, else the block sharing the most words with its summary and skills, else the first
 * unassigned block, else the first block. Structural and excluded blocks are only chosen when nothing else is left.
 */
export function likelyBlockId(
  item: Pick<EvidenceItem, "summary" | "source_refs"> & { skills?: string[] | null },
  blocks: readonly SourceBlock[],
  options: { unassigned?: ReadonlySet<string>; disposed?: ReadonlySet<string> } = {},
): string | null {
  const ordered = orderedBlocks(blocks);
  if (ordered.length === 0) return null;
  const cited = item.source_refs.find((span) => ordered.some((block) => block.block_id === span.block_id));
  if (cited) return cited.block_id;
  const candidates = ordered.filter((block) => !options.disposed?.has(block.block_id));
  const pool = candidates.length > 0 ? candidates : ordered;
  const wanted = words([item.summary, ...(item.skills ?? [])].join(" "));
  let best: { id: string; score: number } | null = null;
  for (const block of pool) {
    const have = words(block.text);
    let score = 0;
    for (const word of wanted) if (have.has(word)) score += 1;
    if (score > 0 && (!best || score > best.score)) best = { id: block.block_id, score };
  }
  if (best) return best.id;
  return pool.find((block) => options.unassigned?.has(block.block_id))?.block_id ?? pool[0].block_id;
}

/** The span for a whole paragraph or one of its sentences. */
export function passageSpan(block: SourceBlock, sentence?: Pick<Sentence, "start" | "end">): SourceSpan {
  return sentence ? { block_id: block.block_id, start: sentence.start, end: sentence.end } : { block_id: block.block_id, start: 0, end: block.text.length };
}
