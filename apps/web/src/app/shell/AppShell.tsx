import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useParams } from 'react-router';
import { useEffect, type ComponentType } from 'react';
import { TENANT_ROUTE_PARAM } from '@tillerly/contracts/tenants/tenants.constants';
import { BuilderSidebar } from '@/features/builder';
import { AgentList } from '@/features/delivery';
import {
  PermissionRequestDialog,
  PermissionRequestsLine,
  PermissionRequestsProvider,
} from '@/features/permission-requests';
import { PlanList } from '@/features/plans';
import { PromptsActorList } from '@/features/prompts';
import { RunList } from '@/features/runs';
import { TriageList } from '@/features/triage';
import { accessIn, tenantOf, useMe, type Access, type KnownAccess } from '@/features/members';
import { showTenant } from '@/lib/http/tenant';
import { inShownTenant, pagePathOf } from '@/lib/pages/tenant-paths';
import { NotFoundPage } from '../routes/NotFoundPage';
import { OUTSIDE_HOME } from '../routes/way-home';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from '@tillerly/ui/atoms/sidebar';
import { SettingsSectionList } from '../settings/SettingsSectionList';
import { UpdateBanner } from '@/features/desktop-update';
import { AlertBanner } from './AlertBanner';
import { CommandPalette } from './CommandPalette';
import { isActive, NAV_OF } from './nav';
import { NavBadgeCount } from './NavBadgeCount';
import { OrganizationMenu } from './OrganizationMenu';
import { ReachableOutlet } from './ReachableOutlet';
import { ToControlPanel } from './ToControlPanel';
import { RunnerStatusLine } from './RunnerStatusLine';
import { WhoIsAsking } from './WhoIsAsking';

const NOTHING: ComponentType = () => null;

// The alerts that block the agents: a member of no team runs none (D51).
const BANNER_OF: Record<Access, ComponentType> = {
  team: AlertBanner,
  organization: NOTHING,
  none: NOTHING,
  personal: AlertBanner,
};

// The Builder's tickets, or Start Workflow's filters, under the navigation while the Builder is open:
// a member of no team has no Builder (D51).
const BUILDER_LIST_OF: Record<Access, ComponentType> = {
  team: BuilderSidebar,
  organization: NOTHING,
  none: NOTHING,
  personal: BuilderSidebar,
};

// The Agents of the member's Runner, under the navigation while Work is open (D70): a member of no
// team runs none (D51).
const WORK_LIST_OF: Record<Access, ComponentType> = {
  team: AgentList,
  organization: NOTHING,
  none: NOTHING,
  personal: AgentList,
};

// The sessions beside the one shown, under the navigation while a session's page is open: a
// member of no team runs none (D51).
const RUNS_LIST_OF: Record<Access, ComponentType> = {
  team: RunList,
  organization: NOTHING,
  none: NOTHING,
  personal: RunList,
};

// The plans, under the navigation while Plans is open: a member of no team has no Plans (D51).
const PLANS_LIST_OF: Record<Access, ComponentType> = {
  team: PlanList,
  organization: NOTHING,
  none: NOTHING,
  personal: PlanList,
};

// The triages run, under the navigation while Triage is open: a member of no team runs none
// (D51).
const TRIAGE_LIST_OF: Record<Access, ComponentType> = {
  team: TriageList,
  organization: NOTHING,
  none: NOTHING,
  personal: TriageList,
};

// The four actors and what each runs, under the navigation while Prompts is open (07-PROMPTS.md): a
// member of no team reaches no Prompts (D51).
const PROMPTS_LIST_OF: Record<Access, ComponentType> = {
  team: PromptsActorList,
  organization: NOTHING,
  none: NOTHING,
  personal: PromptsActorList,
};

// The member's Permission requests (D154, PO-b2): the dialog on every page and the line under the
// Runner. A member of no team runs no session to ask (D51).
const PERMISSION_DIALOG_OF: Record<Access, ComponentType> = {
  team: PermissionRequestDialog,
  organization: NOTHING,
  none: NOTHING,
  personal: PermissionRequestDialog,
};

