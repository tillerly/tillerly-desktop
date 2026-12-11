import type { ReactNode } from 'react';
import { Button } from '@tillerly/ui/atoms/button';
import { DraftFormCard } from './DraftFormCard';

interface DraftAdderProps {
  // The button's words: Add a ticket, Add an ADR.
  label: string;
  adding: boolean;
  // While the plan is publishing, nothing is added.
  shown: boolean;
  onAdd: () => void;
  // The form of the new draft.
  children: ReactNode;
}

// Under a list of drafts: the button that adds one, then its form in its place.
export const DraftAdder = ({ label, adding, shown, onAdd, children }: DraftAdderProps) => {
  if (adding) {
    return <DraftFormCard>{children}</DraftFormCard>;
  }
  if (!shown) {
    return null;
  }
  return (
    <Button size="sm" variant="outline" className="w-fit" onClick={onAdd}>
      {label}
    </Button>
  );
};
