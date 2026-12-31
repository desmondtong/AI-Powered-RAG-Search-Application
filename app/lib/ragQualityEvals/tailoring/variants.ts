/** Who reviews the bullets in an evaluation run (plan, "Runs"): nobody (A), the writer itself (B) or the critic (C, and D with another model). */
import { RESUME_TAILOR_WRITER_PROMPT_VERSION } from "../../resumeTailor/config";
import { askForReview, reviewContents, separateCritic, type Reviewer } from "../../resumeTailor/critic";
import { WRITER_SYSTEM, writerContents } from "../../resumeTailor/writer";
import { inertJson } from "../../jdFit/generation";

export const REVIEW_VARIANTS = ["critic", "self-review", "critic-off"] as const;
export type ReviewVariant = (typeof REVIEW_VARIANTS)[number];

const SELF_REVIEW_VERSION = "resume-tailor-self-review-v1";

/** What the writer is asked in its own conversation. The answer has the same form and passes the same code as the critic's. */
const SELF_REVIEW_TASK = [
  "Now review the bullet you just wrote, before it goes into the resume. Split it into claims that together hold every word of it. For each claim give its exact words, the handle and exact words of the cited passage that prove it (the whole sentence when it holds a word such as not or never; the handle \"details\" for the approved title, organization, role or period; null when nothing does), a note of at most 25 words, and a verdict:",
  '"supported", "unsupported" (no cited passage says it), "inflated" (made bigger than the passage says) or "misattributed" (someone else\'s work told as the person\'s own).',
  "For each requirement it names, say in relevance whether the bullet helps to show it. Return JSON only.",
].join("\n");

export const selfReview = (model: string): Reviewer => ({
  version: `${SELF_REVIEW_VERSION} ${RESUME_TAILOR_WRITER_PROMPT_VERSION}`,
  model,
  review: ({ view, writer, budget, flaws }) =>
    askForReview({
      view,
      budget,
      flaws,
      model,
      system: WRITER_SYSTEM,
      contents: (repair) => [writerContents(writer()), "", "YOUR ANSWER:", inertJson({ bullets: [{ text: view.bullet, requirement_ids: view.requirements.map((item) => item.id), evidence_handles: view.passages.filter((item) => item.cited).map((item) => item.handle) }] }), "", SELF_REVIEW_TASK, reviewContents(view, repair)].join("\n"),
      stage: "resume-tailor-self-review",
    }),
});

export function reviewerOf(variant: ReviewVariant, models: { writerModel: string; criticModel: string }): Reviewer | null {
  if (variant === "critic-off") return null;
  return variant === "critic" ? separateCritic(models.criticModel) : selfReview(models.writerModel);
}
