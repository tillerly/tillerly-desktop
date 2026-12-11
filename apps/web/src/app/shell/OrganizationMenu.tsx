import { useTheme } from 'next-themes';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router';
import { TENANT_ROUTE_PARAM } from '@tillerly/contracts/tenants/tenants.constants';
import { opensEntry, tenantOf, useMe } from '@/features/members';
import { PersonMenu } from '@/features/sign-in';
import { pagePathOf } from '@/lib/pages/tenant-paths';
import { initials } from '@tillerly/ui/lib/format/format';
import { Avatar, AvatarFallback } from '@tillerly/ui/atoms/avatar';
import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '@tillerly/ui/atoms/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@tillerly/ui/atoms/sidebar';
import { Async } from '@tillerly/ui/organisms/Async';
import { HelmMark } from '@tillerly/ui/molecules/HelmMark';
import { THEMES } from './themes';
import { tenantNameOf, workInPathOf } from './work-in';
import type { MeView } from '@tillerly/contracts/members/members.types';

// The theme, among the person's choices (D138): light, dark, or the system's.
const ThemeChoice = () => {
  const { t } = useTranslation('shell');
  const { theme, setTheme } = useTheme();
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{t('theme.label')}</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
        {THEMES.map((choice) => (
          <DropdownMenuRadioItem key={choice.value} value={choice.value}>
            {t(choice.label)}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  );
};

// Work in: every tenant of the person, by its name, the one worked in checked; choosing another
// opens the same page there when its kind has it, else its home — the phase 2's, with `online` (D185):
// on this machine the person has one tenant. Then who they are.
const WorkIn = ({ me, shown }: { me: MeView; shown: string }) => (
  <>
    <Tenants me={me} shown={shown} />
    <DropdownMenuLabel className="flex flex-col font-normal">
      <span className="truncate text-foreground">{me.user.name}</span>
      <span className="truncate text-muted-foreground">{me.user.email}</span>
    </DropdownMenuLabel>
  </>
);

const Tenants = ({ me, shown }: { me: MeView; shown: string }) => {
  const { t } = useTranslation('shell');
  const navigate = useNavigate();
  const page = pagePathOf(useLocation().pathname);
  if (!opensEntry(me.entitlements, 'workIn')) {
    return null;
  }
  return (
    <>
      <DropdownMenuLabel>{t('workIn.label')}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={shown}
        onValueChange={(tenantId) => void navigate(workInPathOf(me, tenantId, page))}
      >
        {me.tenants.map((tenant) => (
          <DropdownMenuRadioItem key={tenant.id} value={tenant.id}>
            {tenantNameOf(tenant, t('workIn.personal'))}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
    </>
  );
};

// The head's button: the tenant worked in, by its name, and the person's avatar.
const TenantButton = ({ me, shown }: { me: MeView; shown: string }) => {
  const { t } = useTranslation('shell');
  const tenant = tenantOf(me, shown);
  return (
    <SidebarMenuItem>
      <PersonMenu
        head={<WorkIn me={me} shown={shown} />}
        offers={{
          changePassword: opensEntry(me.entitlements, 'changePassword'),
          signOut: opensEntry(me.entitlements, 'signOut'),
        }}
        trigger={
          <SidebarMenuButton size="lg" aria-label={t('account.open', { name: me.user.name })}>
            <HelmMark />
            <span className="truncate font-semibold">
              {tenant === null ? '' : tenantNameOf(tenant, t('workIn.personal'))}
            </span>
            <Avatar size="sm" className="ml-auto">
              <AvatarFallback className="bg-primary text-2xs font-medium text-primary-foreground">
                {initials(me.user.name)}
              </AvatarFallback>
            </Avatar>
          </SidebarMenuButton>
        }
      >
        <ThemeChoice />
      </PersonMenu>
    </SidebarMenuItem>
  );
};

// The head of the sidebar (D138): the logo, the tenant worked in and the person's avatar, opening the
// person's menu — Work in and who they are, Change password, the theme, Sign out.
export const OrganizationMenu = () => {
  const me = useMe();
  const shown = useParams()[TENANT_ROUTE_PARAM] ?? '';
  return (
    <SidebarMenu>
      <Async query={me}>{(viewer) => <TenantButton me={viewer} shown={shown} />}</Async>
    </SidebarMenu>
  );
};
