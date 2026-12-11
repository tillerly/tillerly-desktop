import { useId, type ReactNode } from 'react';

interface SettingRowProps {
  title: ReactNode;
  // What it sets, under the title.
  hint: ReactNode;
  // Its control, and what is said about it under it.
  children: ReactNode;
}

// A setting of a page of settings (design/dashboard/03-COMPONENTS.md, setting rows): its title and
// hint on the left, its control on the right, a hairline between two; one column on a narrow pane.
// A region named by its title.
export const SettingRow = ({ title, hint, children }: SettingRowProps) => {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="@container border-b border-row-border py-5 first:pt-0 last:border-b-0"
    >
      {/* The container is the row, so that the columns follow the pane, not the window. */}
      <div className="grid gap-x-8 gap-y-3 @2xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-1">
          <h2 id={id} className="text-sm font-medium">
            {title}
          </h2>
          <p className="text-sm text-text-2">{hint}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-3">{children}</div>
      </div>
    </section>
  );
};
