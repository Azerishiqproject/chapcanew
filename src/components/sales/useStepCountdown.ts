'use client';
import { useEffect, useState } from 'react';

export const STEP_WAIT_MS = 5000;
function entry(step: string | null) { return { step, deadline: performance.now() + STEP_WAIT_MS, seconds: step ? 5 : 0 }; }

/** Starts on entry, including Previous; selections, CAPTCHA dialogs and rerenders do not restart it. */
export function useStepCountdown(step: string | null) {
  const [gate, setGate] = useState(() => entry(step));
  if (gate.step !== step) setGate(entry(step));
  useEffect(() => {
    if (!gate.step) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((gate.deadline - performance.now()) / 1000));
      setGate(previous => previous.seconds === seconds ? previous : { ...previous, seconds });
      if (seconds === 0) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [gate.step, gate.deadline]);
  return { seconds: gate.seconds, canAdvance: () => step !== null && gate.step === step && performance.now() >= gate.deadline };
}
