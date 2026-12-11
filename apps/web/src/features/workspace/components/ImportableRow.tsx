import { useId } from 'react';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Field, FieldLabel } from '@tillerly/ui/atoms/field';
import { ImportableFacts } from './ImportableFacts';
import type { ImportableRepositoryView } from '@tillerly/contracts/projects/projects.types';

interface ImportableRowProps {
  repository: ImportableRepositoryView;
  checked: boolean;
  pickable: boolean;
  onToggle: (slug: string) => void;
}

// A repository of the code host: its slug, then its main branch and when it last changed, or that it
// is the member's project already.
export const ImportableRow = ({ repository, checked, pickable, onToggle }: ImportableRowProps) => {
  const id = useId();
  return (
    <Field orientation="horizontal" className="items-start rounded-md px-2 py-1 hover:bg-muted">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={checked}
        disabled={!pickable}
        onCheckedChange={() => onToggle(repository.slug)}
      />
      <div className="min-w-0 flex-1">
        {/* Inside a ScrollArea the text cannot truncate: long names wrap. */}
        <FieldLabel htmlFor={id} className="block font-normal wrap-break-word">
          {repository.slug}
        </FieldLabel>
        <ImportableFacts repository={repository} />
      </div>
    </Field>
  );
};
