import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';

// The theme every application wears, outermost: `.dark` on the root from the system's theme unless the
// person picks one (the dashboard's and the control panel's toggle), no transition while it changes.
// The script of next-themes serves server rendering only: rendered by the client it never runs, as a
// data block React does not warn about, and a policy that runs no inline script (This machine's) is
// kept.
export const Themed = ({ children }: { children: ReactNode }) => (
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
    scriptProps={{ type: 'application/json' }}
  >
    {children}
  </ThemeProvider>
);
