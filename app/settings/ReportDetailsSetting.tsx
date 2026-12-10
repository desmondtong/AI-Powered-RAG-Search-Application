"use client";

import { Switch } from "@base-ui/react/switch";
import { useReportDetails } from "@/app/components/useReportDetails";
import { SETTINGS_PAGE } from "@/app/lib/experience/workspace/copy";

/** One switch for the Fit Check "Report details" section (F22). Applies at once; no save button. */
export default function ReportDetailsSetting() {
  const [on, setOn] = useReportDetails();
  return (
    <section aria-labelledby="report-details-title" className="mt-6 rounded-panel border border-hairline bg-card p-6">
      <h2 id="report-details-title" className="font-heading text-headline-md text-ink">
        {SETTINGS_PAGE.fitCheckTitle}
      </h2>
      <label className="mt-4 flex cursor-pointer items-start justify-between gap-4">
        <span>
          <span className="block text-body-md font-semibold text-ink">{SETTINGS_PAGE.reportDetailsLabel}</span>
          <span id="report-details-hint" className="block text-body-sm text-ink-secondary">
            {SETTINGS_PAGE.reportDetailsHint}
          </span>
        </span>
        <Switch.Root
          checked={on}
          onCheckedChange={setOn}
          aria-describedby="report-details-hint"
          className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-hairline-strong bg-subtle transition-colors data-checked:border-cobalt data-checked:bg-cobalt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
        >
          <Switch.Thumb className="ml-0.5 block size-4.5 rounded-full bg-card shadow-sm transition-transform data-checked:translate-x-5 motion-reduce:transition-none" />
        </Switch.Root>
      </label>
    </section>
  );
}
