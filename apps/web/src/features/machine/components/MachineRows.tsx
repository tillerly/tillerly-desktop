import type { ReactNode } from 'react';

// A row of a list of the machine's — a variable, a folder, a confirmed command — and the list itself.
export interface MachineRow {
  key: string;
  // What the row is: a name, a command or a folder, whole.
  text: string;
  // What is said beside it, if anything.
  aside: string | null;
}

interface MachineRowsProps {
  rows: readonly MachineRow[];
  // What an empty list says.
  none: string;
  actions: (row: MachineRow) => ReactNode;
}

// A list of the machine's — its variables, its folders, what it confirmed —: a row each with its actions,
// or what none means.
export const MachineRows = ({ rows, none, actions }: MachineRowsProps) => {
  if (rows.length === 0) {
    return <p className="text-sm text-text-3">{none}</p>;
  }
  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex items-center gap-3 border-b border-row-border py-1 last:border-b-0"
        >
          <span className="min-w-0 flex-1 font-mono text-sm break-all">{row.text}</span>
          <span className="text-xs text-text-3 empty:hidden">{row.aside}</span>
          <span className="flex shrink-0">{actions(row)}</span>
        </li>
      ))}
    </ul>
  );
};
