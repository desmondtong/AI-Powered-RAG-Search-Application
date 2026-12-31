/** Request and response of `POST /api/resume-tailor` (design D1 and D2). Free of server code: the browser parses results with it too. */
import { z } from "zod";
import { JD_FIT_MAX_KEY_TERMS, JdFitCitationSchema, type JdFitResponse } from "../jdFit/contracts";
import { ATTRIBUTIONS } from "../experience/valueLists";
import { RESUME_TAILOR_MAX_REFERENCES, RESUME_TAILOR_MAX_REQUIREMENTS } from "./config";

export type ResumeTailorErrorCode =
  | "invalid-request"
  | "unsupported-request-field"
  | "request-too-large"
  | "cross-origin-rejected"
  | "tailoring-disabled"
  | "tailoring-cancelled"
  | "evidence-unavailable"
  | "draft-failed"
  | "review-failed"
  | "tailoring-failed";

const RETRYABLE: ReadonlySet<ResumeTailorErrorCode> = new Set(["evidence-unavailable", "draft-failed", "review-failed", "tailoring-failed"]);

export class ResumeTailorError extends Error {
  readonly retryable: boolean;
  constructor(
    readonly code: ResumeTailorErrorCode,
    message: string,
    readonly status: number,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ResumeTailorError";
    this.retryable = RETRYABLE.has(code);
  }
}

const requirementIdSchema = z.string().regex(/^R[1-9]\d*$/);
const idSchema = z.string().min(1).max(200);

/** Where to look, never what it says: a quote, a label or a workspace has no field to arrive in. */
const EvidenceReferenceSchema = z.object({ revision_id: z.uuid(), logical_experience_id: idSchema, logical_chunk_id: idSchema.nullable() }).strict();
export type EvidenceReference = z.infer<typeof EvidenceReferenceSchema>;

const TailorRequirementSchema = z
  .object({
    requirement_id: requirementIdSchema,
    text: z.string().trim().min(1).max(500),
    importance: z.enum(["required", "preferred"]),
    fit: z.enum(["strong", "partial"]),
    key_terms: z.array(z.string().trim().min(1).max(200)).max(JD_FIT_MAX_KEY_TERMS),
    evidence: z.array(EvidenceReferenceSchema).max(RESUME_TAILOR_MAX_REFERENCES),
  })
  .strict();
export type TailorRequirement = z.infer<typeof TailorRequirementSchema>;

export const TailorRequestSchema = z
  .object({ requirements: z.array(TailorRequirementSchema).max(RESUME_TAILOR_MAX_REQUIREMENTS) })
  .strict()
  .refine(({ requirements }) => new Set(requirements.map((item) => item.requirement_id)).size === requirements.length, { message: "Requirement IDs must be unique." });
export type TailorRequest = z.infer<typeof TailorRequestSchema>;

/** Why a bullet is not ready to use. */
export const LEFT_OUT_REASONS = ["failed-check", "unsupported", "inflated", "misattributed", "irrelevant", "withdrawn", "not-reviewed"] as const;
export type LeftOutReason = (typeof LEFT_OUT_REASONS)[number];
export const OBJECTION_KINDS = ["unsupported", "inflated", "misattributed", "irrelevant"] as const;
export type ObjectionKind = (typeof OBJECTION_KINDS)[number];

const ObjectionSchema = z.object({ words: z.string().min(1), kind: z.enum([...OBJECTION_KINDS, "failed-check"]), note: z.string() }).strict();
/** The exact words of the bullet, one kind and a short reason. A failed rule check is told the same way. */
export type Objection = z.infer<typeof ObjectionSchema>;

const ReadyBulletSchema = z
  .object({
    bullet_id: z.string().min(1),
    text: z.string().min(1),
    requirement_ids: z.array(requirementIdSchema).min(1),
    /** What the cited passages say about whose work it was; `mixed` when they differ. */
    attribution: z.enum([...ATTRIBUTIONS, "mixed"]),
    experience_title: z.string().min(1).nullable(),
    citations: z.array(JdFitCitationSchema).min(1).max(3),
    rounds: z.number().int().positive(),
  })
  .strict()
  .refine(({ citations }) => new Set(citations.map((item) => `${item.revision_id}|${item.logical_experience_id}`)).size === 1, { message: "A bullet cites one experience." });
export type ReadyBullet = z.infer<typeof ReadyBulletSchema>;

const LeftOutBulletSchema = z
  .object({ bullet_id: z.string().min(1), text: z.string(), requirement_ids: z.array(requirementIdSchema), reason: z.enum(LEFT_OUT_REASONS), objections: z.array(ObjectionSchema) })
  .strict();
export type LeftOutBullet = z.infer<typeof LeftOutBulletSchema>;

