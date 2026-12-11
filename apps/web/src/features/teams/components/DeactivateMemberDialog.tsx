import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { Async } from '@tillerly/ui/organisms/Async';
import { deactivationStateOf, liveWorkGroupsOf, type DeactivationState } from '../deactivation';
import { useDeactivateMember, useMemberDeactivation } from '../queries';
import type { DeactivationView } from '@tillerly/contracts/deactivation/deactivation.types';
import type { MemberView } from '@tillerly/contracts/members/members.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface DeactivateMemberDialogProps {
  member: Pick<MemberView, 'id' | 'name'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where focus goes once it closes: the menu its item was in.
  onCloseAutoFocus: (event: Event) => void;
}

interface BodyProps {
  view: DeactivationView;
  deactivate: ReturnType<typeof useDeactivateMember>;
  onClose: () => void;
}

// While a deactivation is sent the dialog stays open: it is said in it whether it was refused.
const KEEP_OPEN = () => undefined;

// While the member's work is read: three lines, announced.
const WorkLoading = ({ name }: { name: string }) => {
  const { t } = useTranslation('teams');
  return (
    <div
      role="status"
      aria-label={t('deactivation.loading', { name })}
      className="flex flex-col gap-2"
    >
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-1/2" />
    </div>
  );
};

// What keeps the member (D74): each kind they have, with links where an admin can act on it.
const Blocked = ({ view, onClose }: BodyProps) => {
  const { t } = useTranslation('teams');
  return (
    <>
      <DialogDescription>{t('deactivation.blocked', { name: view.member.name })}</DialogDescription>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {liveWorkGroupsOf(view.liveWork).map((group) => (
          <li key={group.kind}>
            {t(group.label, { count: group.count })}
            <ul className="flex flex-wrap gap-x-3">
              {group.links.map((link) => (
                <li key={link.id}>
                  <Link to={inShownTenant(link.to)} className={linkClassName}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {t('deactivation.close')}
        </Button>
      </DialogFooter>
    </>
  );
};

// What happens, and how they come back (D74); Deactivate is sent once, and its refusal — work
// come since it opened — said here.
const Clear = ({ view, deactivate, onClose }: BodyProps) => {
  const { t } = useTranslation('teams');
  const { id, name } = view.member;
  return (
    <>
      <DialogDescription>{t('deactivation.effects', { name })}</DialogDescription>
      <ErrorNotice error={deactivate.error} />
      <DialogFooter>
        <Button variant="outline" disabled={deactivate.isPending} onClick={onClose}>
          {t('deactivation.keep')}
        </Button>
        <BusyButton
          variant="destructive"
          busy={deactivate.isPending}
          onClick={() =>
            deactivate.mutate(id, {
              onSuccess: () => {
                toast.success(t('deactivation.done', { name }));
                onClose();
              },
            })
          }
        >
          {t('deactivation.confirm', { name })}
        </BusyButton>
      </DialogFooter>
    </>
  );
};

const BODY: Record<DeactivationState, ComponentType<BodyProps>> = {
  blocked: Blocked,
  clear: Clear,
};

interface LiveWorkProps {
  member: Pick<MemberView, 'id' | 'name'>;
  deactivate: ReturnType<typeof useDeactivateMember>;
  onClose: () => void;
}

// What keeps the member, read while the dialog is open: it unmounts when it closes, and the answer
// goes with it (READ_ON_OPEN).
const LiveWork = ({ member, deactivate, onClose }: LiveWorkProps) => {
  const view = useMemberDeactivation(member.id);
  return (
    <Async query={view} loading={<WorkLoading name={member.name} />}>
      {(data) => {
        const Body = BODY[deactivationStateOf(data)];
        return <Body view={data} deactivate={deactivate} onClose={onClose} />;
      }}
    </Async>
  );
};

// Deactivate (D74): what keeps the member is read each time it opens, as the API's rule says
// it; with nothing, it asks.
export const DeactivateMemberDialog = ({
  member,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: DeactivateMemberDialogProps) => {
  const { t } = useTranslation('teams');
  const deactivate = useDeactivateMember();
  // What was refused before is not said again when it opens anew.
  const close = (next: boolean) => {
    deactivate.reset();
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={deactivate.isPending ? KEEP_OPEN : close}>
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={!deactivate.isPending}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{t('deactivation.title', { name: member.name })}</DialogTitle>
        </DialogHeader>
        <LiveWork member={member} deactivate={deactivate} onClose={() => close(false)} />
      </DialogContent>
    </Dialog>
  );
};
