import { EllipsisIcon } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';

interface SideMenuProps {
  // What the row is: "Version 3", "Current Default instructions".
  name: string;
  // Its button: where the focus goes back once a question it opened closes.
  trigger?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}

// The ⋯ of a row of the history, its items given.
export const SideMenu = ({ name, trigger, children }: SideMenuProps) => {
  const { t } = useTranslation('prompts');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size="icon-sm"
          className="mt-1 shrink-0"
          aria-label={t('studio.history.actions', { name })}
        >
          <EllipsisIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
