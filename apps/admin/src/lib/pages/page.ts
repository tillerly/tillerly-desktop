import type { ParseKeys } from 'i18next';
import type { LucideIcon } from 'lucide-react';
import type { ReactElement } from 'react';
import type { z } from 'zod';

// A page of the control panel, as its frame mounts it: its path under the panel's base (/admin), where
// it is put, its entry in the header, and what renders there. The feature's barrel exports the
// descriptors of its pages, and app/pages.ts lists them once: the router and the header both read that
// list, so a page cannot be routed and not offered, or the reverse.
//
// Outside the frame (the sign-in page, before anyone is known), or a page of the panel's frame, a
// super admin's (D116).
export type PagePlace = 'outside' | 'panel';

// An entry of the panel's header: its words and its icon.
export interface NavEntry {
  label: ParseKeys<'shell'>;
  icon: LucideIcon;
}

// The parameters of the URL, as the router reads them.
export type RouteParams = Readonly<Record<string, string | undefined>>;

export interface PageSpec {
  path: string;
  place: PagePlace;
  // A page the header offers.
  nav?: NavEntry;
}

export interface PageDescriptor extends PageSpec {
  // The page for the URL's parameters; none when they are wrong, which the frame answers with
  // "Page not found" instead of showing another page.
  render: (params: RouteParams) => ReactElement | null;
}

// A descriptor written whole from its spec and what renders it.
const descriptorOf = (
  spec: PageSpec,
  render: (params: RouteParams) => ReactElement | null,
): PageDescriptor => ({ path: spec.path, place: spec.place, nav: spec.nav, render });

// A page whose path has no parameter. Rendered when the route matches, never at module load.
export const pageOf = (spec: PageSpec, render: () => ReactElement): PageDescriptor =>
  descriptorOf(spec, () => render());

// A page whose parameters are parsed before it renders, with the API's own param schemas
// (route-params.ts): the page receives them typed.
export const parsedPageOf = <T>(
  spec: PageSpec,
  schema: z.ZodType<T>,
  render: (params: T) => ReactElement,
): PageDescriptor =>
  descriptorOf(spec, (params) => {
    const parsed = schema.safeParse(params);
    return parsed.success ? render(parsed.data) : null;
  });

// The pages the frame puts at one place, in the order of the list.
export const pagesIn = (
  pages: readonly PageDescriptor[],
  place: PagePlace,
): readonly PageDescriptor[] => pages.filter((page) => page.place === place);
