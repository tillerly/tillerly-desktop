import type { PlatformPersonView } from '@tillerly/contracts/platform/platform.types';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ORGANIZATION_ROLE } from '@/features/members';
import { PasswordLinkDialog } from '@/features/passwords';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { TableCell, TableRow } from '@tillerly/ui/atoms/table';
import { RowActionsCell } from '@tillerly/ui/molecules/RowActionsCell';
import { StatusBadge } from '@tillerly/ui/molecules/StatusBadge';
import { useMakePasswordLink } from '../queries';
import { mayMakePasswordLink } from '../registry';

interface PersonRowProps {
  organizationId: string;
  person: PlatformPersonView;
}

// A super admin makes a password link for anyone of the organization still there, an admin or a
// member, shown once in its dialog. One deactivated has no menu: an invitation brings them back
// first.
const PersonMenu = ({ organizationId, person }: PersonRowProps) => {
  const { t } = useTranslation('platform');
  const { t: passwordWord } = useTranslation('passwords');
  const passwordLink = useMakePasswordLink(organizationId);
  const [linking, setLinking] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const makeLink = () => {
    setLinking(true);
    passwordLink.mutate(person.id);
  };
  if (!mayMakePasswordLink(person)) {
    return null;
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menu}
            variant="ghost"
            size="icon-sm"
            aria-label={t('registry.people.menu', { name: person.name })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={makeLink}>{passwordWord('memberLink.menu')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <PasswordLinkDialog
        name={person.name}
        link={passwordLink}
        open={linking}
        onOpenChange={setLinking}
        returnFocusTo={menu}
      />
    </>
  );
};

// A person of the organization, as the platform sees them (D35): their name — badged when they were
// deactivated —, their email and their role. Never their work.
export const PersonRow = ({ organizationId, person }: PersonRowProps) => {
  const { t } = useTranslation('platform');
  const { t: roleWord } = useTranslation('members');
  return (
    <TableRow>
      <TableCell className="font-medium">
        <span className="flex items-center gap-2">
          {person.name}
          {person.deactivated && <StatusBadge>{t('registry.people.deactivated')}</StatusBadge>}
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground">{person.email}</TableCell>
      <TableCell>{roleWord(ORGANIZATION_ROLE[person.role])}</TableCell>
      <RowActionsCell>
        <PersonMenu organizationId={organizationId} person={person} />
      </RowActionsCell>
    </TableRow>
  );
};
