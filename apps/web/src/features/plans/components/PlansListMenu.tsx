import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { DropdownMenuItem, DropdownMenuSeparator } from '@tillerly/ui/atoms/dropdown-menu';
import { Async } from '@tillerly/ui/organisms/Async';
import {
  ListMenuContent,
  ListMenuGroup,
  ListMenuMore,
  ListMenuNote,
  ListMenuRow,
  ListMenuSkeleton,
} from '@tillerly/ui/organisms/ListMenu';
import { NEW_PLAN_PATH, planPath } from '@/lib/pages/paths/plans';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { GROUP_HEADING, planGroupsOf } from '../plan-groups';
import { usePlans } from '../queries';
import { PlanLines } from './PlanList';

// Plans' list in a menu, the sidebar collapsed to its icons (D218): the plans in the list's groups —
// Needs you, Planning, Implementing, Done —, each a link to its plan's page; Load more; New plan. The
// list's own query: the same reads, at the same pace.
export const PlansListMenu = () => {
  const { t } = useTranslation('plans');
  const plans = usePlans();
  return (
    <ListMenuContent title={t('list.title')}>
      <Async
        query={plans}
        loading={<ListMenuSkeleton />}
        isEmpty={(list) => list.length === 0}
        empty={<ListMenuNote>{t('list.empty')}</ListMenuNote>}
      >
        {(list) =>
          planGroupsOf(list).map((view) => (
            <ListMenuGroup
              key={view.group}
              title={t(GROUP_HEADING[view.group])}
              size={view.plans.length}
            >
              {view.plans.map((plan) => (
                <ListMenuRow key={plan.id}>
                  <NavLink to={inShownTenant(planPath(plan.id))}>
                    <PlanLines plan={plan} />
                  </NavLink>
                </ListMenuRow>
              ))}
            </ListMenuGroup>
          ))
        }
      </Async>
      <ListMenuMore list={plans} />
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link to={inShownTenant(NEW_PLAN_PATH)}>{t('list.newPlan')}</Link>
      </DropdownMenuItem>
    </ListMenuContent>
  );
};
