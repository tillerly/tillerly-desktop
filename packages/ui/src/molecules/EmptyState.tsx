import type { ReactNode } from 'react';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@tillerly/ui/atoms/empty';

interface EmptyStateProps {
  // What this list will hold.
  title?: string;
  // Why it is empty.
  children?: ReactNode;
  // The one action that fills it.
  action?: ReactNode;
}

export const EmptyState = ({ title, children, action }: EmptyStateProps) => (
  <Empty className="py-8">
    <EmptyHeader>
      {title && <EmptyTitle>{title}</EmptyTitle>}
      {children && <EmptyDescription>{children}</EmptyDescription>}
    </EmptyHeader>
    {action && <EmptyContent>{action}</EmptyContent>}
  </Empty>
);
