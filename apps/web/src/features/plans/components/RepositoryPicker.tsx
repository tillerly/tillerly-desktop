import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useProjects } from '@/features/workspace';
import { Input } from '@tillerly/ui/atoms/input';
import { ScrollArea } from '@tillerly/ui/atoms/scroll-area';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { Async } from '@tillerly/ui/organisms/Async';
import type { NewPlanField } from '../form/new-plan';
import { isSearchSubmit, newPlanCandidatesOf, offerOf, pickerLegendOf } from '../repositories';
import { RepositoryOption } from './RepositoryOption';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface CandidatesProps {
  candidates: ProjectView[];
  selected: readonly string[];
  onToggle: (projectId: string) => void;
  // Whether the schema refused the list at the last submit: each checkbox says so. The focus goes to
  // the group's first control shown (focusTargetOf).
  invalid: boolean;
}

const Candidates = ({ candidates, selected, onToggle, invalid }: CandidatesProps) => {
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
