import { cn } from '@tillerly/ui/lib/utils';
import { NUMERIC_COLUMN } from '@tillerly/ui/molecules/numeric-column';

// A column of a table, as its head says it: the key of its words in the feature's bundle, whether
// it holds figures, and the classes of its head (a column hidden on a narrow screen, a narrow one).
// The column of a row's actions has words a screen reader reads, and none on screen.
export interface Column<K extends string = string> {
  label: K;
  numeric?: boolean;
  className?: string;
  srOnly?: boolean;
}

// The classes of a column's head: a column of figures is right-aligned, in digits of one width.
export const columnClassOf = ({ numeric = false, className }: Column): string =>
  cn(numeric && NUMERIC_COLUMN, className);
