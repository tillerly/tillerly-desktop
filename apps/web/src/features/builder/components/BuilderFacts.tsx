import { useTranslation } from 'react-i18next';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import type { Fact } from '../ticket-facts';

// A Builder ticket's facts as rows, their labels in the Builder's words.
export const BuilderFacts = ({ facts }: { facts: readonly Fact[] }) => {
  const { t } = useTranslation('builder');
  return (
    <FactRows
      facts={facts.map((fact) => ({ label: t(fact.label), value: fact.value, mono: fact.mono }))}
    />
  );
};
