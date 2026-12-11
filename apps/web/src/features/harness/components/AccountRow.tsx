import { harnessAuthModeSchema } from '@tillerly/runner/protocol/harnesses/harnesses.validators';
import { useTranslation } from 'react-i18next';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { AUTH_MODE_SECTION } from '../auth-mode-sections';
import { parseAuthModeChange } from '../form';
import { wordsOf } from '../guidance';
import { HARNESS_AUTH_MODE } from '../labels';
import { useUpdateHarness } from '../queries';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The Account row: how the harness in use logs in — the account of its own login, or an API
// key stored here, each named with the harness's names —, saved as soon as it is chosen; under it,
// how to log in again, or the key.
export const AccountRow = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const update = useUpdateHarness();
  const words = wordsOf(harness);
  const Section = AUTH_MODE_SECTION[harness.configuration.authMode];
  return (
    <SettingRow title={t('account.title')} hint={t('account.hint')}>
      <Segmented
        label={t('account.title')}
        className="w-full *:flex-1"
        options={harnessAuthModeSchema.options.map((mode) => ({
          value: mode,
          label: t(HARNESS_AUTH_MODE[mode], words),
        }))}
        value={harness.configuration.authMode}
        onChange={(value) => {
          const result = parseAuthModeChange(value);
          if (result.ok) {
            update.mutate({ id: harness.id, body: result.body });
          }
        }}
      />
      <ErrorNotice error={update.error} />
      <Section harness={harness} />
    </SettingRow>
  );
};