const count = z.number().int().nonnegative();
const RoundSchema = z.object({ round: z.number().int().positive(), drafted: count, failed_checks: count, objected: count, disputed: count, passed: count }).strict();
export type TailorRound = z.infer<typeof RoundSchema>;

/** Versions, names and numbers only: no job description, passage or bullet text. */
const DiagnosticsSchema = z
  .object({
    versions: z.object({ writer: z.string(), critic: z.string().nullable(), checks: z.string() }).strict(),
    models: z.object({ writer: z.string(), critic: z.string().nullable() }).strict(),
    counts: z.object({ model_calls: count, usable_requirements: count, passages: count, failed_reviews: count }).strict(),
    tokens: z.object({ input: count, output: count }).strict(),
    duration_ms: count,
  })
  .strict();
export type TailorDiagnostics = z.infer<typeof DiagnosticsSchema>;

export const TailorResponseSchema = z
  .object({
    status: z.enum(["tailored", "nothing_to_tailor"]),
    /** `partial` when time or calls ran out before every bullet was settled. */
    completion: z.enum(["complete", "partial"]),
    bullets: z.array(ReadyBulletSchema),
    left_out: z.array(LeftOutBulletSchema),
    uncovered_requirement_ids: z.array(requirementIdSchema),
    stale_reference_count: count,
    rounds: z.array(RoundSchema),
    diagnostics: DiagnosticsSchema,
  })
  .strict()
  .superRefine((response, ctx) => {
    const left = new Set(response.left_out.map((bullet) => bullet.bullet_id));
    if (response.bullets.some((bullet) => left.has(bullet.bullet_id))) ctx.addIssue({ code: "custom", message: "A bullet with an open objection cannot be ready." });
    const covered = new Set(response.bullets.flatMap((bullet) => bullet.requirement_ids));
    if (response.uncovered_requirement_ids.some((id) => covered.has(id))) ctx.addIssue({ code: "custom", message: "A covered requirement cannot be listed as not covered." });
    if (response.status === "nothing_to_tailor" && response.bullets.length + response.left_out.length > 0) ctx.addIssue({ code: "custom", message: "Nothing to tailor means no bullets." });
  });
export type TailorResponse = z.infer<typeof TailorResponseSchema>;

const KNOWN_FIELDS: Array<[path: (body: Record<string, unknown>) => unknown[], fields: string[]]> = [
  [(body) => [body], ["requirements"]],
  [(body) => listOf(body.requirements), ["requirement_id", "text", "importance", "fit", "key_terms", "evidence"]],
  [(body) => listOf(body.requirements).flatMap((item) => listOf((item as Record<string, unknown> | null)?.evidence)), ["revision_id", "logical_experience_id", "logical_chunk_id"]],
];
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function parseTailorRequest(body: unknown): TailorRequest {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const unsupported = new Set<string>();
    for (const [read, fields] of KNOWN_FIELDS) {
      for (const item of read(body as Record<string, unknown>)) {
        if (item && typeof item === "object") for (const key of Object.keys(item)) if (!fields.includes(key)) unsupported.add(key.slice(0, 60));
      }
    }
    if (unsupported.size > 0) {
      const fields = [...unsupported].sort().slice(0, 10);
      throw new ResumeTailorError("unsupported-request-field", `Unsupported tailoring request field: ${fields.join(", ")}.`, 400, { fields });
    }
  }
  const parsed = TailorRequestSchema.safeParse(body);
  if (!parsed.success) throw new ResumeTailorError("invalid-request", "The tailoring request does not have the expected form.", 400);
  return parsed.data;
}

/** The request for a stored report: its strong and partial requirements, or those of them that are named. */
export function buildTailorRequest(report: Pick<JdFitResponse, "requirements" | "assessments">, requirementIds?: readonly string[]): TailorRequest {
  const assessments = new Map(report.assessments.map((assessment) => [assessment.requirement_id, assessment]));
  return {
    requirements: report.requirements
      .flatMap((requirement) => {
        const assessment = assessments.get(requirement.requirement_id);
        if (!assessment || (assessment.fit !== "strong" && assessment.fit !== "partial")) return [];
        if (requirementIds && !requirementIds.includes(requirement.requirement_id)) return [];
        const evidence = new Map(
          assessment.citations.map(({ revision_id, logical_experience_id, logical_chunk_id }) => [
            `${revision_id}|${logical_experience_id}|${logical_chunk_id}`,
            { revision_id, logical_experience_id, logical_chunk_id },
          ]),
        );
        return [
          {
            requirement_id: requirement.requirement_id,
            text: requirement.text.slice(0, 500),
            importance: requirement.importance,
            fit: assessment.fit,
            key_terms: requirement.key_terms.map((term) => term.slice(0, 200)),
            evidence: [...evidence.values()].slice(0, RESUME_TAILOR_MAX_REFERENCES),
          },
        ];
      })
      .slice(0, RESUME_TAILOR_MAX_REQUIREMENTS),
  };
}
