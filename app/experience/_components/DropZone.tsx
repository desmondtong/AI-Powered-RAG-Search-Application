"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { ErrorIcon, UploadIcon, WarningIcon } from "@/app/components/icons";
import { useNotice } from "@/app/components/NoticeProvider";
import { useWorkspaceSummary } from "@/app/components/WorkspaceSummaryProvider";
import { useDemoMode } from "@/app/components/demoMode";
import { BATCH, DEMO, DROP_ZONE, NOTICES } from "@/app/lib/experience/workspace/copy";
import {
  autostartKey,
  getDocumentsUploadConfig,
  getDocumentsUploadErrorMessage,
  isDocumentsUploadSuccess,
  oversizedUploadMessage,
  pickedFiles,
  shouldAutostart,
  uploadedSourceId,
} from "@/app/lib/experience/uploadUi";
import { BatchStatus, type useBatchRun } from "./BatchRun";
import { Button } from "./ui";

type BatchState = keyof typeof DROP_ZONE.batchState;
interface BatchItem {
  name: string;
  state: BatchState;
  sourceId?: string;
  message?: string;
}

const BATCH_TONE: Record<BatchState, string> = {
  waiting: "text-ink-muted",
  uploading: "text-cobalt",
  done: "text-green",
  failed: "text-red",
};

/**
 * Inline DOCX/PDF upload. No modal: errors stay in place and the zone stays usable. One file opens its page, and
 * only a new upload that is still `uploaded` hands the page a one-time key to start processing. Two or more files
 * upload one after another with a status per file and stay on the list; "Process all" then extracts and parses them
 * one at a time (F17).
 */
