import type { ReactNode } from 'react';

interface SectionHeaderProps {
  id: string;
  title: string;
  description: string;
  action: ReactNode;
}

// A section's title, its line of words, and what adds to it, at the end of the line.
export const SectionHeader = ({ id, title, description, action }: SectionHeaderProps) => (
  <div className="flex items-start justify-between gap-4">
    <div className="flex min-w-0 flex-col gap-0.5">
      <h3 id={id} className="text-sm font-medium">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
    {action}
  </div>
);
