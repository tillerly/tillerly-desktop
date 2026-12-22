import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { list } from '@tillerly/ui/lib/format/format';
import type { KeyedEditing } from '@/lib/form/use-edits';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { Button } from '@tillerly/ui/atoms/button';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { AskCard } from '@tillerly/ui/molecules/AskCard';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { needsSite } from '../connector-card';
import { connectorFactsOf, removeDescriptionOf, statusMessageOf } from '../connector-facts';
import {
  connectorFormChanged,
  connectorSavesOf,
  nothingToSave,
  primaryOf,
  testOffered,
  tokenAskedAgain,
  withConnectorEdits,
  type ConnectorFormValues,
} from '../connector-form';
import { FIELD_ISSUES } from '../form';
import { blockOf, stoppedDayOf } from '../connector-state';
import { BLOCK_LABEL, GROUP_LABEL, PRIMARY_LABEL } from '../labels';
import { CONNECTORS_PATH } from '@/lib/pages/paths/connectors';
import {
  useCheckConnector,
  useDeleteConnector,
  useDeleteCredential,
  useSaveConnectorForm,
} from '../queries';
import { AuthModeToggle } from './AuthModeToggle';
import { FIELDS_OF } from './ConnectorFields';
import { ConnectorStatusMessage } from './ConnectorStatusMessage';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { saidBeside } from '@/lib/http/client';

// A credential refused or expired, in the black card: when, and the projects that wait.
const BlocksCard = ({ connector }: { connector: ConnectorView }) => {
  const { t } = useTranslation('connectors');
  const block = blockOf(connector);
  if (block === null) {
    return null;
  }
  return (
    <AskCard title={t('detail.blocks.title')}>
      {t(BLOCK_LABEL[block.kind], { name: connector.name, day: stoppedDayOf(block) })}{' '}
      {t('detail.blocks.projects', {
        count: block.projects.length,
        projects: list(block.projects),
      })}
    </AskCard>
  );
};

// Said on a site of a tracker that has no URL yet.
const SiteMissing = ({ connector }: { connector: ConnectorView }) => {
  const { t } = useTranslation('connectors');
  if (!needsSite(connector)) {
    return null;
  }
  return <Notice title={t('card.siteMissing')} />;
};

// Removes the stored credential, asking first: the runs that need it stop.
const RemoveCredential = ({
  connector,
  onDone,
}: {
  connector: ConnectorView;
  onDone: () => void;
}) => {
  const { t } = useTranslation(['connectors', 'credentials']);
  const remove = useDeleteCredential();
  if (connector.credential === null) {
    return null;
  }
  return (
    <>
      <ConfirmButton
        variant="link"
        className="px-0 text-text-2"
        busy={remove.isPending}
        title={t('credentials:summary.removeTitle', { label: connector.credential.label })}
        description={removeDescriptionOf(connector)}
        confirmLabel={t('credentials:summary.removeConfirm')}
        destructive
        onConfirm={() => void remove.mutateAsync(connector.id).then(onDone, saidBeside)}
      >
        {t('credentials:summary.remove')}
      </ConfirmButton>
      <ErrorNotice error={remove.error} />
    </>
  );
};

// A connector a human added can be deleted, with its credential; a built-in one cannot.
const DeleteConnector = ({ connector }: { connector: ConnectorView }) => {
  const { t } = useTranslation('connectors');
  const navigate = useNavigate();
  const remove = useDeleteConnector();
  if (connector.builtIn) {
    return null;
  }
  return (
    <>
      <ConfirmButton
        variant="link"
        className="px-0 text-text-2"
        busy={remove.isPending}
        title={t('card.delete.title', { name: connector.name })}
        description={t('card.delete.description')}
        confirmLabel={t('card.delete.confirm')}
        destructive
        onConfirm={() =>
          void remove
            .mutateAsync(connector.id)
            .then(() => navigate(inShownTenant(CONNECTORS_PATH), { replace: true }), saidBeside)
        }
      >
        {t('card.delete.button')}
      </ConfirmButton>
      <ErrorNotice error={remove.error} />
    </>
  );
};

interface ConnectorDetailProps {
  connector: ConnectorView;
  // What the member changed, held by the page.
  editing: KeyedEditing<ConnectorFormValues>;
}

// The connector chosen, in the detail pane: its group and name, what blocks its runs, how it
// authenticates, its fields and facts; at the foot Remove or Delete, Test, and the one button that
// sends what changed — the connector, then its credential, else its expiry —, Discard beside it.
export const ConnectorDetail = ({ connector, editing }: ConnectorDetailProps) => {
  const { t } = useTranslation('connectors');
  const save = useSaveConnectorForm();
  const check = useCheckConnector();
  const { edits, edit, reset, saved } = editing;
  const values = withConnectorEdits(connector, edits);
  const changed = connectorFormChanged(connector, values);
  const label = t('card.credentialLabel', { name: connector.name });
  const form = useSchemaForm(
    () => connectorSavesOf(connector, values, label),
    (saves) => {
      if (nothingToSave(saves)) {
        return;
      }
      // The toast follows the promise: it is said even once another connector is shown.
      void save.mutateAsync({ id: connector.id, saves }).then(() => {
        saved(edits);
        toast.success(t('detail.saved', { name: connector.name }));
      }, saidBeside);
    },
    FIELD_ISSUES,
    save,
  );
  const Fields = FIELDS_OF[connector.authMode];
  return (
    <div className="flex h-full flex-col">
      <div ref={form.fieldsRef} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6">
        <header className="flex flex-col gap-1">
          <p className="text-xs text-text-3">{t(GROUP_LABEL[connector.group])}</p>
          <h2 className="text-lg font-semibold tracking-tight">{connector.name}</h2>
          <p className="text-sm text-text-2">{connector.description}</p>
        </header>
        <BlocksCard connector={connector} />
        <SiteMissing connector={connector} />
        <AuthModeToggle connector={connector} />
        <FieldGroup className="gap-4">
          <Fields connector={connector} values={values} form={form} onChange={edit} />
        </FieldGroup>
        <FactRows facts={connectorFactsOf(connector)} />
        <ConnectorStatusMessage status={connector.status} message={statusMessageOf(connector)} />
        <ErrorNotice error={check.error} />
        <ErrorNotice error={save.error} />
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t px-6 py-4">
        <RemoveCredential connector={connector} onDone={reset} />
        <DeleteConnector connector={connector} />
        <span className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" disabled={!changed} onClick={() => reset()}>
            {t('detail.discard')}
          </Button>
          {testOffered(values) && (
            <BusyButton
              variant="outline"
              busy={check.isPending}
              onClick={() => check.mutate(connector.id)}
            >
              {t('detail.test')}
            </BusyButton>
          )}
          <BusyButton
            busy={save.isPending}
            disabled={!changed || tokenAskedAgain(connector, values)}
            onClick={form.submit}
          >
            {t(PRIMARY_LABEL[primaryOf(connector, values)])}
          </BusyButton>
        </span>
      </footer>
    </div>
  );
};
