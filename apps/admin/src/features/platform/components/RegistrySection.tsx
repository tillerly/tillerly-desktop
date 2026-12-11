import { useId, type ReactNode } from 'react';

interface RegistrySectionProps {
  title: string;
  // How many it lists, formatted.
  count: string;
  children: ReactNode;
}

// A part of an organization's registry: its label and its count, a section label of the design
// (01-PRINCIPLES: 12 px, weight 500, grey, never bold), then its list.
export const RegistrySection = ({ title, count, children }: RegistrySectionProps) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-xs font-medium text-text-3">
        {title} <span className="tabular-nums">{count}</span>
      </h2>
      {children}
    </section>
  );
};
