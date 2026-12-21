import type { UpdateProjectBody, ProjectView } from '@tillerly/contracts/projects/projects.types';
import {
  ticketsConnectionBodySchema,
  updateProjectBodySchema,
} from '@tillerly/contracts/projects/projects.validators';
import type { UpdateWorkspaceBody } from '@tillerly/contracts/settings/settings.types';
import { updateWorkspaceBodySchema } from '@tillerly/contracts/settings/settings.validators';
import { LAST_SEGMENT, parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { inputValueOf, orNull } from '@/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import type { GroupKey } from '@/lib/i18n/keys';
import type { TicketsKey } from '@/lib/tickets-key';

// What the forms of the Projects page send, built from what the member typed and parsed by the
// contract's own request schema before it is sent: the form refuses what the API would refuse, and
// says so beside the field.
//
// --- The workspace: the repositories folder, the tracker site --------------------------------------
export const folderBody = (reposRoot: string): UpdateWorkspaceBody =>
  updateWorkspaceBodySchema.parse({ reposRoot: orNull(reposRoot) });

// --- A project: enabled, its connectors by role (its triage is the Triage page's) ------------------

export const enabledBody = (enabled: boolean): UpdateProjectBody =>
  updateProjectBodySchema.parse({ enabled });

// What the project's form holds: one value per input, '' for no connector in a role.
export interface ProjectFormValues {
  // The base branch chosen from the code host's (D120); null follows the one detected.
  chosenBaseBranch: string | null;
  ticketsConnectorId: string;
  projectKey: string;
  label: string;
  documentationId: string;
  // The two pages of the documentation, by URL: where its ADRs and its domain model are.
  adrLocation: string;
  domainLocation: string;
  logsId: string;
  followComments: boolean;
}

export const projectFormOf = ({
  chosenBaseBranch,
  connectors,
  followComments,
}: ProjectView): ProjectFormValues => ({
  chosenBaseBranch,
  ticketsConnectorId: connectors.tickets?.connectorId ?? '',
  projectKey: connectors.tickets?.projectKey ?? '',
  label: inputValueOf(connectors.tickets?.label ?? null),
  documentationId: connectors.documentation?.connectorId ?? '',
  adrLocation: inputValueOf(connectors.documentation?.adrLocation ?? null),
  domainLocation: inputValueOf(connectors.documentation?.domainLocation ?? null),
  logsId: connectors.logs?.connectorId ?? '',
  followComments,
});

// What the member changed in the form: a field nobody touched follows the project as it is
// read again — a poll, the switch of its row.
export type ProjectEdits = Partial<ProjectFormValues>;

// An edit can be null (the default branch followed again): only a field never edited is undefined.
const editOr = <T>(edit: T | undefined, saved: T): T => (edit === undefined ? saved : edit);

// The project as its form shows it, each field the member's edit when there is one.
export const withProjectEdits = (project: ProjectView, edits: ProjectEdits): ProjectFormValues => {
  const saved = projectFormOf(project);
  return {
    chosenBaseBranch: editOr(edits.chosenBaseBranch, saved.chosenBaseBranch),
    ticketsConnectorId: editOr(edits.ticketsConnectorId, saved.ticketsConnectorId),
    projectKey: editOr(edits.projectKey, saved.projectKey),
    label: editOr(edits.label, saved.label),
    documentationId: editOr(edits.documentationId, saved.documentationId),
    adrLocation: editOr(edits.adrLocation, saved.adrLocation),
    domainLocation: editOr(edits.domainLocation, saved.domainLocation),
    logsId: editOr(edits.logsId, saved.logsId),
    followComments: editOr(edits.followComments, saved.followComments),
  };
};

const FORM_FIELDS: readonly (keyof ProjectFormValues)[] = [
  'chosenBaseBranch',
  'ticketsConnectorId',
  'projectKey',
  'label',
  'documentationId',
  'adrLocation',
  'domainLocation',
  'logsId',
  'followComments',
];

// Whether the form says something the project does not: Discard has something to discard, and
// leaving asks first. An edit typed back to what is saved is no change.
export const projectFormChanged = (project: ProjectView, values: ProjectFormValues): boolean => {
  const saved = projectFormOf(project);
  return FORM_FIELDS.some((field) => saved[field] !== values[field]);
};

// The same, for the project chosen: none while there is no project.
export const projectEditsChanged = (project: ProjectView | null, edits: ProjectEdits): boolean =>
  project !== null && projectFormChanged(project, withProjectEdits(project, edits));

const connection = (connectorId: string) => (connectorId === '' ? null : { connectorId });

// The triage reads the logs: a project left with none has its triage turned off in the same write,
// which the API would otherwise refuse (TRIAGE_NEEDS_LOGS). With logs, its schedule is left as it is.
const triageOf = (values: ProjectFormValues): UpdateProjectBody['triage'] =>
  values.logsId === '' ? { everyHours: null } : undefined;

// The whole configuration is sent: a role left empty is sent as none. A refused field is named by
// the last segment of its path, which is the name of its input.
export const projectBody = (values: ProjectFormValues): FormResult<UpdateProjectBody> =>
  parseWith(
    updateProjectBodySchema,
    {
      chosenBaseBranch: values.chosenBaseBranch,
      connectors: {
        tickets:
          values.ticketsConnectorId === ''
            ? null
            : {
                connectorId: values.ticketsConnectorId,
                projectKey: orNull(values.projectKey.trim()),
                label: orNull(values.label.trim()),
              },
        documentation:
          values.documentationId === ''
            ? null
            : {
                connectorId: values.documentationId,
                adrLocation: orNull(values.adrLocation.trim()),
                domainLocation: orNull(values.domainLocation.trim()),
              },
        logs: connection(values.logsId),
      },
      triage: triageOf(values),
      followComments: values.followComments,
    },
    LAST_SEGMENT,
  );

// What a refused field needs, beside it; the bounds are the API's. The tracker's project in the words of
// the Tickets connector chosen (TicketsKey): a project key, a repository, a project's path.
export const projectFieldIssuesOf = (ticketsKey: TicketsKey) =>
  ({
    chosenBaseBranch: { key: 'workspace:invalid.baseBranch' },
    projectKey: { key: `workspace:invalid.projectKey.${ticketsKey}` },
    label: { key: 'workspace:invalid.label' },
    adrLocation: { key: 'workspace:invalid.page' },
    domainLocation: { key: 'workspace:invalid.page' },
  }) satisfies FieldIssues;

// The fields of the project's form that the contract can refuse, each with its sentence.
export type ProjectIssueField = keyof ReturnType<typeof projectFieldIssuesOf>;

// The two pages of a project's documentation, each an input of the project's form.
export type DocumentationPage = 'adrLocation' | 'domainLocation';

export const DOCUMENTATION_PAGES: readonly DocumentationPage[] = ['adrLocation', 'domainLocation'];

export interface TicketFilterSentence {
  key: GroupKey<'workspace', 'configure.filter'>;
  values: { projectKey: string; label: string };
}

// The key and the label the contract would take: a sentence never repeats what it refuses.
const takenFilter = ticketsConnectionBodySchema.pick({ projectKey: true, label: true });

// The filter in words, so the member sees what the Builder lists before saving: none until a
// connector and a project key are there, nor while the contract refuses them — the refusal is said
// beside the field.
export const ticketFilterOf = ({
  ticketsConnectorId,
  projectKey,
  label,
}: ProjectFormValues): TicketFilterSentence | null => {
  const key = projectKey.trim();
  const trimmedLabel = label.trim();
  const taken = takenFilter.safeParse({ projectKey: key, label: orNull(trimmedLabel) }).success;
  if (ticketsConnectorId === '' || key === '' || !taken) {
    return null;
  }
  return {
    key: trimmedLabel === '' ? 'configure.filter.withoutLabel' : 'configure.filter.withLabel',
    values: { projectKey: key, label: trimmedLabel },
  };
};