export default function DropZone({ batch }: { batch: ReturnType<typeof useBatchRun> }) {
  const config = getDocumentsUploadConfig("experience");
  const router = useRouter();
  const { refresh } = useWorkspaceSummary();
  const notice = useNotice();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<BatchItem[]>([]);
  const titleId = useId();
  const errorId = useId();
  const processing = batch.run?.kind === "process";
  const demo = useDemoMode();
  const noticeId = useId();
  const uploadedItems = uploads.filter((item) => item.state === "done" && item.sourceId);
  // Two or more new uploads, nothing uploading, and no processing run yet: offer Process all.
  const canProcessAll = !uploading && !processing && uploadedItems.length >= 2;
  const processAll = () =>
    void batch.start(
      "process",
      uploadedItems.map((item) => ({ id: item.sourceId!, name: item.name, state: "waiting" })),
    );

  const resetInput = () => {
    if (inputRef.current) inputRef.current.value = "";
  };

  const uploadSingle = async (file: File) => {
    // Oversized files never leave the browser: the hosting front end would refuse very large bodies with its own
    // non-JSON error before the server's limit check could answer.
    const tooLarge = oversizedUploadMessage(file);
    if (tooLarge) {
      setError(tooLarge);
      resetInput();
      return;
    }
    setError(null);
    setUploads([]);
    setUploading(file.name);
    try {
      const result = await send(file);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      const { sourceId, body } = result;
      void refresh();
      notice.success(NOTICES.uploaded(file.name));
      if (shouldAutostart(body)) {
        try {
          sessionStorage.setItem(autostartKey(sourceId), "1");
        } catch {
          // Without storage the file page shows "Continue processing" instead of starting on its own.
        }
      }
      router.push(`/experience/${sourceId}`);
    } finally {
      setUploading(null);
      resetInput();
    }
  };

  const uploadMany = async (files: File[]) => {
    setError(null);
    const items: BatchItem[] = files.map((file) => ({ name: file.name, state: "waiting" }));
    const update = (index: number, patch: Partial<BatchItem>) => {
      items[index] = { ...items[index], ...patch };
      setUploads([...items]);
    };
    setUploads([...items]);
    setUploading(files.map((file) => file.name).join(", "));
    let uploaded = 0;
    try {
      for (const [index, file] of files.entries()) {
        const tooLarge = oversizedUploadMessage(file);
        if (tooLarge) {
          update(index, { state: "failed", message: tooLarge });
          continue;
        }
        update(index, { state: "uploading" });
        const result = await send(file);
        if ("error" in result) {
          update(index, { state: "failed", message: result.error });
          continue;
        }
        uploaded++;
        update(index, { state: "done", sourceId: result.sourceId });
        void refresh();
      }
      if (uploaded > 0) notice.success(DROP_ZONE.batchDone(uploaded, files.length));
    } finally {
      setUploading(null);
      resetInput();
    }
  };

  /** One upload request. Never throws: a network failure comes back as an error message. */
  const send = async (file: File): Promise<{ sourceId: string; body: unknown } | { error: string }> => {
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await fetch(config.endpoint, { method: "POST", body: formData });
      const body = await response.json().catch(() => null);
      const sourceId = uploadedSourceId(body);
      if (!response.ok || !isDocumentsUploadSuccess("experience", body) || !sourceId) {
        return { error: getDocumentsUploadErrorMessage(body) };
      }
      return { sourceId, body };
    } catch {
      return { error: "Upload failed. Check your connection and try again." };
    }
  };

  const upload = (files: File[]) => {
    if (files.length === 0 || uploading) return;
    void (files.length === 1 ? uploadSingle(files[0]) : uploadMany(files));
  };

  /** Demo only: the bundled fictional sample goes through the normal upload path, like a chosen file. */
  const uploadSample = async () => {
    if (uploading) return;
    try {
      const response = await fetch(`/demo/${DEMO.sampleFileName}`);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      upload([new File([blob], DEMO.sampleFileName, { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })]);
    } catch {
      setError(DEMO.sampleFailed);
    }
  };

  return (
    <section
      aria-labelledby={titleId}
      aria-describedby={[demo ? noticeId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined}
      aria-busy={Boolean(uploading)}
      onDragOver={(event) => {
        event.preventDefault();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        upload(pickedFiles(event.dataTransfer.files));
      }}
      className={`rounded-panel border-2 border-dashed p-4 transition-colors sm:p-6 pointer-coarse:border-solid ${
        dragging ? "border-cobalt bg-evidence-wash" : error ? "border-red-border bg-card" : "border-hairline bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        {/* The tile only frames a drop target; phones and touch screens get a compact chooser with the icon inline. */}
        <span aria-hidden className="hidden size-11 shrink-0 place-items-center rounded-panel bg-evidence-wash text-cobalt sm:pointer-fine:grid">
          <UploadIcon size={22} />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 id={titleId} className="flex items-center gap-2 font-heading text-title-sm text-ink">
            <UploadIcon size={18} aria-hidden className="shrink-0 text-cobalt sm:pointer-fine:hidden" />
            {config.title}
          </h2>
          <p className="hidden text-body-md text-ink-secondary sm:pointer-fine:block">{demo ? DEMO.body : config.body}</p>
          <p className="text-body-md text-ink-secondary sm:pointer-fine:hidden">{demo ? DEMO.bodyTouch : DROP_ZONE.bodyTouch}</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={config.accept}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => upload(pickedFiles(event.target.files))}
        />
        {demo && (
          <Button variant="secondary" onClick={() => void uploadSample()} disabled={Boolean(uploading)} className="max-sm:w-full">
            {DEMO.sampleFile}
          </Button>
        )}
        {canProcessAll && (
          <Button variant="primary" onClick={processAll} className="max-sm:w-full">
            {BATCH.processAll}
          </Button>
        )}
        <Button
          variant={canProcessAll ? "secondary" : "primary"}
          onClick={() => inputRef.current?.click()}
          busy={Boolean(uploading)}
          className="max-sm:w-full"
        >
          <UploadIcon size={16} />
          {uploading ? config.uploadingLabel : config.browseLabel}
        </Button>
      </div>
      {demo && (
        <p id={noticeId} className="mt-3 flex items-start gap-2 rounded-control border border-amber-border bg-amber-wash px-3 py-2 text-body-sm text-ink">
          <WarningIcon size={16} className="mt-0.5 shrink-0 text-amber-text" aria-hidden />
          {DEMO.uploadNotice}
        </p>
      )}
      <div aria-live="polite" className="empty:hidden">
        {uploading && uploads.length === 0 && <p className="mt-3 text-body-md text-ink-secondary">Uploading {uploading}…</p>}
      </div>
      {processing ? (
        <BatchStatus batch={batch} />
      ) : (
        uploads.length > 0 && (
          <div className="mt-4 border-t border-hairline pt-3">
            <h3 className="text-label-md font-semibold text-ink-secondary">{DROP_ZONE.batchTitle}</h3>
            <ul aria-live="polite" className="mt-1 divide-y divide-hairline">
              {uploads.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 text-body-md">
                  <span className="min-w-0 flex-1 truncate text-ink">{item.name}</span>
                  <span className={`text-body-sm font-semibold ${BATCH_TONE[item.state]}`}>{DROP_ZONE.batchState[item.state]}</span>
                  {item.sourceId && (
                    <Link href={`/experience/${item.sourceId}`} className="text-body-sm font-semibold text-cobalt hover:underline">
                      Open
                    </Link>
                  )}
                  {item.message && <span className="basis-full text-body-sm text-red">{item.message}</span>}
                </li>
              ))}
            </ul>
          </div>
        )
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-3 flex items-start gap-2 text-body-md text-red">
          <ErrorIcon size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </section>
  );
}
