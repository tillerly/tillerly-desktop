import type { ReactNode } from 'react';

interface PageProps {
  // The one h1 of the page.
  title: ReactNode;
  // What the page is for.
  description?: ReactNode;
  actions?: ReactNode;
  // Its content; none for a page whose panes hold it under the header (a session's log).
  children?: ReactNode;
}

// What the page is for and its content, padded by 24 px: nothing at all when it has neither, so that
// no empty band sits under the header.
const PageBody = ({ description, children }: Pick<PageProps, 'description' | 'children'>) => {
  if (!description && !children) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-6 p-6">
      {description && <div className="text-sm text-muted-foreground">{description}</div>}
      {children}
    </div>
  );
};

// Every page of the main pane (D138, design/dashboard/01-PRINCIPLES.md §1): a header of 52 px with
// the title on the left and the page's actions on the right, then what the page is for and its content
// in a pane padded by 24 px.
export const Page = ({ title, description, actions, children }: PageProps) => (
  <div className="flex min-w-0 flex-col">
    <header className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-6 py-2">
      <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    <PageBody description={description}>{children}</PageBody>
  </div>
);
