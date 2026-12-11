import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@tillerly/ui/atoms/empty';
import type { OutcomePreset } from '../periods';

interface QuietPeriodProps {
  // The presets offered, All time once the organization's first day is known.
  presets: readonly OutcomePreset[];
  onPreset: (preset: OutcomePreset) => void;
}

// A period where nothing happened (the brief): said so, with longer periods offered.
export const QuietPeriod = ({ presets, onPreset }: QuietPeriodProps) => {
  const { t } = useTranslation('outcomes');
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{t('quiet.title')}</EmptyTitle>
        <EmptyDescription>{t('quiet.description')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center">
        {presets.map((preset) => (
          <Button key={preset} variant="outline" size="sm" onClick={() => onPreset(preset)}>
            {t(`period.presets.${preset}`)}
          </Button>
        ))}
      </EmptyContent>
    </Empty>
  );
};
