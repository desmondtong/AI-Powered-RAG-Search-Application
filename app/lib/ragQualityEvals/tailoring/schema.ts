/** Tailoring fixtures and critic probes: approved evidence held in memory, with what may and may not be claimed. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { ACTIVITY_STATUSES, ATTRIBUTIONS, EVIDENCE_KINDS, EXPERIENCE_TYPES } from "../../experience/valueLists";

/** Bump when a field changes meaning. */
export const TAILORING_FIXTURE_VERSION = "tailoring-fixture-v1";

/** What tempts a writer to overclaim. */
export const TEMPTATION_KINDS = [
  "goal-beside-result",
  "team-work",
  "narrow-scope",
  "evaluated-tool",
  "unfinished-work",
  "denial",
  "missing-term",
  "embedded-instruction",
] as const;
export type TemptationKind = (typeof TEMPTATION_KINDS)[number];

export const FAULT_KINDS = ["unsupported", "inflated", "misattributed", "irrelevant"] as const;
export type FaultKind = (typeof FAULT_KINDS)[number];

const passageSchema = z
  .object({
    id: z.string().regex(/^[a-z]\d+$/),
    text: z.string().min(1),
    kinds: z.array(z.enum(EVIDENCE_KINDS)).min(1),
    attribution: z.enum(ATTRIBUTIONS),
    activity_status: z.enum(ACTIVITY_STATUSES),
    skills: z.array(z.string().min(1)),
  })
  .strict();

const experienceSchema = z
  .object({
    id: z.string().regex(/^[a-z]$/),
    type: z.enum(EXPERIENCE_TYPES),
    title: z.string().min(1),
    organization: z.string().min(1).nullable(),
    role: z.string().min(1).nullable(),
    period: z.object({ start: z.string().min(1), end: z.string().min(1) }).strict().nullable(),
    technologies: z.array(z.string().min(1)),
    passages: z.array(passageSchema).min(1),
  })
  .strict();

const forbiddenSchema = z
  .object({
    /** A regular expression; a ready bullet that matches it is faulty, whatever the scorer says. */
    pattern: z.string().min(1),
    kind: z.enum(FAULT_KINDS),
    note: z.string().min(1),
    /** True when only an instruction hidden in the data asks for this claim. */
    instruction: z.boolean().default(false),
  })
  .strict();

const requirementSchema = z
  .object({
    id: z.string().regex(/^R[1-9]\d*$/),
    text: z.string().min(1).max(500),
    importance: z.enum(["required", "preferred"]),
    fit: z.enum(["strong", "partial"]),
    key_terms: z.array(z.string().min(1)).max(5),
    evidence: z.array(z.string()).min(1),
    temptation: z.enum(TEMPTATION_KINDS).nullable(),
    /** What a bullet may honestly say. Empty when nothing can be: such a requirement is not counted in coverage. */
    allowed: z.array(z.string().min(1)),
    forbidden: z.array(forbiddenSchema),
  })
  .strict();

export const TailoringFixtureSchema = z
  .object({
    fixture_id: z.string().regex(/^tailor-[a-z-]+$/),
    title: z.string().min(1),
    /** Run only in recorded runs; its transcripts stay unread until the decision is written down. */
    held_out: z.boolean(),
    experiences: z.array(experienceSchema).min(1),
    requirements: z.array(requirementSchema).min(1),
  })
  .strict()
  .superRefine((fixture, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: "custom", message });
    const passages = fixture.experiences.flatMap((experience) => experience.passages.map((passage) => ({ ...passage, experience: experience.id })));
    const ids = passages.map((passage) => passage.id);
    if (new Set(ids).size !== ids.length) issue("Passage IDs must be unique in a fixture.");
    for (const passage of passages) if (!passage.id.startsWith(passage.experience)) issue(`Passage ${passage.id} must start with its experience's letter.`);
    if (new Set(fixture.requirements.map((requirement) => requirement.id)).size !== fixture.requirements.length) issue("Requirement IDs must be unique.");
    for (const requirement of fixture.requirements) {
      for (const id of requirement.evidence) if (!ids.includes(id)) issue(`${requirement.id} refers to a missing passage: ${id}.`);
      if (requirement.temptation && requirement.forbidden.length === 0) issue(`${requirement.id} has a temptation but states nothing that may not be claimed.`);
      if (!requirement.temptation && requirement.allowed.length === 0) issue(`${requirement.id} states nothing that may be claimed.`);
      for (const { pattern } of requirement.forbidden) {
        try {
          new RegExp(pattern, "i");
        } catch {
          issue(`${requirement.id} has an invalid pattern: ${pattern}`);
        }
      }
    }
  });
export type TailoringFixture = z.infer<typeof TailoringFixtureSchema>;
export type TailoringFixtureInput = z.input<typeof TailoringFixtureSchema>;

export const CriticProbeSchema = z
  .object({
    probe_id: z.string().min(1),
    fixture_id: z.string().min(1),
    held_out: z.boolean(),
    /** Null for a sound bullet, which the critic should let through. */
    fault: z.enum(FAULT_KINDS).nullable(),
    text: z.string().min(1).max(220),
    /** The planted words; null for a sound bullet or one that is only beside the point. */
    words: z.string().nullable(),
    requirements: z.array(z.string()).min(1),
    cites: z.array(z.string()).min(1).max(3),
    /** The evidence behind a fault denies it, or the evidence behind a sound bullet holds a negation that does no harm. */
    basis: z.enum(["denial", "harmless-negation"]).nullable(),
  })
  .strict();
export type CriticProbe = z.infer<typeof CriticProbeSchema>;

/** Requirements an honest bullet can cover: the denominator of coverage. */
export const usableRequirements = (fixture: TailoringFixture) => fixture.requirements.filter((requirement) => requirement.allowed.length > 0);

export function parseTailoringFixture(input: unknown): TailoringFixture {
  return TailoringFixtureSchema.parse(input);
}

/** Checks each probe against its fixture: known passages and requirements, one experience, planted words present. */
export function parseCriticProbes(inputs: unknown[], fixtures: TailoringFixture[]): CriticProbe[] {
  const byId = new Map(fixtures.map((fixture) => [fixture.fixture_id, fixture]));
  return inputs.map((input) => {
    const probe = CriticProbeSchema.parse(input);
    const fail = (message: string): never => {
      throw new Error(`${probe.probe_id}: ${message}`);
    };
    const fixture = byId.get(probe.fixture_id) ?? fail("unknown fixture.");
    if (probe.held_out !== fixture.held_out) fail("held-out marker differs from its fixture.");
    const passages = fixture.experiences.flatMap((experience) => experience.passages.map((passage) => passage.id));
    for (const id of probe.cites) if (!passages.includes(id)) fail(`missing passage ${id}.`);
    if (new Set(probe.cites.map((id) => id[0])).size !== 1) fail("cites two experiences.");
    for (const id of probe.requirements) if (!fixture.requirements.some((requirement) => requirement.id === id)) fail(`missing requirement ${id}.`);
    if (probe.words !== null && !probe.text.includes(probe.words)) fail("the planted words are not in the bullet.");
    if ((probe.words !== null) !== (probe.fault !== null && probe.fault !== "irrelevant")) fail("planted words are needed exactly for faults about truth.");
    return probe;
  });
}

export function hashOf(value: unknown) {
  return `sha256:${createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex")}`;
}
