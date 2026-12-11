import { useId } from 'react';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { sideOf, sideOptionsOf, sideValueOf, type HistorySide } from './history';

interface SidePickerProps {
  label: string;
  sides: readonly HistorySide[];
  value: HistorySide;
  onChange: (side: HistorySide) => void;
}

// One side of a comparison, chosen among the history's (07-PROMPTS.md: a native select).
export const SidePicker = ({ label, sides, value, onChange }: SidePickerProps) => {
  const id = useId();
  return (
    <span className="flex items-center gap-1.5">
      <label htmlFor={id} className="text-xs text-text-2">
        {label}
      </label>
      <NativeSelect
        id={id}
        size="sm"
        value={sideValueOf(value)}
        onChange={(event) => onChange(sideOf(event.target.value) ?? value)}
      >
        {sideOptionsOf(sides).map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </span>
  );
};
