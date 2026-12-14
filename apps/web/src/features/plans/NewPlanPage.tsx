import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Page } from '@tillerly/ui/templates/Page';
import { NewPlanForm } from './components/NewPlanForm';
import { isFirstPlan } from './plan-groups';
import { PLANS_PATH } from '@/lib/pages/paths/plans';
import { usePlans } from './queries';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// A new plan (/plans/new, D146), in the main pane: with no plan yet it is the only way on, and has
// no Cancel.
export const NewPlanPage = () => {
  const { t } = useTranslation('plans');
  const navigate = useNavigate();
  const plans = usePlans();
  return (
    <Page title={t('newPlan.title')}>
      <div className="w-full max-w-reading">
        <NewPlanForm
          cancellable={!isFirstPlan(plans.data)}
          onCancel={() => void navigate(inShownTenant(PLANS_PATH))}
        />
      </div>
    </Page>
  );
};
