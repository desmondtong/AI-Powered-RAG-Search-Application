import type { ExpectedBlockRole, ParseCoverageFixture } from "./fixtures";

/** Bump when a metric's meaning changes, so older coverage runs are reported as not comparable. */
export const PARSE_COVERAGE_SCORER_VERSION = "parse-coverage-scorer-v1";

/** What happened to one block in a parsed draft. */
export type BlockOutcome = "referenced" | "structural" | "excluded" | "unassigned";

/** The parts of a persisted draft the scorer needs. Works for drafts made before block dispositions existed. */
export interface ParsedDraftCoverage {
  blocks: Array<{ block_id: string; order: number; text: string }>;
  unreferencedBlocks: string[];
  /** Absent on drafts from before dispositions; those blocks then appear only in `unreferencedBlocks`. */
  structuralBlocks?: string[];
  excludedBlocks?: string[];
  checkpoints: Array<{ stage: string; status: string; detail?: Record<string, unknown> }>;
}

export interface ScoredBlock {
  position: number;
  role: ExpectedBlockRole;
  outcome: BlockOutcome;
  /** True when the outcome loses content the fixture expects to be used. */
  missed: boolean;
}

export const PARSE_COVERAGE_METRICS = [
  "content_recall",
  "missed_content",
  "excluded_content",
  "metadata_recall",
  "structural_handled",
  "unassigned_blocks",
  "gap_check_used",
] as const;
export type ParseCoverageMetric = (typeof PARSE_COVERAGE_METRICS)[number];

export const PARSE_COVERAGE_DIRECTIONS: Record<ParseCoverageMetric, "higher-is-better" | "lower-is-better" | "informational"> = {
  content_recall: "higher-is-better",
  missed_content: "lower-is-better",
  excluded_content: "lower-is-better",
  metadata_recall: "higher-is-better",
  structural_handled: "higher-is-better",
  unassigned_blocks: "lower-is-better",
  gap_check_used: "informational",
};

export interface ParseCoverageScore {
  counts: Record<ExpectedBlockRole, number>;
  metrics: Record<ParseCoverageMetric, number | null>;
  blocks: ScoredBlock[];
  /** 1-based positions (b1, b2, ...) of expected content or metadata that was lost. */
  missed_positions: number[];
  gap_check: { attempted: boolean; status: string | null; resolved: number | null };
  /** True when the draft could not carry dispositions, so unassigned structural blocks count as structural. */
  predates_dispositions: boolean;
}

