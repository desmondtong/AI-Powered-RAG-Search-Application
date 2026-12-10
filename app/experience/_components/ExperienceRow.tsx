"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type MouseEvent } from "react";
import { ArrowIcon } from "@/app/components/icons";
import { useNotice } from "@/app/components/NoticeProvider";
import {
  ACTION_LABELS,
  DELETE_CONFIRM,
  DROP_ZONE,
  NEW_VERSION,
  NOTICES,
  fileTypeLabel,
  formatFileSize,
  contentCounts,
  formatTimestamp,
} from "@/app/lib/experience/workspace/copy";
import { autostartKey } from "@/app/lib/experience/uploadUi";
import { primaryHref as primaryHrefOf } from "@/app/lib/experience/workspace/listGroups";
import { postNewVersion } from "@/app/lib/experience/workspace/newVersion";
import { toStageView, type StageTone } from "@/app/lib/experience/workspace/stage";
import { readApiErrorMessage, type SourceSummary } from "@/app/lib/experience/workspace/types";
import ConfirmInline from "./ConfirmInline";
import OverflowMenu, { type OverflowItem } from "./OverflowMenu";
import { DotStepper } from "./Stepper";
import { Button, ButtonLink } from "./ui";

export const TONE_TEXT: Record<StageTone, string> = {
  neutral: "text-ink-secondary",
  progress: "text-cobalt",
  attention: "text-amber-text",
  done: "text-green",
  failed: "text-red",
};

/**
 * One experience file on the list: name, meta line, six-dot stepper, stage label, helper, at most one primary
 * button and an overflow menu. The whole row opens the file page; a primary button appears only while the file is
 * waiting on the user, and every stage action runs on the file page.
 */
