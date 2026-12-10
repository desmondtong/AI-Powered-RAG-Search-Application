"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Whether Fit Check shows the "Report details" section (F22). Off by default; saved in this browser only. */
export const REPORT_DETAILS_KEY = "jdfit.reportDetails.v1";
const CHANGE_EVENT = "jdfit:report-details";

/** Holds a choice for this page view when the browser refused to store it. */
let unstored: boolean | null = null;

function read(): boolean {
  if (unstored !== null) return unstored;
  try {
    return window.localStorage.getItem(REPORT_DETAILS_KEY) === "on";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === REPORT_DETAILS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** The current choice (false on the server and before hydration) and a setter that applies it at once. */
export function useReportDetails(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(REPORT_DETAILS_KEY, next ? "on" : "off");
      unstored = null;
    } catch {
      unstored = next;
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [on, set];
}
