import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CredentialForm, CredentialSummaryView } from '@/features/credentials';
import { HARNESS_KEY_SCHEME } from '../configuration';
import { wordsOf } from '../guidance';
import { useDeleteHarnessKey, useSaveHarnessKey } from '../queries';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The API key the harness stores here: its summary, or the form that adds or replaces it, labelled
// with its vendor's name. A harness's key has no expiry the member knows, so none is asked or
// changed. Each write says its
// own refusal.
export const HarnessApiKey = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const save = useSaveHarnessKey();
  const remove = useDeleteHarnessKey();
  const [replacing, setReplacing] = useState(false);
  const { credential } = harness;

  if (credential !== null && !replacing) {
    return (
      <CredentialSummaryView
        credential={credential}
        busy={remove.isPending}
        onReplace={() => setReplacing(true)}
        onRemove={() => remove.mutate(harness.id)}
        removeError={remove.error}
      />
    );
  }
  return (
    <CredentialForm
      scheme={HARNESS_KEY_SCHEME}
      secretLabel={t('auth.secret')}
      defaultLabel={t('auth.defaultLabel', wordsOf(harness))}
      expires={false}
      busy={save.isPending}
      error={save.error}
      forgetError={save.reset}
      onCancel={credential === null ? undefined : () => setReplacing(false)}
      onSubmit={(body) =>
        save.mutate({ id: harness.id, body }, { onSuccess: () => setReplacing(false) })
      }
    />
  );
};
