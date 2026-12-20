import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { DropdownMenu, DropdownMenuTrigger } from '@tillerly/ui/atoms/dropdown-menu';
import { ListMenuContent, ListMenuGroup, ListMenuMore, ListMenuNote } from './ListMenu';
import type { PagedList } from './LoadMore';

// A list of the sidebar in a menu (D218): headed by the list's title, a group named by its title with
// how many it holds, Load more as a menu item that keeps the menu open on the rows the next page adds,
// and the list's sentence when it holds nothing, an item the arrows reach and a screen reader reads,
// disabled.

// The list's sentence when it holds nothing; none when it holds rows.
const EmptyNote = ({ note }: { note: string | null }) => {
  if (note === null) {
    return null;
  }
  return <ListMenuNote>{note}</ListMenuNote>;
};

const pagedList = (hasNextPage: boolean, fetchNextPage: () => unknown): PagedList => ({
  hasNextPage,
  isFetchingNextPage: false,
  isFetchNextPageError: false,
  error: null,
  fetchNextPage,
});

// The menu of Plans: a group, the sentence of an empty list when one is given, Load more.
const openMenu = async (list: PagedList, note: string | null = null) => {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Plans list</DropdownMenuTrigger>
      <ListMenuContent title="Plans">
        <ListMenuGroup title="Needs you" size={2}>
          <span>rows</span>
        </ListMenuGroup>
        <EmptyNote note={note} />
        <ListMenuMore list={list} />
      </ListMenuContent>
    </DropdownMenu>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Plans list' }));
  return { user, menu: await screen.findByRole('menu', { name: 'Plans list' }) };
};

describe('ListMenu', () => {
  test('Given a list with a next page, when Load more is chosen in its menu, then the next page is asked and the menu stays open, headed by its title and its group with how many it holds', async () => {
    const fetchNextPage = vi.fn();
    const { user, menu } = await openMenu(pagedList(true, fetchNextPage));

    expect(within(menu).getByText('Plans')).toBeTruthy();
    const group = within(menu).getByRole('group', { name: 'Needs you' });
    expect(group.textContent).toBe('Needs you2rows');
    await user.click(within(menu).getByRole('menuitem', { name: 'Load more' }));

    expect(fetchNextPage).toHaveBeenCalledOnce();
    expect(screen.getByRole('menu', { name: 'Plans list' })).toBeTruthy();
  });

  test('Given the last page read, when the menu opens, then it offers no Load more', async () => {
    const { menu } = await openMenu(pagedList(false, vi.fn()));

    expect(within(menu).queryByRole('menuitem', { name: 'Load more' })).toBeNull();
  });

  test('Given a list that holds nothing, when its menu opens and the arrows move, then its sentence is an item they reach, disabled, and choosing it does nothing: the menu stays open', async () => {
    const { user, menu } = await openMenu(pagedList(false, vi.fn()), 'No plan yet.');

    const note = within(menu).getByRole('menuitem', { name: 'No plan yet.' });
    expect(note.getAttribute('aria-disabled')).toBe('true');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(note);
    await user.keyboard('{Enter}');

    expect(screen.getByRole('menu', { name: 'Plans list' })).toBe(menu);
  });
});
