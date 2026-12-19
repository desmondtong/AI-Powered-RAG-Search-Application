"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DEMO } from "@/app/lib/experience/workspace/copy";
import { DEMO_RENEWED_COOKIE } from "@/app/lib/workspace/constants";
import { ClockIcon, CloseIcon } from "./icons";
import { publishDemoMode } from "./demoMode";

const noSubscription = () => () => {};

function formatExpiry(expiresAt: string | null) {
  if (!expiresAt) return null;
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return null;
  return `on ${date.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
}

export default function DemoBannerView({ hasWorkspace, expiresAt, renewed }: { hasWorkspace: boolean; expiresAt: string | null; renewed: boolean }) {
  const [showRenewed, setShowRenewed] = useState(renewed);
  // Formatted in the visitor's own time zone, so the server render leaves it out and hydration fills it in.
  const expiry = useSyncExternalStore(noSubscription, () => formatExpiry(expiresAt), () => null);

  useEffect(() => {
    publishDemoMode({ expiresAt });
    return () => publishDemoMode(null);
  }, [expiresAt]);

  useEffect(() => {
    // The notice is one-time: clear its cookie as soon as it has been shown.
    if (renewed) document.cookie = `${DEMO_RENEWED_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
  }, [renewed]);

  return (
    <div role="region" aria-label={DEMO.bannerLabel} className="border-b border-evidence-border bg-evidence-wash print:hidden">
      <div className="mx-auto flex max-w-[1536px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-body-sm text-ink sm:px-6">
        <span className="rounded-full bg-cobalt px-2 py-0.5 text-label-md font-semibold text-on-cobalt">{DEMO.bannerLabel}</span>
        <p className="min-w-0 flex-1 basis-64">
          {DEMO.banner}
          {hasWorkspace && expiry && (
            <span className="ml-1 inline-flex items-center gap-1 text-ink-secondary">
              <ClockIcon size={14} aria-hidden className="shrink-0" />
              {DEMO.expires(expiry)}
            </span>
          )}
        </p>
      </div>
      {showRenewed && (
        <div role="status" className="border-t border-evidence-border">
          <div className="mx-auto flex max-w-[1536px] items-center gap-3 px-4 py-2 text-body-sm text-ink sm:px-6">
            <p className="min-w-0 flex-1">{DEMO.expiredNotice}</p>
            <button
              type="button"
              onClick={() => setShowRenewed(false)}
              aria-label={DEMO.dismiss}
              className="grid size-8 shrink-0 place-items-center rounded-control text-ink-secondary hover:bg-subtle hover:text-ink"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
