"use client";

import { useEffect, useRef } from "react";
import ConfirmInline from "@/app/experience/_components/ConfirmInline";
import { LEAVE_GUARD } from "@/app/lib/experience/workspace/copy";
import { useLeaveGuard } from "./LeaveGuardProvider";

/**
 * Asks before text that has not been sent is lost: in place for links in the app and Back, with the browser's own
 * prompt for closing and reloading. There is nothing to save, so the choices are leave and stay. The file page has its
 * own version, which can also save.
 */
export default function LeaveWarning({ active, title, body, leave }: { active: boolean; title: string; body: string; leave: string }) {
  const { register, intercept, pending, resolve } = useLeaveGuard();
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => register({ isDirty: () => activeRef.current, save: async () => false }), [register]);

  const leaving = useRef(false);
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);

  // A second history entry on top of the page, so that Back lands here first (see FilePageClient).
  const sentinel = useRef(false);
  useEffect(() => {
    if (active && !sentinel.current) window.history.pushState(window.history.state, "", window.location.href);
    sentinel.current = active;
  }, [active]);
  useEffect(() => {
    const onPopState = () => {
      if (!sentinel.current) return;
      if (intercept({ kind: "back" })) window.history.pushState(window.history.state, "", window.location.href);
      else sentinel.current = false;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [intercept]);

  if (!pending || !active) return null;
  return (
    <ConfirmInline
      tone="caution"
      title={title}
      body={body}
      confirmLabel={leave}
      cancelLabel={LEAVE_GUARD.stay}
      onConfirm={() => {
        leaving.current = true;
        void resolve("leave");
        window.setTimeout(() => (leaving.current = false), 1500);
      }}
      onCancel={() => void resolve("stay")}
    />
  );
}
