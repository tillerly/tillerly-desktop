import type { ComponentProps } from 'react';
import { TableCell } from '@tillerly/ui/atoms/table';
import { cn } from '@tillerly/ui/lib/utils';

// The last cell of a row: its actions, at the end of the line.
export const RowActionsCell = ({ className, ...props }: ComponentProps<typeof TableCell>) => (
  <TableCell className={cn('text-right', className)} {...props} />
);
