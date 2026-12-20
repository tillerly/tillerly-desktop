import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { scopeLabelOf } from '../labels';
import { offersScopeChoice, scopeValueOf, type ScopeOption } from '../scopes';
import type { OutcomesSearch } from '../search';

interface ScopeSelectProps {
  options: readonly ScopeOption[];
  search: OutcomesSearch;
  onScope: (option: ScopeOption) => void;
}

// Whose figures are shown: Me, the organization, a team, or the member opened from a row; no menu
// when Me is all there is.
export const ScopeSelect = ({ options, search, onScope }: ScopeSelectProps) => {
  const { t } = useTranslation('outcomes');
  if (!offersScopeChoice(options)) {
    return null;
  }
  return (
    <NativeSelect
      size="sm"
      aria-label={t('scope.label')}
      value={scopeValueOf(search.scope, search.id)}
      onChange={(event) => {
        const chosen = options.find((option) => option.value === event.target.value);
        if (chosen !== undefined) {
          onScope(chosen);
        }
      }}
    >
      {options.map((option) => (
        <NativeSelectOption key={option.value} value={option.value}>
          {scopeLabelOf(option)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
};
