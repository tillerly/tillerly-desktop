import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useProjects } from '@/features/workspace';
import { Field, FieldLabel } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { ScrollArea } from '@tillerly/ui/atoms/scroll-area';
import { Async } from '@tillerly/ui/organisms/Async';
import { NEW_PLAN_ISSUES } from '../form/new-plan';
import { isSearchSubmit, newPlanCandidatesOf, offerOf } from '../repositories';
import { RepositoryOption } from './RepositoryOption';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface CandidatesProps {
  candidates: ProjectView[];
  selected: readonly string[];
  onToggle: (projectId: string) => void;
}

const Candidates = ({ candidates, selected, onToggle }: CandidatesProps) => {
  const { t } = useTranslation('plans');
  if (candidates.length === 0) {
    return <span className="p-2 text-sm text-muted-foreground">{t('newPlan.noMatch')}</span>;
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
        />
      ))}
    </>
  );
};

const PickerLabel = ({ count }: { count: number }) => {
  const { t } = useTranslation('plans');
  if (count === 0) {
    return <FieldLabel>{t('newPlan.repositories')}</FieldLabel>;
  }
  return <FieldLabel>{t('newPlan.repositoriesPicked', { count })}</FieldLabel>;
};

interface RepositoryPickerProps {
  selected: readonly string[];
  onToggle: (projectId: string) => void;
  // The fields the contract's schema refused at the last submit.
  invalid: ReadonlySet<string>;
}

// The repositories of a new plan: a searchable checklist of the ones in the repositories folder.
export const RepositoryPicker = ({ selected, onToggle, invalid }: RepositoryPickerProps) => {
  const { t } = useTranslation('plans');
  const projects = useProjects();
  const [search, setSearch] = useState('');
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isSearchSubmit(event)) {
      event.preventDefault();
    }
  };
  return (
    <Field>
      <PickerLabel count={selected.length} />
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
                candidates={newPlanCandidatesOf(list, { selected, search })}
                selected={selected}
                onToggle={onToggle}
              />
            )}
          </Async>
        </div>
      </ScrollArea>
      <InvalidField field="projectIds" invalid={invalid} issues={NEW_PLAN_ISSUES} />
    </Field>
  );
};
