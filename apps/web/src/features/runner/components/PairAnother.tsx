import { ChevronRightIcon } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { useOpens } from '@/features/members';
import { OtherMachinePairs } from './OtherMachinePairs';
import { PairingForm } from './PairingForm';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

interface PairAnotherProps {
  runner: RunnerView;
  linkedCode: string;
  onPaired: () => void;
}

// Pairing another machine in place of the member's, which it revokes (D6): a row that opens on a click, at
// once when the link of another Runner opened the page, its code filled in. Offered with `online` only.
export const PairAnother = ({ runner, linkedCode, onPaired }: PairAnotherProps) => {
  const { t } = useTranslation('runner');
  const id = useId();
  const opens = useOpens('pairMachines');
  // Another machine cannot reach this machine's API (D185): the phase 2's.
  if (!opens) {
    return null;
  }
  return (
    <Collapsible asChild defaultOpen={linkedCode !== ''}>
      <section aria-labelledby={id} className="group/pair flex flex-col gap-4 border-t pt-6">
        <div className="flex flex-col gap-1">
          <h2 id={id} className="text-sm font-semibold">
            <CollapsibleTrigger className="flex items-center gap-1 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <ChevronRightIcon className="size-4 transition-transform group-data-[state=open]/pair:rotate-90" />
              {t('pairing.anotherTitle')}
            </CollapsibleTrigger>
          </h2>
          <p className="text-xs text-text-3">
            {t('pairing.anotherDescription', { name: runner.name })}
          </p>
        </div>
        <CollapsibleContent className="flex flex-col gap-4">
          <OtherMachinePairs />
          <PairingForm linkedCode={linkedCode} replaces={runner} onPaired={onPaired} />
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
};
