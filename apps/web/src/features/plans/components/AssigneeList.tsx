import { CheckIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { list } from '@tillerly/ui/lib/format/format';
import { cn } from '@tillerly/ui/lib/utils';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@tillerly/ui/atoms/command';
import { ASSIGNEE_LINE, assigneeNoteOf, canTake } from '../reassign';
import type { AssigneeView } from '@tillerly/contracts/reassign/reassign.types';

interface AssigneeListProps {
  assignees: readonly AssigneeView[];
  chosen: string | null;
  onChoose: (id: string) => void;
  // While the Reassign is sent, nobody else can be chosen.
  disabled: boolean;
}

// A member as the list names them: their name, then their teams in common, and what keeps them from
// taking it or what to know before choosing them — under the name, so that both wrap at any width.
const AssigneeLabel = ({ assignee }: { assignee: AssigneeView }) => {
  const { t } = useTranslation('plans');
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate">{assignee.name}</span>
      <span className="text-xs text-muted-foreground">
        {t(ASSIGNEE_LINE[assigneeNoteOf(assignee)], {
          teams: list(assignee.teams),
          repositories: list(assignee.missingRepositories),
        })}
      </span>
    </span>
  );
};

// The members who can take the plan, found by name: one who lacks a repository of it is listed,
// and cannot be chosen (D59). The one chosen is said, beside its check mark.
export const AssigneeList = ({ assignees, chosen, onChoose, disabled }: AssigneeListProps) => {
  const { t } = useTranslation('plans');
  return (
    <Command className="rounded-md border" label={t('reassign.members')}>
      <CommandInput placeholder={t('reassign.search')} aria-label={t('reassign.search')} />
      <CommandList label={t('reassign.members')}>
        <CommandEmpty>{t('reassign.noMatch')}</CommandEmpty>
        <CommandGroup>
          {assignees.map((assignee) => (
            <CommandItem
              key={assignee.id}
              value={assignee.id}
              keywords={[assignee.name]}
              disabled={disabled || !canTake(assignee)}
              onSelect={() => onChoose(assignee.id)}
            >
              <CheckIcon className={cn(assignee.id !== chosen && 'opacity-0')} />
              <AssigneeLabel assignee={assignee} />
              {assignee.id === chosen && <span className="sr-only">{t('reassign.chosen')}</span>}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
};
