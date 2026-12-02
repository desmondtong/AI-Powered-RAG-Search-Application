import { WarningIcon } from "@/app/components/icons";
import { PAGE } from "@/app/lib/pipelineExplainer/content";

/** A misconception callout: the wrong assumption, then what actually happens. */
export function Callout({ wrong, right }: { wrong: string; right: string }) {
  return (
    <aside aria-label={PAGE.misconception} className="my-4 rounded-panel border border-amber-border bg-amber-wash p-4">
      <p className="flex items-center gap-2 text-label-caps uppercase text-amber-text">
        <WarningIcon size={14} /> {PAGE.misconception}
      </p>
      <p className="mt-2 text-body-md text-ink">
        <span className="font-semibold">You might think:</span> {wrong}
      </p>
      <p className="mt-1 text-body-md text-ink">
        <span className="font-semibold">Actually:</span> {right}
      </p>
    </aside>
  );
}

/** Collapsed-by-default detail beyond the main explanation. */
export function GoDeeper({ title, paragraphs, children }: { title: string; paragraphs?: readonly string[]; children?: React.ReactNode }) {
  return (
    <details className="group my-4 rounded-panel border border-hairline bg-subtle">
      <summary className="cursor-pointer list-none px-4 py-3 text-body-md font-semibold text-cobalt hover:text-cobalt-hover">
        <span aria-hidden className="mr-2 inline-block transition-transform duration-200 group-open:rotate-90">›</span>
        {PAGE.goDeeper}: {title}
      </summary>
      <div className="space-y-2 px-4 pb-4 text-body-md text-ink-secondary">
        {paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {children}
      </div>
    </details>
  );
}
