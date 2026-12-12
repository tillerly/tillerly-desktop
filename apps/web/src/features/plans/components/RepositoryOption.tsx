import { useId } from 'react';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { cn } from '@tillerly/ui/lib/utils';
import { Field, FieldContent, FieldLabel } from '@tillerly/ui/atoms/field';
import { OFFER_DISABLED, OFFER_NOTED, type RepositoryOffer } from '../repositories';
import { RepositoryNote } from './RepositoryNote';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// How a long name fits: truncated in the Plan tab's columns — min-w-0, or the grid would widen to
// it; wrapped in a new plan's list, inside a ScrollArea where the text cannot truncate.
type OptionLayout = 'truncate' | 'wrap';

const LAYOUT: Record<OptionLayout, { field: string; content: string; label: string }> = {
  truncate: { field: 'min-w-0', content: 'min-w-0', label: 'w-full truncate' },
  wrap: { field: '', content: 'min-w-0 flex-1', label: 'wrap-break-word' },
};

interface RepositoryOptionProps {
  layout: OptionLayout;
  project: Pick<ProjectView, 'id' | 'name'>;
  offer: RepositoryOffer;
  checked: boolean;
  onToggle: (projectId: string) => void;
  // Whether the list it is in was refused at the last submit (a new plan's projectIds): the
  // checkbox says so. Never in the Plan tab, which saves each check on its own.
  invalid?: boolean;
}

// A repository a plan lists, and why it cannot take it as it is: the note under its name describes
// its checkbox.
export const RepositoryOption = ({
  layout,
  project,
  offer,
  checked,
  onToggle,
  invalid,
}: RepositoryOptionProps) => {
  const id = useId();
  const noteId = useId();
  const classes = LAYOUT[layout];
  return (
    <Field
      orientation="horizontal"
      className={cn('items-start rounded-md px-2 py-1 hover:bg-muted', classes.field)}
    >
      <Checkbox
        id={id}
        aria-invalid={invalid}
        className="mt-0.5"
        checked={checked}
        disabled={OFFER_DISABLED[offer]}
        aria-describedby={OFFER_NOTED[offer] ? noteId : undefined}
        onCheckedChange={() => onToggle(project.id)}
      />
      {/* The name keeps the row's width: the note goes under it. */}
      <FieldContent className={classes.content}>
        <FieldLabel htmlFor={id} className={cn('block font-normal', classes.label)}>
          {project.name}
        </FieldLabel>
        <RepositoryNote id={noteId} offer={offer} />
      </FieldContent>
    </Field>
  );
};
