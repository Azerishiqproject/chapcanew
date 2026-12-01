'use client';
import { useEffect, useState } from 'react';

export const STEP_WAIT_MS = 5000;
function entry(step: string | null, waitSeconds: 0 | 5) { return { step, waitSeconds, deadline: performance.now() + waitSeconds * 1000, seconds: Number(step ? waitSeconds : 0) }; }

/** Starts on entry, including Previous; selections, CAPTCHA dialogs and rerenders do not restart it. */
export function useStepCountdown(step: string | null, waitSeconds: 0 | 5 = 5) {
  const [gate, setGate] = useState(() => entry(step, waitSeconds));
  if (gate.step !== step || gate.waitSeconds !== waitSeconds) setGate(entry(step, waitSeconds));
  useEffect(() => {
    if (!gate.step || gate.waitSeconds === 0) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((gate.deadline - performance.now()) / 1000));
      setGate(previous => previous.seconds === seconds ? previous : { ...previous, seconds });
      if (seconds === 0) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [gate.step, gate.deadline, gate.waitSeconds]);
  return { seconds: gate.seconds, canAdvance: () => step !== null && gate.step === step && performance.now() >= gate.deadline };
}
