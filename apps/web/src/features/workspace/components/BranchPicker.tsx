import { ChevronsUpDownIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@tillerly/ui/atoms/command';
import { Popover, PopoverContent, PopoverTrigger } from '@tillerly/ui/atoms/popover';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/lib/form/use-debounced-value';
import { FIRST_CHOICE } from '../branch-choices';
import { BranchOptions } from './BranchOptions';

interface BranchPickerProps {
  id: string;
  describedBy: string | undefined;
  // The form field it is, when a form reads it by name.
  name?: string;
  projectId: string;
  // A branch the list never offers (Start's base branch); null for none.
  excluded: string | null;
  // What the trigger says is chosen now, and the first choice of the list, which chooses no branch.
  shown: string;
  firstChoice: string;
  // A branch of the list, or null for the first choice.
  onChange: (branch: string | null) => void;
}

// A branch of a project's repository on its code host, chosen in a list found by its name, after a
// first choice that names none: what a project's base branch (D120) and Start's branch (D136) are each
// a sentence over. The branches are read only while the list is open.
export const BranchPicker = ({
  id,
  describedBy,
  name,
  projectId,
  excluded,
  shown,
  firstChoice,
  onChange,
}: BranchPickerProps) => {
  const { t } = useTranslation('workspace');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const settledSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const choose = (branch: string | null) => {
    onChange(branch);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          name={name}
          aria-describedby={describedBy}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{shown}</span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t('configure.baseBranch.search')}
            aria-label={t('configure.baseBranch.searchLabel')}
          />
          <CommandList>
            <CommandGroup>
              <CommandItem value={FIRST_CHOICE} onSelect={() => choose(null)}>
                {firstChoice}
              </CommandItem>
            </CommandGroup>
            <BranchOptions
              projectId={projectId}
              search={settledSearch}
              excluded={excluded}
              onPick={choose}
            />
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
