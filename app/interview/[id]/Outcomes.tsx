import { INTERVIEW } from "@/app/lib/experience/workspace/copy";
import type { InterviewView } from "@/app/lib/gapInterview/contracts";

/** The requirements that ended without an answer, and how. */
export default function Outcomes({ view, className = "" }: { view: InterviewView; className?: string }) {
  const closed = view.requirements.filter((requirement) => requirement.outcome !== "answered");
  if (closed.length === 0) return null;
  return (
    <section aria-labelledby="interview-outcomes" className={className}>
      <h3 id="interview-outcomes" className="font-heading text-title-sm text-ink">
        {INTERVIEW.outcomesTitle}
      </h3>
      <ul className="mt-1 divide-y divide-hairline">
        {closed.map((requirement) => (
          <li key={requirement.requirement_id} className="flex flex-wrap justify-between gap-x-4 py-2 text-body-md">
            <span className="min-w-0 flex-1 basis-56 wrap-anywhere text-ink">{requirement.text}</span>
            <span className="text-ink-secondary">{INTERVIEW.outcomes[requirement.outcome]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
