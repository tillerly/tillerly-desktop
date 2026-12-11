import type { ReactNode } from 'react';

// The summary line of a page: its figures side by side, wrapping on a narrow window. It replaces
// the row of stat cards ui-ux.md bans.
export const FactList = ({ children }: { children: ReactNode }) => (
  <dl className="flex flex-wrap gap-x-8 gap-y-3">{children}</dl>
);
