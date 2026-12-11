import { useEffect, useState } from 'react';

// How long a job's answers stay off once it is shown: a second click meant for the job before never
// answers the one queued behind it (D160's security review).
export const ARMED_AFTER_MS = 800;

// Whether the answers of the job shown may be clicked: not for ARMED_AFTER_MS after a job is shown,
// nor once one was clicked, until the next job is shown — or until the Runner says it did not take
// the answer, the job still waiting: then they are offered again, and `notTaken` says so.
export const useArmed = (
  id: string,
): {
  armed: boolean;
  notTaken: boolean;
  disarm: () => void;
  answered: (taken: boolean) => void;
} => {
  const [armedId, setArmedId] = useState<string | null>(null);
  const [notTaken, setNotTaken] = useState(false);
  useEffect(() => {
    setArmedId(null);
    setNotTaken(false);
    const timer = setTimeout(() => setArmedId(id), ARMED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [id]);
  return {
    armed: armedId === id,
    notTaken,
    disarm: () => {
      setArmedId(null);
      setNotTaken(false);
    },
    answered: (taken: boolean) => {
      setNotTaken(!taken);
      setArmedId(taken ? null : id);
    },
  };
};
