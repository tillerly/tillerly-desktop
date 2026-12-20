import { useEffect, useState } from 'react';

// How long a job's answers stay off once it is shown: a second click meant for the job before never
// answers the one queued behind it (D160's security review).
export const ARMED_AFTER_MS = 800;

// How many times the window came in front again — brought forward by the main process (it says so),
// focused, or shown after it was hidden —: the click under the person's pointer then was meant for the
// window they left, whatever brought this one forward (the tray, the dashboard's notice, a page that
// asked for it).
const useShownAgain = (): number => {
  const [times, setTimes] = useState(0);
  useEffect(() => {
    const again = () => setTimes((count) => count + 1);
    const visibleAgain = () => {
      if (document.visibilityState !== 'visible') return;
      again();
    };
    const stopShown = window.runnerApp.onShown(again);
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', visibleAgain);
    return () => {
      stopShown();
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', visibleAgain);
    };
  }, []);
  return times;
};

// Whether the answers of the job shown may be clicked: not for ARMED_AFTER_MS after a job is shown,
// nor after the window comes in front again (useShownAgain), nor once one was clicked, until the next
// job is shown — or until the Runner says it did not take the answer, the job still waiting: then
// they are offered again, and `notTaken` says so.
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
  const shownAgain = useShownAgain();
  useEffect(() => {
    setArmedId(null);
    setNotTaken(false);
    const timer = setTimeout(() => setArmedId(id), ARMED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [id, shownAgain]);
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