function normalized(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function ratio(numerator: number, denominator: number) {
  return denominator === 0 ? null : Math.round((numerator / denominator) * 10_000) / 10_000;
}

/**
 * Pairs each fixture paragraph with the retained block at the same position. Throws when extraction split or merged
 * paragraphs, because the expected roles would then be applied to the wrong text.
 */
export function alignBlocks(fixture: Pick<ParseCoverageFixture, "fixture_id" | "blocks">, draft: Pick<ParsedDraftCoverage, "blocks">) {
  const ordered = [...draft.blocks].sort((left, right) => left.order - right.order);
  if (ordered.length !== fixture.blocks.length) {
    throw new Error(`${fixture.fixture_id}: expected ${fixture.blocks.length} blocks after extraction, got ${ordered.length}.`);
  }
  return ordered.map((block, index) => {
    const expected = fixture.blocks[index];
    if (normalized(block.text) !== normalized(expected.text)) {
      throw new Error(`${fixture.fixture_id}: block b${index + 1} does not match fixture paragraph ${index + 1}.`);
    }
    return { block_id: block.block_id, role: expected.role };
  });
}

/** Roles alone, for scoring the user's own documents where only labels (never text) are known. */
export function alignRoles(roles: ExpectedBlockRole[], draft: Pick<ParsedDraftCoverage, "blocks">) {
  const ordered = [...draft.blocks].sort((left, right) => left.order - right.order);
  return ordered.map((block, index) => ({ block_id: block.block_id, role: roles[index] ?? ("content" as ExpectedBlockRole) }));
}

export function scoreParseCoverage(aligned: Array<{ block_id: string; role: ExpectedBlockRole }>, draft: ParsedDraftCoverage): ParseCoverageScore {
  const unreferenced = new Set(draft.unreferencedBlocks);
  const structural = new Set(draft.structuralBlocks ?? []);
  const excluded = new Set(draft.excludedBlocks ?? []);
  const predatesDispositions = draft.structuralBlocks === undefined && draft.excludedBlocks === undefined;

  const blocks: ScoredBlock[] = aligned.map((entry, index) => {
    const outcome: BlockOutcome = structural.has(entry.block_id)
      ? "structural"
      : excluded.has(entry.block_id)
        ? "excluded"
        : unreferenced.has(entry.block_id)
          ? "unassigned"
          : "referenced";
    let missed: boolean;
    if (entry.role === "content") missed = outcome !== "referenced";
    else if (entry.role === "metadata") missed = outcome === "unassigned" || outcome === "excluded";
    else missed = false;
    return { position: index + 1, role: entry.role, outcome, missed };
  });

  const ofRole = (role: ExpectedBlockRole) => blocks.filter((block) => block.role === role);
  const content = ofRole("content");
  const metadata = ofRole("metadata");
  const structuralBlocks = ofRole("structural");
  const structuralHandled = structuralBlocks.filter(
    (block) => block.outcome === "referenced" || block.outcome === "structural" || (predatesDispositions && block.outcome === "unassigned"),
  );
  const gapCheckpoint = draft.checkpoints.find((checkpoint) => checkpoint.stage === "gap-check");
  const resolved = gapCheckpoint?.detail?.resolved;

  return {
    counts: { content: content.length, metadata: metadata.length, structural: structuralBlocks.length },
    metrics: {
      content_recall: ratio(content.filter((block) => !block.missed).length, content.length),
      missed_content: content.filter((block) => block.missed).length,
      excluded_content: content.filter((block) => block.outcome === "excluded").length,
      metadata_recall: ratio(metadata.filter((block) => !block.missed).length, metadata.length),
      structural_handled: ratio(structuralHandled.length, structuralBlocks.length),
      unassigned_blocks: blocks.filter((block) => block.outcome === "unassigned").length,
      gap_check_used: gapCheckpoint && gapCheckpoint.status !== "skipped" ? 1 : 0,
    },
    blocks,
    missed_positions: blocks.filter((block) => block.missed).map((block) => block.position),
    gap_check: { attempted: Boolean(gapCheckpoint && gapCheckpoint.status !== "skipped"), status: gapCheckpoint?.status ?? null, resolved: typeof resolved === "number" ? resolved : null },
    predates_dispositions: predatesDispositions,
  };
}

/** Sums counts and pools ratios across fixtures, the way the JD-fit report pools its tallies. */
export function aggregateParseCoverage(scores: ParseCoverageScore[]): Record<ParseCoverageMetric, number | null> {
  const all = scores.flatMap((score) => score.blocks);
  const content = all.filter((block) => block.role === "content");
  const metadata = all.filter((block) => block.role === "metadata");
  const structural = all.filter((block) => block.role === "structural");
  const structuralHandled = scores.reduce((sum, score) => sum + Math.round((score.metrics.structural_handled ?? 0) * score.counts.structural), 0);
  return {
    content_recall: ratio(content.filter((block) => !block.missed).length, content.length),
    missed_content: content.filter((block) => block.missed).length,
    excluded_content: content.filter((block) => block.outcome === "excluded").length,
    metadata_recall: ratio(metadata.filter((block) => !block.missed).length, metadata.length),
    structural_handled: ratio(structuralHandled, structural.length),
    unassigned_blocks: all.filter((block) => block.outcome === "unassigned").length,
    gap_check_used: scores.filter((score) => score.gap_check.attempted).length,
  };
}
