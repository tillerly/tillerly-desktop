import { useBlocker } from 'react-router';

interface Place {
  pathname: string;
}

// Leaving a form of changes not saved asks first: a navigation of the router to another record or
// page is held until the member stays or leaves.
//
// Whether a navigation leaves a form: another record, another page. A change of the search alone
// keeps it.
export const leavesForm = (current: Place, next: Place): boolean =>
  current.pathname !== next.pathname;

// Leaving a form of changes not saved asks first: while `changed`, a navigation of the
// router to another path is held, `asking` until the member stays or leaves. A reload or a tab
// closed is not held.
export const useLeaveGuard = (changed: boolean) => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => changed && leavesForm(currentLocation, nextLocation),
  );
  return {
    asking: blocker.state === 'blocked',
    stay: () => blocker.reset?.(),
    leave: () => blocker.proceed?.(),
  };
};
