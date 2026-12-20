import type { ReactNode } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MeView } from '@tillerly/contracts/members/members.types';
import { meView } from '@/mocks/fixtures/members';
import { DropdownMenu, DropdownMenuTrigger } from '@tillerly/ui/atoms/dropdown-menu';
import { renderRoutes } from './render';

interface ListMenuPlace {
  // The menu of a list, as its feature exports it.
  menu: ReactNode;
  // The name the sidebar gives its entry, "‹Page› list", which names the menu too.
  trigger: string;
  // The page open, and the route's pattern when the menu reads its params.
  route: string;
  path?: string;
  me?: MeView;
}

// A list's menu of the sidebar collapsed to its icons (D218), opened as the person opens it: inside the
// entry the shell draws around it, not modal, at the page given. It answers the menu, by its name.
export const openListMenu = async ({
  menu,
  trigger,
  route,
  path = '*',
  me = meView(),
}: ListMenuPlace): Promise<HTMLElement> => {
  renderRoutes(
    [
      {
        path,
        element: (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger>{trigger}</DropdownMenuTrigger>
            {menu}
          </DropdownMenu>
        ),
      },
    ],
    route,
    me,
  );
  await userEvent.setup().click(screen.getByRole('button', { name: trigger }));
  return screen.findByRole('menu', { name: trigger });
};

// A menu's title, then each group's heading with how many it holds, as the person reads them.
export const menuHeadingsOf = (menu: HTMLElement): (string | null)[] =>
  Array.from(menu.querySelectorAll('[data-slot="dropdown-menu-label"]')).map(
    (label) => label.textContent,
  );
