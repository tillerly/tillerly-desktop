import type { HeadingLevel } from './markdown';

// How each block of the planner's Markdown looks (the Markdown component renders markdown.ts's
// tree with it): the tags and the classes of the Typography page of shadcn/ui, in the theme's
// tokens.
export const HEADING_TAG: Record<HeadingLevel, 'h3' | 'h4' | 'h5' | 'h6'> = {
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
};

export const HEADING_CLASS: Record<HeadingLevel, string> = {
  3: 'mt-4 scroll-m-20 text-lg font-semibold tracking-tight first:mt-0',
  4: 'mt-3 scroll-m-20 text-base font-semibold tracking-tight first:mt-0',
  5: 'mt-3 text-sm font-semibold first:mt-0',
  6: 'mt-3 text-sm font-medium first:mt-0',
};

export const LIST_TAG: Record<'ordered' | 'unordered', 'ol' | 'ul'> = {
  ordered: 'ol',
  unordered: 'ul',
};

export const LIST_MARKER: Record<'ordered' | 'unordered', string> = {
  ordered: 'list-decimal',
  unordered: 'list-disc',
};

export const listKindOf = ({ ordered }: { ordered: boolean }): 'ordered' | 'unordered' =>
  ordered ? 'ordered' : 'unordered';

// Inline code: the theme's spacing steps nearest the Typography page's 0.3rem and 0.2rem.
export const INLINE_CODE_CLASS = 'relative rounded bg-muted px-1.25 py-0.75 font-mono text-xs';
