import { TableHead, TableHeader, TableRow } from '@tillerly/ui/atoms/table';
import { columnClassOf, type Column } from './columns';

// The words of a head; read by a screen reader only for the column of the row's actions.
const HeadWords = ({ text, srOnly }: { text: string; srOnly: boolean }) => {
  if (!srOnly) {
    return <>{text}</>;
  }
  return <span className="sr-only">{text}</span>;
};

interface ColumnHeadsProps<K extends string> {
  // The columns, in their order: the rows render their cells in the same.
  columns: readonly Column<K>[];
  // The words of a column's key, from the feature's bundle.
  labelOf: (label: K) => string;
}

// The head of a table: one cell per column, in its words.
export function ColumnHeads<K extends string>({ columns, labelOf }: ColumnHeadsProps<K>) {
  return (
    <TableHeader>
      <TableRow>
        {columns.map((column) => (
          <TableHead key={column.label} className={columnClassOf(column)}>
            <HeadWords text={labelOf(column.label)} srOnly={column.srOnly ?? false} />
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}
