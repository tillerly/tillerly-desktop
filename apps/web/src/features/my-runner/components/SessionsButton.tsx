import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { CHOICE_LABEL, choicesOf } from '../pause';
import { useSessionsChoice } from '../use-sessions-choice';

// The person's one choice for their sessions (D204), a plain button: Pause, or Resume. Stop now, asked
// first, is never the one (choicesOf puts it second). Nothing when there is nothing to choose.
export const SessionsButton = ({ mine }: { mine: MyRunnerView }) => {
  const { t } = useTranslation('pause');
  const { choose, pending } = useSessionsChoice();
  const choice = choicesOf(mine).at(0);
  if (choice === undefined) {
    return null;
  }
  return (
    <BusyButton variant="outline" busy={pending} onClick={() => choose(choice)}>
      {t(CHOICE_LABEL[choice])}
    </BusyButton>
  );
};
