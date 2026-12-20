import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { TrackerKind } from '@tillerly/contracts/connectors/trackers/trackers.types';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import {
  emptyNewSiteOf,
  FIELD_ISSUES,
  parseNewSite,
  soleSiteTrackerOf,
  trackerOf,
  type NewSiteValues,
  type SiteTracker,
} from '../form';
import { useCreateConnector } from '../queries';

type TextField = keyof Omit<NewSiteValues, 'tracker'>;

// The tracker of the site, when there is one to choose: with a single tracker, none is asked.
const SiteTrackerField = ({
  trackers,
  tracker,
  onChange,
}: {
  trackers: readonly SiteTracker[];
  tracker: TrackerKind;
  onChange: (tracker: TrackerKind) => void;
}) => {
  const { t } = useTranslation('connectors');
  if (soleSiteTrackerOf(trackers) !== null) {
    return null;
  }
  return (
    <FormField label={t('addSite.tracker')}>
      {(id) => (
        <NativeSelect
          id={id}
          name="tracker"
          className="w-full"
          value={tracker}
          onChange={(event) => onChange(trackerOf(trackers, event.target.value, tracker))}
        >
          {trackers.map(({ kind, name }) => (
            <NativeSelectOption key={kind} value={kind}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};

interface AddSiteProps {
  trackers: readonly SiteTracker[];
  onAdded: (connector: ConnectorView) => void;
}

// A site of a ticket tracker: the projects whose tracker URL is this site are read with the
// credential stored on it — in the dialog of the header's Add a connector, which shows the new
// one once added, its URL and its credential to set as the built-in one's. The trackers are the API's
// (siteTrackersOf).
export const AddSite = ({ trackers, onAdded }: AddSiteProps) => {
  const { t } = useTranslation('connectors');
  const create = useCreateConnector();
  const empty = emptyNewSiteOf(trackers);
  const { edits: values, edit, reset } = useEdits(empty);
  const form = useSchemaForm(
    () => parseNewSite(values),
    (body) =>
      create.mutate(body, {
        onSuccess: (connector) => {
          reset(empty);
          onAdded(connector);
        },
      }),
    FIELD_ISSUES,
    create,
  );

  const set = (field: TextField) => (event: ChangeEvent<HTMLInputElement>) =>
    edit(field)(event.target.value);

  return (
    <FieldGroup>
      <div ref={form.fieldsRef} className="grid gap-4 sm:grid-cols-2">
        <SiteTrackerField trackers={trackers} tracker={values.tracker} onChange={edit('tracker')} />
        <SchemaField
          form={form}
          name="key"
          label={t('add.key')}
          description={t('addSite.keyDescription')}
        >
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.key}
              onChange={set('key')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField form={form} name="name" label={t('add.name')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.name}
              onChange={set('name')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField form={form} name="url" label={t('addSite.url')}>
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              value={values.url}
              onChange={set('url')}
              placeholder={t('addSite.urlPlaceholder')}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
      </div>
      <ErrorNotice error={create.error} />
      <BusyButton className="w-fit" busy={create.isPending} onClick={form.submit}>
        {t('addSite.submit')}
      </BusyButton>
    </FieldGroup>
  );
};
