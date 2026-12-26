import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { askingStateOf, PAIRABLE, pairBodyOf } from '../pairing';
import { usePairing, usePairRunner } from '../queries';
import { AskingRunner } from './AskingRunner';
import { PairButton } from './PairButton';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

interface PairingFormProps {
  // The code of the link the Runner printed, when the member opened it.
  linkedCode: string;
  replaces: RunnerView | null;
  // The pairing sent: the link's code leaves the URL.
  onSent: () => void;
}

// The code a Runner printed, the Runner asking with it — named before it is paired (D77) — and the
// button that pairs it to the member (D75), with the caution that only a Runner they started is theirs
// to pair. A code refused is said under it. The link's code leaves the URL as the pairing is sent, before
// any read of the Runner answers — the page reads it again on its own too, and a form mounted by a read
// that saw it paired would take the spent code —; the pairing done, the form starts over.
export const PairingForm = ({ linkedCode, replaces, onSent }: PairingFormProps) => {
  const { t } = useTranslation('runner');
  const [code, setCode] = useState(linkedCode);
  const asking = usePairing(code);
  const state = askingStateOf({ code, data: asking.data, error: asking.error });
  const pair = usePairRunner(() => setCode(''));
  const send = () => {
    onSent();
    pair.mutate(pairBodyOf(code, replaces));
  };
  return (
    <div className="flex flex-col gap-3">
      <FormField label={t('pairing.code')} className="w-auto">
        {(id) => (
          <Input
            id={id}
            value={code}
            autoComplete="off"
            spellCheck={false}
            className="w-40 font-mono uppercase"
            onChange={(event) => setCode(event.target.value)}
          />
        )}
      </FormField>
      {/* One polite region, mounted with the form: what it says of the code is announced as it changes. */}
      <div role="status" aria-live="polite">
        <AskingRunner state={state} pairing={asking.data} error={asking.error} />
      </div>
      <div>
        <PairButton
          replaces={replaces}
          disabled={!PAIRABLE[state]}
          busy={pair.isPending}
          onPair={send}
        />
      </div>
      <ErrorNotice error={pair.error} />
      <Notice level="info" title={t('pairing.caution')} />
    </div>
  );
};
