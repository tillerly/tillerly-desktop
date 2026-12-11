import type { MeView } from '@tillerly/contracts/members/members.types';
import { ChevronDownIcon, KeyRoundIcon, LogOutIcon, UserIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/members';
import { ChangePasswordDialog } from '@/features/passwords';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Async } from '@tillerly/ui/organisms/Async';
import { useSignOutToSignIn } from '../use-sign-out';

// The super admin's name in the panel's header, which opens their menu downwards: Change
// password, then Sign out. A sign-out that failed says so beside it: the person is still signed in.
const AccountMenu = ({ me }: { me: MeView }) => {
  const { t } = useTranslation('signIn');
  const { t: passwordWord } = useTranslation('passwords');
  const { signOut, isPending, error } = useSignOutToSignIn();
  const [changing, setChanging] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger ref={menu} asChild>
          <Button variant="ghost" size="sm">
            <UserIcon data-icon="inline-start" />
            <span className="max-w-48 truncate">{me.user.name}</span>
            <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" className="min-w-48">
          <DropdownMenuItem onSelect={() => setChanging(true)}>
            <KeyRoundIcon />
            {passwordWord('change.menu')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={isPending} onSelect={signOut}>
            <LogOutIcon />
            {t('signOut')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={changing} onOpenChange={setChanging} returnFocusTo={menu} />
      <ErrorNotice error={error} />
    </div>
  );
};

// The person signed in, in the panel's header (D116), by who is asking, which the shell read
// before it drew the frame.
export const HeaderAccountMenu = () => {
  const me = useMe();
  return <Async query={me}>{(viewer) => <AccountMenu me={viewer} />}</Async>;
};
