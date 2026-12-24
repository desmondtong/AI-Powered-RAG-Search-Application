/** What the user's files already say about the selected requirements, read once when an interview starts. */
import type { ActiveApprovedContentRow } from "../experience/approvedSearch";
import { JdFitDeadline } from "../jdFit/generation";
import { retrieveRequirementEvidence, type JdFitActiveContentRead, type JdFitSearch } from "../jdFit/retrieval";
import { GAP_INTERVIEW_PASSAGES, GAP_INTERVIEW_PASSAGE_CHARACTERS, GAP_INTERVIEW_SEARCH_MS } from "./config";
import type { InterviewState } from "./state";

const MAX_EXPERIENCES = 200;
const LABEL_CHARACTERS = 200;

interface ApprovedExperience {
  key: string;
  title: string;
  role: string | null;
  organization: string | null;
}

function text(field: unknown) {
  const value = (field as { value?: unknown } | null)?.value;
  return typeof value === "string" && value.trim() ? value.trim().slice(0, LABEL_CHARACTERS) : null;
}

function approvedExperiences(rows: ActiveApprovedContentRow[]): ApprovedExperience[] {
  return rows.flatMap((row) => {
    const experiences = (row.approved_json as { experiences?: unknown } | null)?.experiences;
    return (Array.isArray(experiences) ? experiences : []).flatMap((experience: Record<string, unknown>) => {
      const [title, role, organization] = [text(experience.title), text(experience.role), text(experience.organization)];
      const name = title ?? role ?? organization;
      return typeof experience.logical_id === "string" && name ? [{ key: `${row.revision_id}|${experience.logical_id}`, title: name, role, organization }] : [];
    });
  });
}

/**
 * One hybrid search per requirement, plus the user's approved experiences to link answers to. An interview works
 * without either, so a failed read leaves them out instead of stopping the start.
 */
export async function readInterviewEvidence(
  requirements: InterviewState["requirements"],
  reads: { search: JdFitSearch; readActiveContent: JdFitActiveContentRead },
  log: (message: string) => void = console.error,
): Promise<Pick<InterviewState, "evidence" | "experiences">> {
  const deadline = new JdFitDeadline(GAP_INTERVIEW_SEARCH_MS);
  const failed = (what: string) => () => {
    log(`Interview started without ${what}.`);
    return [];
  };
  const [content, found] = await Promise.all([
    deadline.race(reads.readActiveContent(), "interview").catch(failed("the approved experiences")),
    retrieveRequirementEvidence({
      requirements: requirements.map(({ requirement_id, text, importance, category, key_terms, years }) => ({ requirement_id, text, importance, category, key_terms, years, retrieval_query: text, linked_conditions: false })),
      deadline,
      search: reads.search,
      matchCount: GAP_INTERVIEW_PASSAGES,
    }).catch(failed("passages from the files")),
  ]);
  const approved = approvedExperiences(content).slice(0, MAX_EXPERIENCES);
  const ids = new Map(approved.map((experience, index) => [experience.key, `X${index + 1}`]));
  return {
    experiences: approved.map(({ key, ...experience }) => ({ experience_id: ids.get(key)!, ...experience })),
    evidence: Object.fromEntries(
      found.map(({ requirement_id, hits }) => [
        requirement_id,
        hits.slice(0, GAP_INTERVIEW_PASSAGES).map((hit) => ({
          text: hit.child_text.slice(0, GAP_INTERVIEW_PASSAGE_CHARACTERS),
          experience_id: ids.get(`${hit.revision_id}|${hit.logical_experience_id}`) ?? null,
        })),
      ]),
    ),
  };
}
