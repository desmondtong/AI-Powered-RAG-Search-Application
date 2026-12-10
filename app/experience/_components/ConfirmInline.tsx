"use client";

import { useEffect, useId, useRef } from "react";
import { WarningIcon } from "@/app/components/icons";
import { Button } from "./ui";

/**
 * In-page confirmation for destructive actions. Never a native dialog. Escape or Cancel dismisses with no request.
 * An optional third action (`secondaryLabel`/`onSecondary`) sits between confirm and cancel; the leave guard uses it
 * for "Save and leave", and the markup is unchanged when it is absent. `tone="caution"` is for a confirmation that is not
 * destructive (approving with unchecked experiences): amber ground and a primary confirm instead of red.
 * `order="save-first"` (the leave guard, F4) leads with the secondary action as the primary button, then the confirm as
 * red ghost text, then cancel; focus still lands on cancel.
 */
export default function ConfirmInline({
  title,
  body,
  confirmLabel,
  cancelLabel,
  secondaryLabel,
  busy,
  secondaryBusy,
  error,
  onConfirm,
  onSecondary,
  onCancel,
  tone = "destructive",
  order = "confirm-first",
}: {
  tone?: "destructive" | "caution";
  order?: "confirm-first" | "save-first";
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  secondaryLabel?: string;
  busy?: boolean;
  secondaryBusy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onSecondary?: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const anyBusy = Boolean(busy || secondaryBusy);
  const id = useId();
  const titleId = `${id}-title`;
  const bodyId = `${id}-body`;
  const caution = tone === "caution";

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !anyBusy) {
          event.preventDefault();
          onCancel();
        }
      }}
      className={`rounded-panel border p-4 ${caution ? "border-amber-border bg-amber-wash" : "border-red-border bg-red-wash"}`}
    >
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 ${caution ? "text-amber-text" : "text-red"}`}>
          <WarningIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="font-heading text-title-sm text-ink">
            {title}
          </h3>
          <p id={bodyId} className="mt-1 text-body-md text-ink-secondary">
            {body}
          </p>
          {error && (
            <p role="alert" className="mt-2 text-body-md text-red">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {order === "save-first" && secondaryLabel && onSecondary ? (
              <>
                <Button variant="primary" onClick={onSecondary} busy={secondaryBusy} disabled={busy}>
                  {secondaryLabel}
                </Button>
                <Button variant="destructive-ghost" onClick={onConfirm} busy={busy} disabled={secondaryBusy}>
                  {confirmLabel}
                </Button>
              </>
            ) : (
              <>
                <Button variant={caution ? "primary" : "destructive"} onClick={onConfirm} busy={busy} disabled={secondaryBusy}>
                  {confirmLabel}
                </Button>
                {secondaryLabel && onSecondary && (
                  <Button variant="primary" onClick={onSecondary} busy={secondaryBusy} disabled={busy}>
                    {secondaryLabel}
                  </Button>
                )}
              </>
            )}
            <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={anyBusy}>
              {cancelLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
