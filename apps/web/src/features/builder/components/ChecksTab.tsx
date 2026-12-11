import { useTranslation } from 'react-i18next';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { STEP_GLYPH, STEP_STATE } from '../labels';
import { checksOf, shortCommit, type Check } from '../ticket-facts';
import { StepActionButton } from './StepActionButton';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

const CheckRow = ({
  ticket,
  check: { view, label },
}: {
  ticket: BuilderTicketView;
  check: Check;
}) => {
  const { t } = useTranslation('builder');
  return (
    <li className="flex flex-col items-start gap-2 border-b border-row-border py-3 last:border-b-0">
      <div className="flex w-full items-center gap-2 text-sm">
        <StatusGlyph state={STEP_GLYPH[view.state]} />
        <span className="font-medium">{t(label)}</span>
        <span className="text-text-2">{t(STEP_STATE[view.state].label)}</span>
        <span className="ml-auto font-mono text-xs text-text-3">
          {shortCommit(view.detail.commit) ?? t('detail.checks.noCommit')}
        </span>
      </div>
      <StepActionButton ticket={ticket} step={view.step} variant="outline" />
    </li>
  );
};

// The checks of the ticket's head commit: its build and QA, each with its state, the commit it is
// about, and its action — Fix the build on a red build, QA done once it is green.
export const ChecksTab = ({ ticket }: { ticket: BuilderTicketView }) => (
  <ul className="flex flex-col">
    {checksOf(ticket).map((check) => (
      <CheckRow key={check.view.step} ticket={ticket} check={check} />
    ))}
  </ul>
);
