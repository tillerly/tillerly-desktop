import { createContext, useContext } from 'react';

// What Later put aside, shared by the dialog, which puts requests aside, and by the sidebar's
// line and a session's page, which bring them back. Kept in memory: a reload shows them again.
export interface PutAside {
  putAside: ReadonlySet<string>;
  later: (ids: readonly string[]) => void;
  reopen: () => void;
}

const NOTHING_PUT_ASIDE: PutAside = {
  putAside: new Set(),
  later: () => undefined,
  reopen: () => undefined,
};

export const PutAsideContext = createContext<PutAside>(NOTHING_PUT_ASIDE);

export const usePutAside = (): PutAside => useContext(PutAsideContext);
