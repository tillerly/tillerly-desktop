import type { ConnectorRole } from '@tillerly/contracts/connectors/integrations/integrations.types';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from '@tillerly/ui/atoms/field';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { SwitchField } from '@tillerly/ui/molecules/SwitchField';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { emptyHintOf, optionsFor } from '../connection-options';
import { projectBody, projectFieldIssuesOf, projectFormChanged, withProjectEdits } from '../form';
import { CONNECTOR_FIELD_LABEL } from '../labels';
import { filterRefOf } from '../shared-filter';
import { ticketsKeyHintOf, ticketsKeyLabelOf, ticketsKeyOfConnector } from '../tickets-key';
import { useUpdateProject } from '../queries';
import type { KeyedEditing } from '@/lib/form/use-edits';
import type { ProjectFormValues } from '../form';
import { BaseBranchPicker } from './BaseBranchPicker';
import { ConnectionSelect } from './ConnectionSelect';
import { DocumentationPagesFields } from './DocumentationPagesFields';
import { SharedFilterNotice } from './SharedFilterNotice';
import { TicketFilterFields } from './TicketFilterFields';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// The input of each role's connector, by the role.
const ROLE_FIELD: Record<ConnectorRole, 'ticketsConnectorId' | 'documentationId' | 'logsId'> = {
  tickets: 'ticketsConnectorId',
  documentation: 'documentationId',
  logs: 'logsId',
};

// A group of the form, named by its legend.
const Group = ({ legend, children }: { legend: string; children: ReactNode }) => (
  <FieldSet className="gap-4">
    <FieldLegend className="mb-0">{legend}</FieldLegend>
    <FieldGroup className="gap-4">{children}</FieldGroup>
  </FieldSet>
);

interface ProjectFormProps {
  project: ProjectView;
  // Every project: whether the filter typed reads the tickets of another.
  projects: readonly ProjectView[];
  connectors: readonly ConnectorView[];
  // What the member changed, held by the page.
  editing: KeyedEditing<ProjectFormValues>;
}

// The configuration of the project chosen, in the detail pane: its Tickets, its Documentation,
// its Logs with its base branch, and Follow comments, sent together by Save; Discard goes back to
// what is saved. A field the contract refuses is said beside it and takes the focus. Its triage is
// the Triage page's.
export const ProjectForm = ({ project, projects, connectors, editing }: ProjectFormProps) => {
  const { t } = useTranslation('workspace');
  const update = useUpdateProject();
  const { edits, edit, reset, saved } = editing;
  const values = withProjectEdits(project, edits);
  // Nothing changed, nothing to send or to discard: both buttons wait for a change.
  const changed = projectFormChanged(project, values);
  const form = useSchemaForm(
    () => projectBody(values),
    (body) =>
      update.mutate(
        { id: project.id, body },
        {
          // The form shows what the API stored, read again by the write, and what was typed since.
          onSuccess: () => {
            saved(edits);
            toast.success(t('configure.saved', { name: project.name }));
          },
        },
      ),
    projectFieldIssuesOf(ticketsKeyOfConnector(connectors, values.ticketsConnectorId)),
    update,
  );

  const roleField = (role: ConnectorRole) => {
    const options = optionsFor(connectors, role);
    const hint = emptyHintOf(role, options);
    return (
      <FormField label={t(CONNECTOR_FIELD_LABEL[role])} description={hint && t(hint)}>
        {(id, describedBy) => (
          <ConnectionSelect
            id={id}
            describedBy={describedBy}
            name={ROLE_FIELD[role]}
            value={values[ROLE_FIELD[role]]}
            options={options}
            onChange={edit(ROLE_FIELD[role])}
          />
        )}
      </FormField>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FieldGroup ref={form.fieldsRef} className="min-h-0 flex-1 gap-8 overflow-y-auto p-6">
        <Group legend={t('configure.groups.tickets')}>
          {roleField('tickets')}
          <TicketFilterFields
            values={values}
            keyLabel={ticketsKeyLabelOf(connectors, values.ticketsConnectorId)}
            keyHint={ticketsKeyHintOf(connectors, values.ticketsConnectorId)}
            form={form}
            onChange={(field, value) => edit(field)(value)}
          />
          <SharedFilterNotice filter={filterRefOf(project.id, values)} projects={projects} />
        </Group>
        <Group legend={t('configure.groups.documentation')}>
          {roleField('documentation')}
          <DocumentationPagesFields
            values={values}
            form={form}
            onChange={(page, value) => edit(page)(value)}
          />
        </Group>
        <Group legend={t('configure.groups.logs')}>
          {roleField('logs')}
          <FormField
            label={t('configure.baseBranch.label')}
            description={t('configure.baseBranch.hint')}
          >
            {(id, describedBy) => (
              <BaseBranchPicker
                id={id}
                describedBy={describedBy}
                projectId={project.id}
                value={values.chosenBaseBranch}
                detected={project.detectedBaseBranch}
                onChange={edit('chosenBaseBranch')}
              />
            )}
          </FormField>
        </Group>
        <div className="flex flex-col gap-1">
          <SwitchField
            label={t('configure.followComments')}
            checked={values.followComments}
            onCheckedChange={edit('followComments')}
          />
          <FieldDescription>{t('configure.followCommentsHint')}</FieldDescription>
        </div>
        <ErrorNotice error={update.error} />
      </FieldGroup>
      <footer className="flex justify-end gap-2 border-t px-6 py-4">
        <Button variant="outline" disabled={!changed} onClick={() => reset()}>
          {t('configure.discard')}
        </Button>
        <BusyButton busy={update.isPending} disabled={!changed} onClick={form.submit}>
          {t('configure.save')}
        </BusyButton>
      </footer>
    </div>
  );
};
