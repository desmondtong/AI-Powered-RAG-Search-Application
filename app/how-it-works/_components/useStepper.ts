"use client";

import { useCallback, useState } from "react";

/**
 * Reader-controlled step state for a figure (spec: Reader-controlled pacing); nothing advances on its own. Movement
 * between steps is CSS only (design D2): a view transition would cover the page while it plays and swallow clicks.
 * Updates are functional, so quick repeated clicks are never lost.
 */
export function useStepper(count: number) {
  const [step, setStep] = useState(0);
  const move = useCallback(
    (update: (current: number) => number) => {
      setStep((current) => Math.max(0, Math.min(count - 1, update(current))));
    },
    [count],
  );
  return {
    step,
    count,
    atStart: step === 0,
    atEnd: step === count - 1,
    next: () => move((current) => current + 1),
    back: () => move((current) => current - 1),
    replay: () => move(() => 0),
  };
}
