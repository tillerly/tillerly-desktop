import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useChangeMachine, useMachine } from '@/features/machine';
import { Field, FieldError } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Section } from '@tillerly/ui/organisms/Section';
import { inputValueOf } from '@/lib/form/form';
import { cliChangeOf, cliPathOf, cliPathRefused } from '../cli-path';
import { wordsOf } from '../guidance';
import { CLI_LOOKUP } from '../labels';
import { useCheckHarness } from '../queries';

interface CliPathProps {
  harness: HarnessView;
  machine: DesktopMachine;
}

// The path the machine's settings name for this harness's CLI (D206): written by the application, which
// confirms it in its own dialog — it names the program that runs —, then the harness is checked again.
// Empty, the CLI is looked up again; a path the application does not take says why under the field.
const CliPathForm = ({ harness, machine }: CliPathProps) => {
  const { t } = useTranslation('harness');
  const refusalId = `${useId()}-refusal`;
  const change = useChangeMachine();
  const check = useCheckHarness();
  const [path, setPath] = useState(inputValueOf(cliPathOf(machine, harness.key)));
  const refused = cliPathRefused(path);
  const save = () =>
    change.mutate(cliChangeOf(harness.key, path), {
      onSuccess: (done) => done && check.mutate(harness.id),
    });
  return (
    <>
      <Field orientation="horizontal" className="items-end">
        <FormField
          label={t('configuration.cliPath')}
          description={t(CLI_LOOKUP[harness.guidance.cliLookup], wordsOf(harness))}
          className="flex-1"
        >
          {(id, describedBy) => (
            <Input
              id={id}
              aria-describedby={[describedBy, refusalId].join(' ').trim()}
              aria-invalid={refused}
              className="font-mono"
              value={path}
              placeholder={inputValueOf(harness.configuration.resolvedBinaryPath)}
              onChange={(event) => setPath(event.target.value)}
            />
          )}
        </FormField>
        <BusyButton
          variant="outline"
          busy={change.isPending || machine.busy}
          disabled={refused}
          onClick={save}
        >
          {t('configuration.save')}
        </BusyButton>
      </Field>
      <FieldError id={refusalId}>{refused && t('configuration.cliPathRefused')}</FieldError>
      <FieldError>{change.data === false && t('configuration.cliNotSaved')}</FieldError>
    </>
  );
};

// In a browser, where the path is set: on the machine, in the application.
const CliPath = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const machine = useMachine();
  if (!machine) {
    return <p className="text-sm text-text-2">{t('configuration.cliElsewhere')}</p>;
  }
  return (
    <CliPathForm
      // The path stored is the one a save wrote: read back, it starts the form again.
      key={inputValueOf(cliPathOf(machine, harness.key))}
      harness={harness}
      machine={machine}
    />
  );
};

// Where the CLI is, when it is not where the machine looks for it: shown on demand.
export const CliLocation = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  return (
    <Section title={t('configuration.cliLocation')}>
      <CliPath harness={harness} />
    </Section>
  );
};
