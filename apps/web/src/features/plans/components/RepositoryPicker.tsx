import { useState, type KeyboardEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useProjects } from '@/features/workspace';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { Input } from '@tillerly/ui/atoms/input';
import { ScrollArea } from '@tillerly/ui/atoms/scroll-area';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { Async } from '@tillerly/ui/organisms/Async';
import type { NewPlanField } from '../form/new-plan';
import {
  isSearchSubmit,
  newPlanCandidatesOf,
  noCandidateOf,
  offerOf,
  pickerLegendOf,
} from '../repositories';
import { RepositoryOption } from './RepositoryOption';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// The list with none to offer: none matches the search, or there is no repository at all — then
// where they come from, Settings › Projects.
const NoCandidate = ({ projects }: { projects: readonly ProjectView[] }) => {
  const { t } = useTranslation('plans');
  return (
    <span className="p-2 text-sm text-muted-foreground">
      <Trans
        t={t}
        i18nKey={noCandidateOf(projects)}
        components={{
          projects: <Link to={inShownTenant(PROJECTS_PATH)} className={linkClassName} />,
        }}
      />
    </span>
  );
};

interface CandidatesProps {
  // Every project read, and those the list offers.
  projects: readonly ProjectView[];
  candidates: ProjectView[];
  selected: readonly string[];
  onToggle: (projectId: string) => void;
  // Whether the schema refused the list at the last submit: each checkbox says so. The focus goes to
  // the group's first control shown (focusTargetOf).
  invalid: boolean;
}

const Candidates = ({ projects, candidates, selected, onToggle, invalid }: CandidatesProps) => {
  if (candidates.length === 0) {
    return <NoCandidate projects={projects} />;
  }
  return (
    <>
      {candidates.map((project) => (
        <RepositoryOption
          layout="wrap"
          key={project.id}
          project={project}
          offer={offerOf(project, selected)}
          checked={selected.includes(project.id)}
          onToggle={onToggle}
          invalid={invalid}
        />
      ))}
    </>
  );
};

interface RepositoryPickerProps {
  selected: readonly string[];
  onToggle: (projectId: string) => void;
  // The new plan's refusal at the last submit, and its sentences.
  form: SchemaFields<NewPlanField>;
}

// The repositories of a new plan: a searchable checklist of the ones in the repositories folder,
// under a legend that counts the checked ones, the group described by its refusal.
export const RepositoryPicker = ({ selected, onToggle, form }: RepositoryPickerProps) => {
  const { t } = useTranslation('plans');
  const projects = useProjects();
  const [search, setSearch] = useState('');
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isSearchSubmit(event)) {
      event.preventDefault();
    }
  };
  return (
    <SchemaField
      form={form}
      name="projectIds"
      legend={t(pickerLegendOf(selected.length), { count: selected.length })}
    >
      {(control) => (
        <>
          <Input
            aria-label={t('newPlan.search')}
            placeholder={t('newPlan.search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <ScrollArea className="h-48 rounded-lg border">
            <div className="grid gap-1 p-2 md:grid-cols-2 xl:grid-cols-3">
              <Async query={projects}>
                {(list) => (
                  <Candidates
                    projects={list}
                    candidates={newPlanCandidatesOf(list, { selected, search })}
                    selected={selected}
                    onToggle={onToggle}
                    invalid={control.invalid}
                  />
                )}
              </Async>
            </div>
          </ScrollArea>
        </>
      )}
    </SchemaField>
  );
};
