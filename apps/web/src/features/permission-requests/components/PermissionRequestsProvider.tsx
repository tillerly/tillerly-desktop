import { useMemo, useState, type ReactNode } from 'react';
import { PutAsideContext, type PutAside } from '../put-aside';
import { putAsideWith } from '../requests';

const NOTHING: ReadonlySet<string> = new Set();

// Holds what Later put aside for the frame's pages: the dialog, the sidebar's line and a
// session's page read it.
export const PermissionRequestsProvider = ({ children }: { children: ReactNode }) => {
  const [putAside, setPutAside] = useState<ReadonlySet<string>>(NOTHING);
  const value = useMemo<PutAside>(
    () => ({
      putAside,
      later: (ids) => setPutAside((before) => putAsideWith(before, ids)),
      reopen: () => setPutAside(NOTHING),
    }),
    [putAside],
  );
  return <PutAsideContext value={value}>{children}</PutAsideContext>;
};
