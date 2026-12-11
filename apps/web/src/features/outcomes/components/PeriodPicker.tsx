import { CalendarRangeIcon } from 'lucide-react';
import { useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Calendar } from '@tillerly/ui/atoms/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@tillerly/ui/atoms/popover';
import { periodLabelOf } from '../labels';
import {
  dateOfDay,
  OUTCOME_PRESETS,
  presetOf,
  presetRange,
  rangeOfPicked,
  type DayRange,
} from '../periods';

interface PeriodPickerProps {
  range: DayRange;
  today: string;
  // The organization's first day, once read: All time waits for it.
  historyFrom: string | null;
  onPeriod: (range: DayRange) => void;
}

// The period: a preset, or any day to any day on the calendar, one day included. The calendar
// opens on the period shown; a click starts another, its first day alone being one day.
export const PeriodPicker = ({ range, today, historyFrom, onPeriod }: PeriodPickerProps) => {
  const { t } = useTranslation('outcomes');
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<DateRange | undefined>(undefined);
  const chosen = rangeOfPicked(picked);
  const current = presetOf(range, today, historyFrom);
  const show = (next: DayRange) => {
    setOpen(false);
    onPeriod(next);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setPicked({ from: dateOfDay(range.from), to: dateOfDay(range.to) });
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label={t('period.label')}>
          <CalendarRangeIcon data-icon="inline-start" />
          {periodLabelOf(range, today, historyFrom)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <div className="flex flex-col sm:flex-row">
          <ul className="flex flex-wrap gap-1 border-b p-2 sm:flex-col sm:border-r sm:border-b-0">
            {OUTCOME_PRESETS.map((preset) => (
              <li key={preset}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start"
                  aria-pressed={preset === current}
                  disabled={preset === 'allTime' && historyFrom === null}
                  onClick={() => show(presetRange(preset, today, historyFrom ?? today))}
                >
                  {t(`period.presets.${preset}`)}
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 p-2">
            <Calendar
              mode="range"
              resetOnSelect
              numberOfMonths={2}
              defaultMonth={dateOfDay(range.to)}
              selected={picked}
              onSelect={setPicked}
              disabled={{ after: dateOfDay(today) }}
              weekStartsOn={1}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs text-muted-foreground">{t('period.pick')}</p>
              <Button
                size="sm"
                disabled={chosen === null}
                onClick={() => {
                  if (chosen !== null) {
                    show(chosen);
                  }
                }}
              >
                {t('period.apply')}
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
