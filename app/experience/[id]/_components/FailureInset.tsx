"use client";

import { useState } from "react";
import { ErrorIcon } from "@/app/components/icons";
import { FAILURE } from "@/app/lib/experience/workspace/copy";

/**
 * The one statement of a failed stage: the stage label in the header names it, and this inset gives the message the
 * API returned. The error code is for support only, so it sits behind a details disclosure with a copy action.
 */
export default function FailureInset({ message, code }: { message: string; code?: string | null }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div role="alert" className="mt-4 flex items-start gap-3 rounded-panel border border-red-border bg-red-wash p-4">
      <ErrorIcon size={18} className="mt-0.5 shrink-0 text-red" />
      <div className="min-w-0 flex-1">
        <p className="text-body-md text-ink">{message || FAILURE.fallback}</p>
        {code && (
          <details className="group mt-2 text-body-sm text-ink-secondary">
            <summary className="w-fit cursor-pointer rounded-control font-semibold text-ink-secondary hover:text-ink">{FAILURE.details}</summary>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <code className="rounded-control bg-card px-1.5 py-0.5 text-body-sm text-ink">{FAILURE.code(code)}</code>
              <button
                type="button"
                onClick={() => void copy()}
                className="relative hit-44 rounded-control px-1.5 py-0.5 font-semibold text-cobalt hover:bg-card"
              >
                {copied ? FAILURE.copied : FAILURE.copy}
              </button>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
