import { ChevronRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { refusedProgramsOf } from '../sections';
import type { PolicyView } from '@tillerly/contracts/policies/policies.types';

// What the code refuses whatever a rule says (D153), in one sentence; its programs by kind on
// demand (D155).
export const AlwaysRefused = ({ view }: { view: PolicyView }) => {
  const { t } = useTranslation('policies');
  return (
    <section aria-labelledby="policy-always" className="flex flex-col gap-1 border-t pt-4">
      <h3 id="policy-always" className="text-sm font-medium">
        {t('always.title')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('always.sentence')}</p>
      <Collapsible className="group/always">
        <CollapsibleTrigger asChild>
          <Button variant="link" size="xs" className="px-0 text-muted-foreground">
            <ChevronRightIcon className="transition-transform group-data-[state=open]/always:rotate-90" />
            {t('always.show')}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <dl className="flex flex-col gap-2 pt-1 text-sm">
            {refusedProgramsOf(view).map((line) => (
              <div key={line.kind} className="flex flex-col gap-0.5">
                <dt className="font-medium">{line.label}</dt>
                <dd className="font-mono text-xs text-muted-foreground">{line.programs}</dd>
              </div>
            ))}
          </dl>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
};
