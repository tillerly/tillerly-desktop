import { useEffect, useState } from 'react';

// How long a request's answers stay off once it is shown: a click meant for the request before —
// answered elsewhere a moment ago — never answers the one that took its place (as the Runner app's
// Confirm window does, D160).
export const ARMED_AFTER_MS = 800;

// Whether the answers of the request shown may be clicked: not for ARMED_AFTER_MS after it is shown,
// nor while an answer to it is on its way; offered again when that answer is refused.
export const useArmed = (id: string): { armed: boolean; disarm: () => void; rearm: () => void } => {
  const [armedId, setArmedId] = useState<string | null>(null);
  useEffect(() => {
    setArmedId(null);
    const timer = setTimeout(() => setArmedId(id), ARMED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [id]);
  return {
    armed: armedId === id,
    disarm: () => setArmedId(null),
    // Another request shown since, and armed, stays so: the refusal was the one before's.
    rearm: () => setArmedId((current) => current ?? id),
  };
};
