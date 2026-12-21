import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SwapFocus } from '@tillerly/ui/molecules/SwapFocus';
import { CredentialForm, CredentialSummaryView } from '@/features/credentials';
import { HARNESS_KEY_SCHEME } from '../configuration';
import { wordsOf } from '../guidance';
import { useDeleteHarnessKey, useSaveHarnessKey } from '../queries';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

interface KeyFormProps {
  harness: HarnessView;
  // Back to the key stored; none when there is none.
  onCancel?: () => void;
  onSaved: () => void;
}

// The form that adds the harness's key or replaces it, labelled with its vendor's name.
const KeyForm = ({ harness, onCancel, onSaved }: KeyFormProps) => {
  const { t } = useTranslation('harness');
  const save = useSaveHarnessKey();
  return (
    <CredentialForm
      scheme={HARNESS_KEY_SCHEME}
      secretLabel={t('auth.secret')}
      defaultLabel={t('auth.defaultLabel', wordsOf(harness))}
      expires={false}
      busy={save.isPending}
      error={save.error}
      forgetError={save.reset}
      onCancel={onCancel}
      onSubmit={(body) => save.mutate({ id: harness.id, body }, { onSuccess: onSaved })}
    />
  );
};

// The API key the harness stores here: its summary, or the form that adds or replaces it. A harness's
// key has no expiry the member knows, so none is asked or changed. Each write says its own refusal.
// Replace swaps the summary for the form, the focus going to its first field and back to Replace
// (SwapFocus, D230).
export const HarnessApiKey = ({ harness }: { harness: HarnessView }) => {
  const remove = useDeleteHarnessKey();
  const [replacing, setReplacing] = useState(false);
  const { credential } = harness;

  if (credential === null) {
    return <KeyForm harness={harness} onSaved={() => setReplacing(false)} />;
  }
  return (
    <SwapFocus
      swapped={replacing}
      control={
        <CredentialSummaryView
          credential={credential}
          busy={remove.isPending}
          onReplace={() => setReplacing(true)}
          onRemove={() => remove.mutate(harness.id)}
          removeError={remove.error}
        />
      }
      replacement={
        <KeyForm
          harness={harness}
          onCancel={() => setReplacing(false)}
          onSaved={() => setReplacing(false)}
        />
      }
    />
  );
};
