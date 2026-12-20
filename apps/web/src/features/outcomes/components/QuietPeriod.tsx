import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@tillerly/ui/atoms/empty';
import { quietDescriptionOf, type OutcomePreset } from '../periods';

interface QuietPeriodProps {
  // The presets offered: those reaching further back than the period shown (quietPresetsOf).
  presets: readonly OutcomePreset[];
  onPreset: (preset: OutcomePreset) => void;
}

// A period where nothing happened (the brief): said so, with the longer periods offered, if any.
export const QuietPeriod = ({ presets, onPreset }: QuietPeriodProps) => {
  const { t } = useTranslation('outcomes');
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{t('quiet.title')}</EmptyTitle>
        <EmptyDescription>{t(quietDescriptionOf(presets))}</EmptyDescription>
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
