import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Section } from '@tillerly/ui/organisms/Section';
import { parseBinaryPathChange } from '../form';
import { wordsOf } from '../guidance';
import { CLI_LOOKUP } from '../labels';
import { inputValueOf } from '@/lib/form/form';
import { useUpdateHarness } from '../queries';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The path being typed starts from the stored one; the section keys it by the stored path, so a
// save that changed it reads it back from the API.
const CliPathForm = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const update = useUpdateHarness();
  const { configuration } = harness;
  const [binaryPath, setBinaryPath] = useState(inputValueOf(configuration.binaryPath));

  const save = () => {
    const result = parseBinaryPathChange(binaryPath);
    if (result.ok) {
      update.mutate({ id: harness.id, body: result.body });
    }
  };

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
              aria-describedby={describedBy}
              name="binaryPath"
              value={binaryPath}
              placeholder={inputValueOf(configuration.resolvedBinaryPath)}
              onChange={(event) => setBinaryPath(event.target.value)}
            />
          )}
        </FormField>
        <BusyButton variant="outline" busy={update.isPending} onClick={save}>
          {t('configuration.save')}
        </BusyButton>
      </Field>
      <ErrorNotice error={update.error} />
    </>
  );
};

// Where the CLI is, when it is not where the Runner looks for it: shown on demand.
export const CliLocation = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  return (
    <Section title={t('configuration.cliLocation')}>
      <CliPathForm key={inputValueOf(harness.configuration.binaryPath)} harness={harness} />
    </Section>
  );
};
