"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLeaveGuard } from "@/app/components/LeaveGuardProvider";
import type { StageView } from "@/app/lib/experience/workspace/stage";
import { TONE_TEXT } from "../../_components/ExperienceRow";
import OverflowMenu, {
  type OverflowItem,
} from "../../_components/OverflowMenu";
import { PillStepper } from "../../_components/Stepper";
import { Disclosure } from "../../_components/ui";

/**
 * One header for every stage: stepper pills, the stage label, at most one guidance sentence, one primary action and
 * everything else in the overflow menu. `compact` (review) swaps it below `lg` for a 48 px sticky bar with the file
 * name, the stage label, the primary and the overflow menu, and puts the stepper and guidance in a disclosure (F16).
 */
export default function StageHeader({
  fileName,
  meta,
  view,
  label,
  guidance,
  detail,
  primary,
  secondary,
  status,
  overflow,
  compact = false,
}: {
  fileName: string;
  meta: string;
  view: StageView;
  label: string;
  guidance: string;
  detail?: ReactNode;
  primary: ReactNode;
  secondary?: ReactNode;
  status?: ReactNode;
  overflow: OverflowItem[];
  compact?: boolean;
}) {
  const { intercept } = useLeaveGuard();
  return (
    <>
      {compact && (
        <>
          <header
            data-compact-header
            className="sticky top-14 z-20 -mx-4 flex h-12 items-center gap-2 border-b border-hairline bg-card px-4 sm:-mx-6 sm:px-6 lg:hidden"
          >
            <div className="min-w-0 flex-1 leading-tight">
              <h1 className="truncate font-heading text-body-md font-semibold text-ink">
                {fileName}
              </h1>
              <p className={`truncate text-label-md ${TONE_TEXT[view.tone]}`}>
                {label}
              </p>
            </div>
            {primary}
            <OverflowMenu
              items={overflow}
              label={`More actions for ${fileName}`}
            />
          </header>
          <div className="mt-3 lg:hidden">
            <Disclosure title="Stage details" className="bg-card">
              <PillStepper steps={view.steps} />
              {guidance && (
                <p className="mt-3 text-body-md text-ink-secondary">
                  {guidance}
                </p>
              )}
              {detail}
            </Disclosure>
          </div>
        </>
      )}
      <header
        className={`rounded-panel border border-hairline bg-card p-4 sm:p-6 ${compact ? "max-lg:hidden" : ""}`}
      >
        <nav aria-label="Breadcrumb" className="text-body-sm text-ink-muted">
          <Link
            href="/experience"
            onNavigate={(event) => {
              if (intercept("/experience")) event.preventDefault();
            }}
            className="hover:text-cobalt"
          >
            Experience
          </Link>
          <span aria-hidden> / </span>
          <span className="text-ink-secondary">{fileName}</span>
        </nav>
        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="break-words font-heading text-headline-lg text-ink">
              {fileName}
            </h1>
            <p className="text-body-sm text-ink-muted">{meta}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {status}
            {secondary}
            {primary}
            <OverflowMenu
              items={overflow}
              label={`More actions for ${fileName}`}
            />
          </div>
        </div>
        <div className="mt-4">
          <PillStepper steps={view.steps} />
        </div>
        <p
          className={`mt-4 text-title-sm font-semibold ${TONE_TEXT[view.tone]}`}
        >
          {label}
        </p>
        {guidance && (
          <p className="mt-1 max-w-3xl text-body-md text-ink-secondary">
            {guidance}
          </p>
        )}
        {detail}
      </header>
    </>
  );
}
