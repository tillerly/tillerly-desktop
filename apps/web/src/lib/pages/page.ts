import type { ParseKeys } from 'i18next';
import type { LucideIcon } from 'lucide-react';
import type { ReactElement } from 'react';
import type { z } from 'zod';

// A page of a feature, as the frame mounts it: its path, where the frame puts it, its entry in the
// sidebar or among the sections of Settings, and what renders there. Each feature's barrel exports
// the descriptors of its pages, and app/pages.ts lists them once: the router, the sidebar and
// Settings all read that list, so a page cannot be routed and not offered, or the reverse.
//
// Outside the frame (a link an invitation opens, before any organization), a page of the frame, or a
// section of Settings. The control panel is an application of its own (D178).
export type PagePlace = 'outside' | 'frame' | 'settings';

// A count the sidebar shows beside an entry.
export type NavBadge = 'openHumanActions';

type ShellKey = ParseKeys<'shell'>;

// An entry of the sidebar: its words, its icon, and the count beside it.
export interface NavEntry {
  label: ShellKey;
  icon: LucideIcon;
  badge: NavBadge | null;
}

// The parameters of the URL, as the router reads them.
export type RouteParams = Readonly<Record<string, string | undefined>>;

interface PageSpec {
  path: string;
  place: PagePlace;
  // A page of the frame that the sidebar offers.
  nav?: NavEntry;
  // A section of Settings: its words in Settings' links.
  section?: ShellKey;
}

export interface PageDescriptor extends PageSpec {
  // The page for the URL's parameters; none when they are wrong, which the frame answers with
  // "Page not found" instead of showing another page.
  render: (params: RouteParams) => ReactElement | null;
}

// A page whose path has no parameter, rendered when the route matches: a function, as a page with
// parameters (parsedPageOf) is, so that every descriptor renders the same way.
export const pageOf = (spec: PageSpec, render: () => ReactElement): PageDescriptor => ({
  ...spec,
  render: () => render(),
});

// A page whose parameters are parsed before it renders, with the API's own param schemas
// (route-params.ts): the page receives them typed.
export const parsedPageOf = <T>(
  spec: PageSpec,
  schema: z.ZodType<T>,
  render: (params: T) => ReactElement,
): PageDescriptor => ({
  ...spec,
  render: (params) => {
    const parsed = schema.safeParse(params);
    return parsed.success ? render(parsed.data) : null;
  },
});

// The pages the frame puts at one place, in the order of the list.
export const pagesIn = (
  pages: readonly PageDescriptor[],
  place: PagePlace,
): readonly PageDescriptor[] => pages.filter((page) => page.place === place);
