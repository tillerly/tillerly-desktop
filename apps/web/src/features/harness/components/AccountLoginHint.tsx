import { Trans, useTranslation } from 'react-i18next';
import { wordsOf } from '../guidance';
import { ACCOUNT_LOGIN } from '../labels';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The commands of the sentence, in code.
const MARKUP = { code: <code className="font-mono" /> };

// With the account login, nothing is stored here: how to log in again, in the harness itself, in
// the way and with the commands its plug-in names.
export const AccountLoginHint = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  return (
    <p className="text-sm text-muted-foreground">
      <Trans
        t={t}
        i18nKey={ACCOUNT_LOGIN[harness.guidance.login]}
        values={wordsOf(harness)}
        components={MARKUP}
      />
    </p>
  );
};
