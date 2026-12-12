import type { ReactNode } from 'react';
import { Link } from 'react-router';

// A page's title as the way to it (06-run): the crumbs of the pages above it, then the page's own
// name.
export interface TrailCrumb {
  label: string;
  // Where it leads; none for one that names a thing with no page (a ticket's key), set in mono.
  to: string | null;
}

const CrumbOf = ({ crumb }: { crumb: TrailCrumb }) => {
  if (crumb.to === null) {
    return <span className="font-mono text-sm font-normal text-text-3">{crumb.label}</span>;
  }
  return (
    <Link to={crumb.to} className="font-normal text-text-3 hover:text-foreground">
      {crumb.label}
    </Link>
  );
};

// A page's title as the way to it (06-run): the pages above it in grey, each a link, then the page's
// own name. It goes inside the page's h1.
export const Trail = ({
  crumbs,
  children,
}: {
  crumbs: readonly TrailCrumb[];
  children: ReactNode;
}) => (
  <span className="flex flex-wrap items-baseline gap-x-2">
    {crumbs.map((crumb) => (
      <span key={crumb.label} className="flex items-baseline gap-2">
        <CrumbOf crumb={crumb} />
        <span aria-hidden className="font-normal text-text-3">
          /
        </span>
      </span>
    ))}
    <span>{children}</span>
  </span>
);
