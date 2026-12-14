import type { BuilderStep, BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { useResumeTicket } from '@/features/tickets';
import { WORK_PATH } from '@/lib/pages/paths/delivery';
import { useIsMine } from '@/features/members';
import { planPath } from '@/lib/pages/paths/plans';
import { Button } from '@tillerly/ui/atoms/button';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useQaDone } from '../queries';
import {
  pullRequestActionOf,
  stepActionOf,
  waitingActionOf,
  type StepAction,
} from '../step-actions';
import type { BuilderKey } from '../labels';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// A refusal is the mutation's error, said under its button by ErrorNotice.
const SAID_UNDER_THE_BUTTON = () => undefined;

// The look of an action: the one the ask card offers first, or one offered beside it.
type ActionVariant = 'default' | 'outline';

interface ActionProps {
  ticket: BuilderTicketView;
  variant: ActionVariant;
}

const OpenPlan = ({ ticket, variant }: ActionProps) => {
  const { t } = useTranslation('builder');
  return (
    <Button asChild size="sm" variant={variant}>
      <Link to={inShownTenant(planPath(ticket.planId ?? ''))}>{t('actions.openPlan')}</Link>
    </Button>
  );
};

const OpenWork = ({ variant }: ActionProps) => {
  const { t } = useTranslation('builder');
  return (
    <Button asChild size="sm" variant={variant}>
      <Link to={inShownTenant(WORK_PATH)}>{t('actions.openWork')}</Link>
    </Button>
  );
};

// Resume on the ticket a resolver holds: after a stop, on a red build (Fix the build), or to read
// the comments of its open pull request (Read the comments).
const ResumeAction = ({ ticket, label, variant }: ActionProps & { label: BuilderKey }) => {
  const { t } = useTranslation('builder');
  const resume = useResumeTicket();
  return (
    <div className="flex flex-col items-start gap-1">
      <BusyButton
        size="sm"
        variant={variant}
        busy={resume.isPending}
        // The toast follows the promise, not the button: the ticket read again unmounts the action
        // once its session is queued, and TanStack Query drops the callbacks of an unmounted caller.
        onClick={() =>
          void resume
            .mutateAsync(ticket.deliveryTicket?.id ?? '')
            .then(
              () => toast.success(t('actions.resumed', { key: ticket.key })),
              SAID_UNDER_THE_BUTTON,
            )
        }
      >
        {t(label)}
      </BusyButton>
      <ErrorNotice error={resume.error} />
    </div>
  );
};

const QaDone = ({ ticket, variant }: ActionProps) => {
  const { t } = useTranslation('builder');
  const qa = useQaDone();
  return (
    <div className="flex flex-col items-start gap-1">
      <BusyButton
        size="sm"
        variant={variant}
        busy={qa.isPending}
        // The toast follows the promise: QA done ends the ask, and its card with this button.
        onClick={() =>
          void qa
            .mutateAsync(ticket.id)
            .then(
              () => toast.success(t('actions.qaDoneToast', { key: ticket.key })),
              SAID_UNDER_THE_BUTTON,
            )
        }
      >
        {t('actions.qaDone')}
      </BusyButton>
      <ErrorNotice error={qa.error} />
    </div>
  );
};

const NoAction = () => null;

const ACTION_VIEW: Record<StepAction, ComponentType<ActionProps>> = {
  openPlan: OpenPlan,
  openWork: OpenWork,
  resume: ({ ticket, variant }) => (
    <ResumeAction ticket={ticket} variant={variant} label="actions.resume" />
  ),
  fixBuild: ({ ticket, variant }) => (
    <ResumeAction ticket={ticket} variant={variant} label="actions.fixBuild" />
  ),
  readComments: ({ ticket, variant }) => (
    <ResumeAction ticket={ticket} variant={variant} label="actions.readComments" />
  ),
  qaDone: QaDone,
  none: NoAction,
};

// The one action a Step offers now, which already exists for its case: first in the ask card of the
// ticket's page, beside its check on the Checks tab. On a colleague's ticket, only its plan's page.
export const StepActionButton = ({
  ticket,
  step,
  variant,
}: ActionProps & { step: BuilderStep | null }) => {
  const mine = useIsMine()(ticket.owner);
  const View = ACTION_VIEW[stepActionOf(ticket, step, mine)];
  return <View ticket={ticket} variant={variant} />;
};

// The Pull request Step's action beside the one the ask card offers first, when they differ: Read
// the comments, or Fix the build, while QA waits for the member.
export const PullRequestActionButton = ({ ticket }: Pick<ActionProps, 'ticket'>) => {
  const mine = useIsMine()(ticket.owner);
  const View = ACTION_VIEW[pullRequestActionOf(ticket, mine)];
  return <View ticket={ticket} variant="outline" />;
};

// The Pull request Step's action at the foot of the page while no ask card is shown: Read the
// comments, or Fix the build, on a pull request that waits on the reviewers.
export const WaitingActionButton = ({ ticket }: Pick<ActionProps, 'ticket'>) => {
  const mine = useIsMine()(ticket.owner);
  const View = ACTION_VIEW[waitingActionOf(ticket, mine)];
  return <View ticket={ticket} variant="outline" />;
};
