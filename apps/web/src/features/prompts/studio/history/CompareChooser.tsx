import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Popover, PopoverContent, PopoverTrigger } from '@tillerly/ui/atoms/popover';
import type { StudioState } from '../use-studio';
import { firstCompareOf, type ComparePair } from './history';
import { SidePicker } from './SidePicker';
import type { PromptView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The foot of the history: Compare…, two sides chosen among the history's, then compared in the
// editor panel (07-PROMPTS.md, Version History).
export const CompareChooser = ({ prompt, studio }: { prompt: PromptView; studio: StudioState }) => {
  const { t } = useTranslation('prompts');
  const [open, setOpen] = useState(false);
  const [pair, setPair] = useState<ComparePair>(() => firstCompareOf(prompt));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="w-full">
          {t('studio.history.compare')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3">
        <SidePicker
          label={t('studio.compare.first')}
          sides={studio.sides}
          value={pair.first}
          onChange={(first) => setPair({ first, second: pair.second })}
        />
        <SidePicker
          label={t('studio.compare.second')}
          sides={studio.sides}
          value={pair.second}
          onChange={(second) => setPair({ first: pair.first, second })}
        />
        <Button
          size="sm"
          className="self-end"
          onClick={() => {
            setOpen(false);
            studio.openCompare(pair);
          }}
        >
          {t('studio.history.compareConfirm')}
        </Button>
      </PopoverContent>
    </Popover>
  );
};
