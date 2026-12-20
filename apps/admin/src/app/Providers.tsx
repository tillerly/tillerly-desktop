import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { AppToaster } from '@tillerly/ui/molecules/AppToaster';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { Themed } from '@tillerly/ui/templates/Themed';
import { ErrorSentenceContext } from '@tillerly/ui/molecules/error-sentence';
import { errorSentence } from '@/lib/http/error-sentence';
import { createQueryClient } from './query-client';

// Theme, server state, tooltips and how a failure reads (the interface's package knows no API: D178),
// outside in. The i18n instance is initialised on import
// (lib/i18n/i18n.ts), before the first render.
export const Providers = ({ children }: { children: ReactNode }) => {
  const [client] = useState(createQueryClient);
  return (
    <Themed>
      <QueryClientProvider client={client}>
        <ErrorSentenceContext value={errorSentence}>
          <TooltipProvider>
            {children}
            <AppToaster />
          </TooltipProvider>
        </ErrorSentenceContext>
      </QueryClientProvider>
    </Themed>
  );
};
