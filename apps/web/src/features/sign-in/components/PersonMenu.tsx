import { KeyRoundIcon, LogOutIcon } from 'lucide-react';
import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChangePasswordDialog } from '@/features/passwords';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useSignOutToSignIn } from '../use-sign-out';

interface PersonMenuProps {
  // The organization and the person, as the sidebar's head shows them: the button that opens the
  // menu.
  trigger: ReactElement;
  // What the frame puts first, above the person's own items: where they work and who they are.
  head?: ReactNode;
  // What the frame adds to the menu, between the person's own items and Sign out: the theme (D138).
  children?: ReactNode;
  // Whether Change password and Sign out are offered: the phase 2's, with `online` (D185) — on
  // this machine the person has no password, and is signed in again at once.
  offers: PersonMenuOffers;
}

// The menu of the person signed in, opened from the sidebar's head (D138): what the frame puts
// first, Change password, what the frame adds, Sign out — the first and the last only where they
// are offered (`PersonMenuOffers`, D185).
export interface PersonMenuOffers {
  changePassword: boolean;
  signOut: boolean;
}

// The menu of the person signed in, opened from the sidebar's head, downwards (D138): what the
// frame puts first (Work in, who they are), Change password, what the frame adds, Sign out. A
// sign-out that failed says so beside it: the person is still signed in. (The control panel's
// header has its own, D178.)
export const PersonMenu = ({ trigger, head, children, offers }: PersonMenuProps) => {
  const { signOut, isPending, error } = useSignOutToSignIn();
  const [changing, setChanging] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger ref={menu} asChild>
          {trigger}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="start" className="min-w-48">
          {head}
          <ChangePasswordItem offered={offers.changePassword} onSelect={() => setChanging(true)} />
          {children}
          <SignOutItem offered={offers.signOut} busy={isPending} onSelect={signOut} />
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={changing} onOpenChange={setChanging} returnFocusTo={menu} />
      <ErrorNotice error={error} />
    </>
  );
};

const ChangePasswordItem = ({ offered, onSelect }: { offered: boolean; onSelect: () => void }) => {
  const { t } = useTranslation('passwords');
  if (!offered) {
    return null;
  }
  return (
    <DropdownMenuItem onSelect={onSelect}>
      <KeyRoundIcon />
      {t('change.menu')}
    </DropdownMenuItem>
  );
};

interface SignOutItemProps {
  offered: boolean;
  busy: boolean;
  onSelect: () => void;
}

const SignOutItem = ({ offered, busy, onSelect }: SignOutItemProps) => {
  const { t } = useTranslation('signIn');
  if (!offered) {
    return null;
  }
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={busy} onSelect={onSelect}>
        <LogOutIcon />
        {t('signOut')}
      </DropdownMenuItem>
    </>
  );
};
