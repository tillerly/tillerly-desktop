import type { ReactNode } from 'react';
import { cn } from '@tillerly/ui/lib/utils';

// The look of a link in text. A link inside the dashboard is react-router's Link with this class,
// written by the feature: the design system does not route.
export const linkClassName = 'font-medium underline-offset-4 hover:underline';

interface ExternalLinkProps {
  href: string | null;
  children: ReactNode;
  className?: string;
}

// What a link outside the dashboard may open: a web page or a mail, never a `javascript:` or a
// `data:` address an older row may still hold.
const OPENED = /^(?:https?:\/\/|mailto:)/i;

// A link outside the dashboard (a ticket, a pull request, a page of the documentation), in a new tab.
// Without a URL, or with one no browser should open from here, only the text.
export const ExternalLink = ({ href, children, className }: ExternalLinkProps) => {
  if (!href || !OPENED.test(href)) {
    return <>{children}</>;
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(linkClassName, className)}>
      {children}
    </a>
  );
};
