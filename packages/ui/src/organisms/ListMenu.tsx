import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { count } from '@tillerly/ui/lib/format/format';
import {
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
} from '@tillerly/ui/atoms/dropdown-menu';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import type { PagedList } from './LoadMore';
import { nextPageErrorOf } from './next-page';

// A list of the sidebar in a menu beside the entry that opens it (D218): the sidebar collapsed to its
// icons, the page's list — its rows, its groups, its button — read from the list's own queries. Its
// pieces, each in the menu's own primitives, so that the arrows, Escape and the focus given back are
// the menu's.
//
// The rows shown while the list is first read.
const SKELETON_ROWS = 3;

// The menu, on the right of its entry, which names it (its trigger, "‹Page› list"), the list's title at its head.
export const ListMenuContent = ({ title, children }: { title: string; children: ReactNode }) => (
  <DropdownMenuContent side="right" align="start" className="w-72">
    <DropdownMenuLabel>{title}</DropdownMenuLabel>
    {children}
  </DropdownMenuContent>
);

// A row: the link it holds, a menu item, on pale green when it is the page shown (the link's
// aria-current), as the open sidebar marks it (D148).
export const ListMenuRow = ({ children }: { children: ReactNode }) => (
  <DropdownMenuItem asChild className="aria-[current=page]:bg-selected">
    {children}
  </DropdownMenuItem>
);

// How many a group holds, beside its heading; nothing when the list does not count it.
const GroupSize = ({ size }: { size: number | undefined }) => {
  if (size === undefined) {
    return null;
  }
  return <span className="font-mono">{count(size)}</span>;
};

// A group of the list under its heading, with how many it holds when the list says it; its title
// names the group for a screen reader.
export const ListMenuGroup = ({
  title,
  size,
  children,
}: {
  title: string;
  size?: number;
  children: ReactNode;
}) => {
  const titleId = useId();
  return (
    <DropdownMenuGroup aria-labelledby={titleId}>
      <DropdownMenuLabel className="flex items-center gap-1.5 pt-2">
        <span id={titleId}>{title}</span>
        <GroupSize size={size} />
      </DropdownMenuLabel>
      {children}
    </DropdownMenuGroup>
  );
};

// Choosing an item that leads nowhere does nothing, and the menu stays open.
const keepOpen = (event: Event) => event.preventDefault();

// A row that leads nowhere — what the list says when it holds nothing, a row with no page —: a menu
// item marked disabled, which the arrows reach and a screen reader reads, and which choosing does
// nothing to. The menu's own `disabled` would take it out of the arrows' way, and so out of what is
// read.
export const ListMenuText = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <DropdownMenuItem aria-disabled="true" onSelect={keepOpen} className={className}>
    {children}
  </DropdownMenuItem>
);

// What the list says when it holds nothing, in its own words.
export const ListMenuNote = ({ children }: { children: ReactNode }) => (
  <ListMenuText className="text-xs text-text-3">{children}</ListMenuText>
);

// The list's place while it is first read.
export const ListMenuSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-1 p-1">
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <Skeleton key={index} className="h-8" />
    ))}
  </div>
);

// Load more, as a menu item: the menu stays open on the rows the next page adds.
const MoreItem = ({ list }: { list: PagedList }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  if (!list.hasNextPage) {
    return null;
  }
  return (
    <DropdownMenuItem
      disabled={list.isFetchingNextPage}
      onSelect={(event) => {
        event.preventDefault();
        void list.fetchNextPage();
      }}
    >
      {t('loadMore')}
    </DropdownMenuItem>
  );
};

// Under a list the API sends by pages: Load more until the last page, and why a page did not come.
export const ListMenuMore = ({ list }: { list: PagedList }) => (
  <>
    <MoreItem list={list} />
    <ErrorNotice error={nextPageErrorOf(list)} />
  </>
);
