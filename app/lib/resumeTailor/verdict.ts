/** Turns a review into a verdict (design D5). The critic cannot approve: a claim counts as proven only with a quote that code finds. */
import { z } from "zod";
import { zodIssueText, type JdFitValidation } from "../jdFit/generation";
import { checkQuote, plain } from "./checks";
import type { Objection } from "./contracts";
import type { TailorEvidence } from "./evidence";

export const CLAIM_VERDICTS = ["supported", "unsupported", "inflated", "misattributed"] as const;
/** Handle for the experience's approved title, organization, role and period. */
export const DETAILS_HANDLE = "details";
const NOTE_CHARACTERS = 200;

const text = z.string().max(2_000);
const ReviewSchema = z.object({
  claims: z.array(z.object({ words: text, verdict: z.enum(CLAIM_VERDICTS), handle: text.nullish(), quote: text.nullish(), note: text })).max(40),
  relevance: z.array(z.object({ requirement_id: z.string(), relevant: z.boolean(), note: text })).max(60),
});
export type Review = z.infer<typeof ReviewSchema>;

/** Words that carry no claim of their own. Negations and words of amount are not among them. */
const FILLER = new Set("a an the and or of to in on at for with by from as that which who whose its it their them they is are was were be been this these those into while".split(" "));
const wordsOf = (value: string) => plain(value).toLowerCase().match(/[\p{L}\p{N}%$€£]+/gu) ?? [];

/** Marks where a claim's words stand in the bullet; "…" may skip some. False when they do not. */
function mark(claim: string, bullet: string[], covered: Set<number>) {
  const places: number[] = [];
  for (const part of claim.split(/\.{3}|…/)) {
    const wanted = wordsOf(part);
    if (wanted.length === 0) continue;
    const start = bullet.findIndex((_, index) => wanted.every((word, offset) => bullet[index + offset] === word));
    if (start < 0) return false;
    places.push(...wanted.map((_, offset) => start + offset));
  }
  for (const place of places) covered.add(place);
  return places.length > 0;
}

/** Accepts a review that covers the whole bullet and every requirement. Claims about words the bullet lacks are dropped. */
export function readReview(json: unknown, bullet: string, requirementIds: string[]): JdFitValidation<Review> {
  const parsed = ReviewSchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: zodIssueText(parsed.error.issues) };
  const words = wordsOf(bullet);
  const covered = new Set<number>();
  const claims = parsed.data.claims.filter((claim) => mark(claim.words, words, covered));
  const skipped = words.filter((word, index) => !covered.has(index) && !FILLER.has(word));
  const relevance = requirementIds.flatMap((id) => parsed.data.relevance.filter((item) => item.requirement_id === id).slice(0, 1));
  const unanswered = requirementIds.filter((id) => !relevance.some((item) => item.requirement_id === id));
  const problems = [
    ...(skipped.length > 0 ? [`No claim has these words of the bullet: ${skipped.join(", ")}. Copy each claim's words exactly.`] : []),
    ...(unanswered.length > 0 ? [`relevance lacks ${unanswered.join(", ")}.`] : []),
  ];
  return problems.length > 0 ? { ok: false, error: problems.join(" ") } : { ok: true, value: { claims, relevance } };
}

export interface Verdict {
  /** Empty when every claim is proven and a requirement is served. */
  objections: Objection[];
  /** Requirements the bullet helps with. */
  relevant: string[];
}

const note = (value: string) => value.trim().slice(0, NOTE_CHARACTERS);

const CUT = "The passage limits or denies this in the same sentence.";

/** Why a claim marked as supported is not, or null when its quote proves it. */
function flawOf(claim: Review["claims"][number], handles: string[], evidence: TailorEvidence): string | null {
  const quote = claim.quote?.trim();
  if (!quote) return "No words of the evidence were given for this.";
  const cited = evidence.passages.filter((passage) => handles.includes(passage.handle));
  if (claim.handle === DETAILS_HANDLE) {
    const details = evidence.experiences.find((item) => item.id === cited[0]?.experience);
    const values = [details?.title, details?.organization, details?.role, details?.period].filter((value): value is string => Boolean(value));
    return values.some((value) => checkQuote(quote, value) === "ok") ? null : "The words given as proof are not in the approved details.";
  }
  const passage = cited.find((item) => item.handle === claim.handle);
  if (!passage) return "The proof given is not from a cited passage.";
  if (passage.skills.some((skill) => skill.toLowerCase() === quote.toLowerCase())) return null;
  const found = checkQuote(quote, passage.text);
  if (found === "ok") return null;
  return found === "negation-cut" ? CUT : "The words given as proof are not in the cited passage.";
}

/** Claims called supported whose proof does not hold, as messages for the critic. */
export function flawsIn(review: Review, handles: string[], evidence: TailorEvidence): string[] {
  return review.claims.flatMap((claim) => {
    const flaw = claim.verdict === "supported" ? flawOf(claim, handles, evidence) : null;
    if (!flaw) return [];
    return [`"${claim.words}": ${flaw}${flaw === CUT ? " Quote the whole sentence, including the words that limit it, then judge the claim." : ""}`];
  });
}

export function verdictOf(review: Review, bullet: { text: string; handles: string[] }, evidence: TailorEvidence): Verdict {
  const objections = review.claims.flatMap((claim): Objection[] => {
    if (claim.verdict !== "supported") return [{ words: claim.words, kind: claim.verdict, note: note(claim.note) || "The evidence does not prove this." }];
    const flaw = flawOf(claim, bullet.handles, evidence);
    return flaw ? [{ words: claim.words, kind: "unsupported", note: flaw }] : [];
  });
  const relevant = review.relevance.filter((item) => item.relevant).map((item) => item.requirement_id);
  if (relevant.length === 0) objections.push({ words: bullet.text, kind: "irrelevant", note: note(review.relevance[0]?.note ?? "") || "It does not help with any requirement it names." });
  return { objections, relevant };
}
