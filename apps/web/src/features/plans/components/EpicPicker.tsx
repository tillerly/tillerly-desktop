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
import { NO_EPIC, type EpicChoice } from '../form/epic';
import { FIXED_EPIC_CHOICES } from '../labels';
import { epicLabelOf } from '../plan-epic';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/lib/form/use-debounced-value';
import { EpicOptions } from './EpicOptions';
import type { TrackerEpic } from '@tillerly/contracts/connectors/trackers/trackers.types';

interface EpicPickerProps {
  id: string;
  // The id of what describes it: the field's hint.
  describedBy: string | undefined;
  value: EpicChoice;
  // The repositories whose trackers' open epics are offered.
  projectIds: string[];
  disabled: boolean;
  onChange: (epic: EpicChoice) => void;
}

// The epic of a plan, chosen in a list: none, a new one, or an open epic of its repositories'
// trackers, found by the words of its title. The epics are read only while the list is open.
export const EpicPicker = ({
  id,
  describedBy,
  value,
  projectIds,
  disabled,
  onChange,
}: EpicPickerProps) => {
  const { t } = useTranslation('plans');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const settledSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);

  const choose = (epic: EpicChoice) => {
    onChange(epic);
    setOpen(false);
  };
  const pickEpic = ({ key, summary }: TrackerEpic) => choose({ mode: 'existing', key, summary });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-describedby={describedBy}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{epicLabelOf(value)}</span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t('epic.search')}
            aria-label={t('epic.search')}
          />
          <CommandList>
            <CommandGroup>
              {FIXED_EPIC_CHOICES.map((choice) => (
                <CommandItem
                  key={choice.mode}
                  value={choice.mode}
                  onSelect={() => choose({ ...NO_EPIC, mode: choice.mode })}
                >
                  {t(choice.label)}
                </CommandItem>
              ))}
            </CommandGroup>
            <EpicOptions projectIds={projectIds} search={settledSearch} onPick={pickEpic} />
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
