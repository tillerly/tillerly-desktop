import type {
  UpdatePlanBody,
  PlanDetailView,
  PlanRepositoryView,
} from '@tillerly/contracts/plans/plans.types';
import { PlusIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsMine } from '@/features/members';
import { useProjects } from '@/features/workspace';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { pressUnlessBusy } from '@tillerly/ui/lib/once/press-unless-busy';
import { cn } from '@tillerly/ui/lib/utils';
import { BUSY_LOOK } from '@tillerly/ui/molecules/busy-look';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@tillerly/ui/atoms/command';
import { Popover, PopoverContent, PopoverTrigger } from '@tillerly/ui/atoms/popover';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Async } from '@tillerly/ui/organisms/Async';
import { addRepositoryBody, removeRepositoryBody } from '../form/plan-settings';
import { useUpdatePlan } from '../queries';
import { addsRepositories, repositoriesTitleOf } from '../holder';
import { addableOf, isRemovable } from '../repositories';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface ChipProps {
  repository: PlanRepositoryView;
  // Its ✕: the owner's, and never on the last repository (PLAN_WITHOUT_REPOSITORY).
  removable: boolean;
  busy: boolean;
  onRemove: () => void;
}

// The way to take a repository out, on its chip.
const RemoveButton = ({ repository, removable, busy, onRemove }: ChipProps) => {
  const { t } = useTranslation('plans');
  if (!removable) {
    return null;
  }
  return (
    <button
      type="button"
      aria-label={t('repositories.remove', { name: repository.name })}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      onClick={pressUnlessBusy(busy, onRemove)}
      className={cn(
        BUSY_LOOK,
        'rounded-sm text-text-3 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
      )}
    >
      <XIcon className="size-3" />
    </button>
  );
};

// One repository the planner reads: its name — "no longer in the folder" for one that left it —,
// and its ✕.
const RepositoryChip = (props: ChipProps) => {
  const { t } = useTranslation('plans');
  return (
    <li className="flex h-6 items-center gap-1.5 rounded-md border px-2 font-mono text-xs">
      {props.repository.name}
      {!props.repository.present && (
        <span className="font-sans text-text-3">{t('repositoryNote.notPresent')}</span>
      )}
      <RemoveButton
        repository={props.repository}
        removable={props.removable}
        busy={props.busy}
        onRemove={props.onRemove}
      />
    </li>
  );
};

interface AddProps {
  own: readonly string[];
  busy: boolean;
  onAdd: (project: ProjectView) => void;
}

// The member's enabled repositories the plan has not, searched by name.
const AddableList = ({
  projects,
  own,
  onAdd,
}: Omit<AddProps, 'busy'> & { projects: ProjectView[] }) => {
  const { t } = useTranslation('plans');
  return (
    <>
      <CommandEmpty>{t('repositories.noMatch')}</CommandEmpty>
      {addableOf(projects, own).map((project) => (
        <CommandItem
          key={project.id}
          value={project.name}
          onSelect={() => onAdd(project)}
          className="font-mono text-xs"
        >
          {project.name}
        </CommandItem>
      ))}
    </>
  );
};

// + Add repository: a menu of the others, searched as it is typed; choosing one adds it at once.
const AddRepository = ({ own, busy, onAdd }: AddProps) => {
  const { t } = useTranslation('plans');
  const projects = useProjects();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <BusyButton
          variant="ghost"
          size="xs"
          role="combobox"
          aria-expanded={open}
          aria-label={t('repositories.add')}
          busy={busy}
          className="text-text-3"
        >
          <PlusIcon />
          {t('repositories.add')}
        </BusyButton>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput
            placeholder={t('repositories.search')}
            aria-label={t('repositories.search')}
          />
          <CommandList>
            <Async query={projects}>
              {(list) => (
                <AddableList
                  projects={list}
                  own={own}
                  onAdd={(project) => {
                    setOpen(false);
                    onAdd(project);
                  }}
                />
              )}
            </Async>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

// What the owner may do with the chips: add another, and take one out.
const AddIfMine = ({ mine, own, busy, onAdd }: AddProps & { mine: boolean }) => {
  if (!mine) {
    return null;
  }
  return <AddRepository own={own} busy={busy} onAdd={onAdd} />;
};

// Under the plan's title: the repositories the planner reads, a chip each, and + Add
// repository — on a plan that only holds its ticket, its repository alone (D228). Its owner adds one or takes one out at once — the planner reads an added one from its
// next turn, and the conversation says who changed what; a colleague reads them. A refusal is said
// under the chips.
export const PlanRepositoryChips = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  const update = useUpdatePlan();
  const own = plan.repositories.map((repository) => repository.id);
  // The toast follows the write's promise: useWrite settles it once the reads it ends are read
  // again. A refusal is said under the chips, from the write's own state.
  const change = (body: UpdatePlanBody, done: string) =>
    update.mutateAsync({ id: plan.id, body }).then(
      () => toast.success(done),
      () => undefined,
    );
  return (
    <div className="flex shrink-0 flex-col gap-1 border-b px-6 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span id="plan-repositories" className="mr-1 text-xs text-text-3">
          {t(repositoriesTitleOf(plan))}
        </span>
        <ul aria-labelledby="plan-repositories" className="flex flex-wrap items-center gap-1.5">
          {plan.repositories.map((repository) => (
            <RepositoryChip
              key={repository.id}
              repository={repository}
              removable={mine && isRemovable(plan.repositories)}
              busy={update.isPending}
              onRemove={() =>
                change(
                  removeRepositoryBody(repository.id),
                  t('repositories.removed', { name: repository.name }),
                )
              }
            />
          ))}
        </ul>
        <AddIfMine
          mine={addsRepositories(plan, mine)}
          own={own}
          busy={update.isPending}
          onAdd={(project) =>
            change(addRepositoryBody(project.id), t('repositories.added', { name: project.name }))
          }
        />
      </div>
      <ErrorNotice error={update.error} />
    </div>
  );
};
