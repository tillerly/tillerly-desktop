import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { useState, type ReactNode } from 'react';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { ErrorSentenceContext } from '@tillerly/ui/molecules/error-sentence';
import { errorSentence } from '@/lib/http/error-sentence';
import { StartGate } from '@/features/desktop-start';
import { UpdateGate } from '@/features/desktop-update';
import { createQueryClient } from './query-client';

// Theme, server state, how a failure reads (the interface's package knows no API: D178), tooltips,
// this machine's API started before any page asks it, and the update Tillerly Desktop must
// make before anything else (D173), outside in. The i18n instance is initialised on import (lib/i18n/i18n.ts), before the first render.
export const Providers = ({ children }: { children: ReactNode }) => {
  const [client] = useState(createQueryClient);
  return (
    // The script of next-themes serves server rendering only: rendered by the client it never
    // runs, and as a data block React does not warn about it.
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      scriptProps={{ type: 'application/json' }}
    >
      <QueryClientProvider client={client}>
        <ErrorSentenceContext value={errorSentence}>
          <TooltipProvider>
            <StartGate>
              <UpdateGate>{children}</UpdateGate>
            </StartGate>
            <Toaster />
          </TooltipProvider>
        </ErrorSentenceContext>
      </QueryClientProvider>
    </ThemeProvider>
  );
};
