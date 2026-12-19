"use client";

import { useSyncExternalStore } from "react";

/** What the demo banner learned from the server: present only on the public demo service. */
export interface DemoMode {
  expiresAt: string | null;
}

let current: DemoMode | null = null;
const listeners = new Set<() => void>();

/** Called by the demo banner once it renders; components elsewhere on the page then show their demo parts. */
export function publishDemoMode(mode: DemoMode | null) {
  current = mode;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The demo mode, or null on the owner service (and until the banner has streamed in). */
export function useDemoMode(): DemoMode | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
