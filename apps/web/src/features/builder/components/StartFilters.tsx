import { ChevronDownIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from '@tillerly/ui/atoms/sidebar';
import { Async } from '@tillerly/ui/organisms/Async';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { useProjectTickets } from '../queries';
import {
  chosenLabelOf,
  codeHostChoicesOf,
  hasSprints,
  hiddenCountOf,
  repositoryChoicesOf,
  showsCodeHostFilter,
  sprintChoicesOf,
  type FilterChoice,
} from '../start-filter-options';
import { withCodeHost, withRepositoryShown, withSprint } from '../start-filter-params';
import { listedOf } from '../start-list';
import { useStartFilters } from '../use-start-filters';
import type { ProjectTicketView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';

// The rows the filters show while the trackers are first read.
const SKELETON_ROWS = 4;

const FiltersSkeleton = () => (
  <SidebarMenu>
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <SidebarMenuSkeleton key={index} />
    ))}
  </SidebarMenu>
);

interface FilterSectionProps {
  label: string;
  // What the filter holds back, said beside its name — so that a section closed on a filter still
  // shows it; none while it lets every ticket through.
  summary: string | null;
  children: ReactNode;
}

// A filter of the sidebar, open at first: its name closes and opens it, its chevron turned while it
// is closed. The sections hold no height of their own: with many repositories, closing that one
// brings the sprint into sight.
const FilterSection = ({ label, summary, children }: FilterSectionProps) => {
  const id = useId();
  return (
    <Collapsible defaultOpen className="group/filter">
      <div role="group" aria-labelledby={id} className="flex flex-col">
        <SidebarGroupLabel asChild>
          <CollapsibleTrigger
            id={id}
            className="flex w-full items-center gap-2 hover:text-sidebar-foreground"
          >
            <span>{label}</span>
            <span className="min-w-0 flex-1 truncate text-left font-normal">{summary}</span>
            <ChevronDownIcon className="transition-transform group-data-[state=closed]/filter:-rotate-90" />
          </CollapsibleTrigger>
        </SidebarGroupLabel>
        <CollapsibleContent>
          <SidebarGroupContent>{children}</SidebarGroupContent>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

interface ChoiceGroupProps {
  label: string;
  choices: readonly FilterChoice[];
  value: string;
  onChoose: (value: string) => void;
}

// A filter of one value: its choices one under the other, the one on pressed.
const ChoiceGroup = ({ label, choices, value, onChoose }: ChoiceGroupProps) => (
  <FilterSection label={label} summary={chosenLabelOf(choices, value)}>
    <SidebarMenu>
      {choices.map((choice) => (
        <SidebarMenuItem key={choice.value}>
          <SidebarMenuButton
            isActive={choice.value === value}
            className={SELECTED_ENTRY}
            aria-pressed={choice.value === value}
            onClick={() => onChoose(choice.value)}
          >
            <span className="truncate">{choice.label}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  </FilterSection>
);

interface FilterProps {
  listed: ProjectTicketView[];
}

// Offered only when the repositories are on more than one code host, or while one is chosen.
const CodeHostFilter = ({ listed }: FilterProps) => {
  const { t } = useTranslation('builder');
  const { params, filters, refilter } = useStartFilters();
  const choices = codeHostChoicesOf(listed);
  if (!showsCodeHostFilter(choices, filters.codeHost)) {
    return null;
  }
  return (
    <ChoiceGroup
      label={t('start.filters.codeHost')}
      choices={choices}
      value={filters.codeHost}
      onChoose={(codeHost) => refilter(withCodeHost(params, codeHost))}
    />
  );
};

// A checkbox per repository of the code host chosen, with how many tickets it reads; closed, how many
// are unchecked.
const RepositoryFilter = ({ listed }: FilterProps) => {
  const { t } = useTranslation('builder');
  const { params, filters, refilter } = useStartFilters();
  const choices = repositoryChoicesOf(listed, filters.codeHost);
  if (choices.length === 0) {
    return null;
  }
  const hidden = hiddenCountOf(choices, filters.hidden);
  return (
    <FilterSection
      label={t('start.filters.repository')}
      summary={hidden > 0 ? t('start.filters.hidden', { count: hidden }) : null}
    >
      <ul className="flex flex-col">
        {choices.map((choice) => (
          <li key={choice.id}>
            <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-sidebar-accent">
              <Checkbox
                checked={!filters.hidden.includes(choice.id)}
                onCheckedChange={(checked) =>
                  refilter(withRepositoryShown(params, choice.id, checked === true))
                }
                aria-label={t('start.filters.repositoryCount', {
                  name: choice.name,
                  count: choice.count,
                })}
              />
              <span className="min-w-0 flex-1 truncate">{choice.name}</span>
              <span aria-hidden className="font-mono text-2xs text-text-3 tabular-nums">
                {choice.count}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </FilterSection>
  );
};

// Every sprint, the active and the next ones, the backlog; none on a board without sprints.
const SprintFilter = ({ listed }: FilterProps) => {
  const { t } = useTranslation('builder');
  const { params, filters, refilter } = useStartFilters();
  if (!hasSprints(listed)) {
    return null;
  }
  return (
    <ChoiceGroup
      label={t('start.filters.sprint')}
      choices={sprintChoicesOf(listed)}
      value={filters.sprint}
      onChoose={(sprint) => refilter(withSprint(params, sprint))}
    />
  );
};

// The filters of Start Workflow, in the sidebar under the navigation while it is open: the
// code host, the repositories and the sprint, from the tickets listed. They live in the URL, which
// the list in the main pane reads. One group holds them, so that a failed read is said in its
// padding, as the Agents of Work say theirs.
export const StartFilters = () => {
  const { t } = useTranslation('builder');
  const tickets = useProjectTickets();
  return (
    <nav aria-label={t('start.filters.label')} className="group-data-[collapsible=icon]:hidden">
      <SidebarGroup>
        <Async query={tickets} loading={<FiltersSkeleton />}>
          {(view) => {
            const listed = listedOf(view);
            return (
              <div className="flex flex-col gap-4">
                <CodeHostFilter listed={listed} />
                <RepositoryFilter listed={listed} />
                <SprintFilter listed={listed} />
              </div>
            );
          }}
        </Async>
      </SidebarGroup>
    </nav>
  );
};