const PERMISSION_LINE_OF: Record<Access, ComponentType> = {
  team: PermissionRequestsLine,
  organization: NOTHING,
  none: NOTHING,
  personal: PermissionRequestsLine,
};

// The frame of a tenant's pages (D174), by who is asking: a super admin is never a member and is
// sent to the control panel, under /admin (D116, D178); a tenant the URL names that is not the
// person's is not found; else the tenant is shown to every request and every key before its
// pages render, and the frame offers what the person reaches there (D51). Leaving
// the frame shows no tenant.
const TenantFrame = ({ known }: { known: KnownAccess }) => {
  const me = useMe().data;
  const tenantId = useParams()[TENANT_ROUTE_PARAM];
  useEffect(() => () => showTenant(null), []);
  if (known === 'superAdmin') {
    return <ToControlPanel />;
  }
  const tenant = me === undefined || tenantId === undefined ? null : tenantOf(me, tenantId);
  if (me === undefined || tenant === null) {
    return <NotFoundPage home={OUTSIDE_HOME} />;
  }
  showTenant(tenant.id);
  return <Frame access={accessIn(me, tenant)} />;
};

// The frame every page of the members renders in (D138): the sidebar — the tenant and the person's
// menu, Search or jump, the navigation, the Runner, the list of the section —, the alerts that block
// the agents above the page. What it offers follows who is asking (D51) in the tenant the URL names
// (D174), and nothing is shown, read or redirected before it is known (WhoIsAsking).
export const AppShell = () => <WhoIsAsking>{(known) => <TenantFrame known={known} />}</WhoIsAsking>;

const Frame = ({ access }: { access: Access }) => {
  const pathname = pagePathOf(useLocation().pathname);
  const { t } = useTranslation('shell');
  const Banner = BANNER_OF[access];
  const BuilderList = BUILDER_LIST_OF[access];
  const WorkList = WORK_LIST_OF[access];
  const PlansList = PLANS_LIST_OF[access];
  const RunsList = RUNS_LIST_OF[access];
  const TriagesList = TRIAGE_LIST_OF[access];
  const PromptsList = PROMPTS_LIST_OF[access];
  const PermissionDialog = PERMISSION_DIALOG_OF[access];
  const PermissionLine = PERMISSION_LINE_OF[access];
  return (
    <PermissionRequestsProvider>
      <SidebarProvider>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <OrganizationMenu />
            <CommandPalette access={access} />
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV_OF[access].map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive(pathname, item.to)}
                        className={SELECTED_ENTRY}
                        tooltip={t(item.label)}
                      >
                        <NavLink to={inShownTenant(item.to)}>
                          <item.icon />
                          <span>{t(item.label)}</span>
                        </NavLink>
                      </SidebarMenuButton>
                      {item.badge && <NavBadgeCount badge={item.badge} />}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupContent>
                <RunnerStatusLine access={access} />
                <PermissionLine />
              </SidebarGroupContent>
            </SidebarGroup>
            <SettingsSectionList access={access} />
            <WorkList />
            <BuilderList />
            <PlansList />
            <RunsList />
            <TriagesList />
            <PromptsList />
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        {/* min-w-0: a wide table scrolls inside its own container instead of widening the page. The
          height of the window: each pane scrolls on its own, the sidebar and the page's (D138). */}
        <SidebarInset className="h-svh min-w-0">
          {/* Under 768 px the sidebar is a sheet, opened from here; wider, by its rail or ⌘B. The
            page's own header (Page) says where the member is. */}
          <header className="flex h-13 shrink-0 items-center border-b px-4 md:hidden">
            <SidebarTrigger className="-ml-1" />
          </header>
          {/* A div: SidebarInset is the page's one <main> landmark. */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
            <UpdateBanner />
            <Banner />
            <ReachableOutlet access={access} pathname={pathname} />
          </div>
          <PermissionDialog />
        </SidebarInset>
      </SidebarProvider>
    </PermissionRequestsProvider>
  );
};
