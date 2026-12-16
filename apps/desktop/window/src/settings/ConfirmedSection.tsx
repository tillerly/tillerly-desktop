import { useTranslation } from 'react-i18next';
import type { ConfirmedLine } from '@tillerly/runner/protocol/control/control.types';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Button } from '@tillerly/ui/atoms/button';
import { LINE_KIND_LABEL, lineKindOf } from '@/confirmations/lines';
import { LineText } from '@/confirmations/LineText';
import { Section } from './Section';

interface ConfirmedSectionProps {
  confirmed: readonly ConfirmedLine[];
  asksAgain: boolean;
}

// What the section says with nothing confirmed, by whether the machine was paired again since.
const NONE_CONFIRMED = {
  true: 'window.confirmed.again',
  false: 'window.confirmed.none',
} as const;

// Confirmed on this machine (D160): what this machine lets its member's Policy run outside the
// sandbox, each line removed at once — asked again at the next session that needs it. Paired again
// since, it says that what was confirmed is asked again.
export const ConfirmedSection = ({ confirmed, asksAgain }: ConfirmedSectionProps) => {
  const { t } = useTranslation();
  return (
    <Section title={t('window.confirmed.title')} description={t('window.confirmed.description')}>
      <ConfirmedRows confirmed={confirmed} asksAgain={asksAgain} />
    </Section>
  );
};

const ConfirmedRows = ({ confirmed, asksAgain }: ConfirmedSectionProps) => {
  const { t } = useTranslation();
  if (confirmed.length === 0) {
    return <p className="text-text-3">{t(NONE_CONFIRMED[`${asksAgain}`])}</p>;
  }
  return (
    <ul className="flex flex-col">
      {confirmed.map((line) => (
        <li
          key={line.id}
          className="flex items-center justify-between gap-3 border-b border-row-border py-2 last:border-b-0"
        >
          <div className="flex min-w-0 items-baseline gap-3">
            <Badge variant="secondary">{t(LINE_KIND_LABEL[lineKindOf(line)])}</Badge>
            <LineText line={line} />
          </div>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('window.confirmed.removeLabel', { command: line.command })}
            onClick={() => void window.runnerApp.forgetConfirmation(line.id)}
          >
            {t('window.confirmed.remove')}
          </Button>
        </li>
      ))}
    </ul>
  );
};