export default function ExperienceRow({
  source,
  onChanged,
  primary: isPrimary = true,
}: {
  source: SourceSummary;
  onChanged: () => Promise<unknown>;
  /** Only the first row of "Needs you" shows its action as a primary button (F18). */
  primary?: boolean;
}) {
  const view = toStageView(source);
  const href = `/experience/${source.id}`;
  const router = useRouter();
  const [confirming, setConfirming] = useState<null | "delete" | "retry-delete">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notice = useNotice();
  // Looked up by id when chosen, so no ref is read while rendering the menu.
  const versionInputId = useId();
  const [versionError, setVersionError] = useState<{ message: string; duplicate: { id: string; name: string } | null } | null>(null);

  /** "Upload new version" from the row: swap the file, then open the file page, which starts extract and parse. */
  const uploadVersion = async (file: File) => {
    setBusy(true);
    setVersionError(null);
    const result = await postNewVersion(source.id, file);
    setBusy(false);
    if (!result.ok) {
      setVersionError({ message: result.message, duplicate: result.duplicate });
      return;
    }
    try {
      sessionStorage.setItem(autostartKey(source.id), "1");
    } catch {
      // Without storage the file page offers "Start processing" instead.
    }
    router.push(`/experience/${source.id}`);
  };

  /** The row is the link by delegation: its own controls and a text selection keep their behaviour (design Decision 3). */
  const openFromRow = (event: MouseEvent<HTMLLIElement>) => {
    if ((event.target as HTMLElement).closest("a, button, [role='menu']")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    router.push(href);
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/experiences/${source.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(readApiErrorMessage(data, "The file could not be deleted."));
        return;
      }
      setConfirming(null);
      await onChanged();
      if (data?.status === "cleanup-pending") notice.info(NOTICES.deletedPending(source.file_name));
      else notice.success(NOTICES.deleted(source.file_name));
    } catch {
      setError("The file could not be deleted. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const overflow: OverflowItem[] = [{ id: "open", label: ACTION_LABELS.open, href }];
  for (const item of view.overflow) {
    if (item.id === "download-original") {
      overflow.push({ id: item.id, label: item.label, href: `/api/experiences/${source.id}/file`, download: true });
    } else if (item.id === "upload-version") {
      overflow.push({ id: item.id, label: item.label, disabled: busy, onSelect: () => (document.getElementById(versionInputId) as HTMLInputElement | null)?.click() });
    } else if (item.id === "delete") {
      overflow.push({ id: item.id, label: item.label, destructive: true, onSelect: () => setConfirming("delete") });
    }
  }

  const primaryHref = primaryHrefOf(source, view);
  // A draft's review instruction is stated once by its group, not on every row.
  const helper = source.status === "draft" ? "" : view.helper;
  const dated = view.metaFact ?? (source.updated_at ? `Updated ${formatTimestamp(source.updated_at)}` : "");
  const counts =
    typeof source.experience_count === "number" && typeof source.evidence_count === "number"
      ? contentCounts(source.experience_count, source.evidence_count)
      : null;
  const meta = [counts ?? fileTypeLabel(source.file_type, source.file_name), counts ? null : formatFileSize(source.file_size), dated]
    .filter(Boolean)
    .join(" · ");

  return (
    <li onClick={openFromRow} className="relative cursor-pointer rounded-panel border border-hairline bg-card p-4 transition-colors hover:border-hairline-strong sm:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        {/* Below md the overflow button is pinned top-right (F19), so the name line leaves room for it. */}
        <div className="min-w-0 flex-1 max-md:pr-10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={href} className="min-w-0 truncate font-heading text-title-sm text-ink hover:text-cobalt">
              {source.file_name}
            </Link>
            <DotStepper steps={view.steps} />
          </div>
          <p className="mt-0.5 text-body-sm text-ink-muted">{meta}</p>
          <p className={`mt-2 text-body-md font-semibold ${TONE_TEXT[view.tone]}`}>{view.label}</p>
          {helper && <p className="text-body-sm text-ink-secondary">{helper}</p>}
        </div>
        <div className={`flex shrink-0 items-center gap-2 ${view.primary ? "" : "max-md:contents"}`}>
          {view.primary?.id === "retry-delete" ? (
            <Button variant={isPrimary ? "primary" : "secondary"} onClick={() => setConfirming("retry-delete")} disabled={busy}>
              {view.primary.label}
            </Button>
          ) : view.primary ? (
            <ButtonLink href={primaryHref} variant={isPrimary ? "primary" : "secondary"}>
              {view.primary.label}
              <ArrowIcon size={16} />
            </ButtonLink>
          ) : null}
          {view.primary?.id === "retry-delete" ? null : (
            <div className="max-md:absolute max-md:right-3 max-md:top-3">
              <OverflowMenu items={overflow} label={`More actions for ${source.file_name}`} />
            </div>
          )}
        </div>
      </div>
      <input
        id={versionInputId}
        type="file"
        accept={DROP_ZONE.accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void uploadVersion(file);
        }}
      />
      {busy && !confirming && <p className="mt-3 text-body-sm text-ink-secondary">{NEW_VERSION.uploading}</p>}
      {versionError && (
        <p role="alert" className="mt-3 text-body-md text-red" onClick={(event) => event.stopPropagation()}>
          {versionError.message}
          {versionError.duplicate && (
            <>
              {" "}
              <Link href={`/experience/${versionError.duplicate.id}`} className="font-semibold text-cobalt hover:underline">
                {NEW_VERSION.openDuplicate}
              </Link>
            </>
          )}
        </p>
      )}
      {confirming && (
        // The confirmation lives inside the row; a click on its text must not open the file page.
        <div className="mt-4" onClick={(event) => event.stopPropagation()}>
          <ConfirmInline
            title={confirming === "retry-delete" ? DELETE_CONFIRM.retryTitle : DELETE_CONFIRM.title(source.file_name)}
            body={confirming === "retry-delete" ? DELETE_CONFIRM.retryBody : DELETE_CONFIRM.body}
            confirmLabel={confirming === "retry-delete" ? DELETE_CONFIRM.retryConfirm : DELETE_CONFIRM.confirm}
            cancelLabel={DELETE_CONFIRM.cancel}
            busy={busy}
            error={error}
            onConfirm={() => void remove()}
            onCancel={() => {
              setConfirming(null);
              setError(null);
            }}
          />
        </div>
      )}
    </li>
  );
}
