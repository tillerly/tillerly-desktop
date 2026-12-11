import { ShieldQuestionIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@tillerly/ui/atoms/sidebar';
import { usePutAside } from '../put-aside';
import { usePendingPermissionRequests } from '../queries';
import { waitingOf } from '../requests';

// The sidebar's line under the Runner while requests wait (D154): their count, a button that
// opens the dialog again on all of them — those Later put aside included.
export const PermissionRequestsLine = () => {
  const { t } = useTranslation('permissionRequests');
  const pending = usePendingPermissionRequests();
  const { reopen } = usePutAside();
  const count = waitingOf(pending.data).length;
  if (count === 0) {
    return null;
  }
  const open = t('line.open', { count });
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton tooltip={open} aria-label={open} onClick={reopen}>
          <ShieldQuestionIcon />
          <span className="truncate">{t('line.label')}</span>
          <span className="ml-auto rounded-full bg-primary px-1.5 font-mono text-2xs text-primary-foreground tabular-nums">
            {count}
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
