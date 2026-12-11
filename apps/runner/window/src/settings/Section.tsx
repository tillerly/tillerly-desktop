import { useId, type ReactNode } from 'react';

interface SectionProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}

// A section of Settings of this machine: its title, what it is for, its action, and its content.
export const Section = ({ title, description, action, children }: SectionProps) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="text-text-2">{description}</p>}
        </div>
        {action}
      </div>
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );
};
