import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { StartWorkflow, useBuilderTickets } from '@/features/builder';
import { runPath } from '@/lib/pages/paths/runs';
import { useTicketUrlOf } from '@/features/workspace';
import { useCopyText } from '@/lib/clipboard/use-copy-text';
import { Button } from '@tillerly/ui/atoms/button';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Label } from '@tillerly/ui/atoms/label';
import { AskCard } from '@tillerly/ui/molecules/AskCard';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { askerOf, bodyOf, primaryActionOf, titleOf, type PrimaryAction } from '../human-action-ask';
import { humanActionFactsOf } from '../human-action-facts';
import { startOf } from '../human-action-start';
import { useSetHumanActionDone } from '../queries';
import { ticketSummaryOf } from '../work-selection';
import { LinkedMessage } from './LinkedMessage';
import { AnsweredQuestions } from './AnsweredQuestions';
import { StopFailure } from './StopFailure';
import { StopQuestions } from './StopQuestions';
import { MARKS_DONE, questionsOf, STOP_HEADING, stopKindOf, type StopKind } from '../session-stop';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const OpenPullRequest = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  return (
    <Button asChild size="sm">
      <a href={action.pullRequestUrl ?? undefined} target="_blank" rel="noreferrer">
        {t('detail.openPullRequest')}
      </a>
    </Button>
  );
};

// A bug the triage filed, started from the item that asks to groom it.
const StartTicket = ({ action }: { action: HumanActionView }) => {
  const start = startOf(action);
  if (start === null) {
    return null;
  }
  return (
    <StartWorkflow
      ticketKey={start.ticketKey}
      repositories={start.repositories}
      newBranch={start.newBranch}
    />
  );
};

// The message, for wherever it is to be pasted: a reply to a reviewer, a link to remove.
const CopyMessage = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const copy = useCopyText();
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        size="sm"
        onClick={() =>
          copy.mutate(action.message, { onSuccess: () => toast.success(t('detail.copied')) })
        }
      >
        {t('detail.copyMessage')}
      </Button>
      <ErrorNotice error={copy.error} />
    </div>
  );
};

const PRIMARY: Record<PrimaryAction, ComponentType<{ action: HumanActionView }>> = {
  openPullRequest: OpenPullRequest,
  startWorkflow: StartTicket,
  copyMessage: CopyMessage,
};

// The session that asked, beside the action.
const OpenSession = ({ runId }: { runId: string | null }) => {
  const { t } = useTranslation('delivery');
  if (runId === null) {
    return null;
  }
  return (
    <Button asChild size="sm" variant="outline">
      <Link to={inShownTenant(runPath(runId))}>{t('detail.openSession')}</Link>
    </Button>
  );
};

// A refusal is the mutation's error, said under the checkbox by ErrorNotice.
const SAID_UNDER_IT = () => undefined;

// Ticked, the item is done and leaves the list; the toast opens it again. Neither asks first.
const MarkAsDone = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const setDone = useSetHumanActionDone();
  const id = `done-${action.id}`;
  const reopen = () => setDone.mutate({ id: action.id, done: false });
  // The toast follows the promise: the item done leaves the list, and the last one the detail with
  // this checkbox, whose callbacks TanStack Query would drop.
  const markDone = () =>
    void setDone.mutateAsync({ id: action.id, done: true }).then(
      () =>
        toast.success(t('detail.markedDone', { title: titleOf(action) }), {
          action: { label: t('detail.undo'), onClick: reopen },
        }),
      SAID_UNDER_IT,
    );
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2 rounded-md border px-3 py-2">
        <Checkbox
          id={id}
          checked={action.done}
          onCheckedChange={(checked) => (checked === true ? markDone() : reopen())}
        />
        <Label htmlFor={id} className="font-normal">
          {t('detail.markAsDone')}
        </Label>
      </div>
      <ErrorNotice error={setDone.error} />
    </div>
  );
};

// What the item is about: its ticket and the ticket's summary when the Builder holds it, else its
// project.
const TicketLine = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const tickets = useBuilderTickets('active');
  const summary = ticketSummaryOf(action, tickets.data);
  return (
    <p className="truncate text-xs text-text-3">
      <span className="font-mono">{action.ticketKey ?? action.projectName}</span>
      {summary && t('separator')}
      {summary}
    </p>
  );
};

// What an agent asks, as before D159: the card of who asks with its one primary action.
const AskBody = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const asker = askerOf(action);
  const Primary = PRIMARY[primaryActionOf(action)];
  return (
    <AskCard
      title={t('detail.asks', { who: t(asker.label, { slot: asker.slot }) })}
      actions={
        <>
          <Primary action={action} />
          <OpenSession runId={action.runId} />
        </>
      }
    >
      <LinkedMessage message={bodyOf(action)} />
    </AskCard>
  );
};

// A session that stopped (D159): its questions, answered or to answer, or its failure — and the
// session itself.
const stopBodyOf =
  (Body: ComponentType<{ action: HumanActionView }>) =>
  ({ action }: { action: HumanActionView }) => (
    <div className="flex flex-col gap-4">
      <Body action={action} />
      <div>
        <OpenSession runId={action.runId} />
      </div>
    </div>
  );

const BODIES: Record<StopKind, ComponentType<{ action: HumanActionView }>> = {
  none: AskBody,
  asked: stopBodyOf(StopQuestions),
  answered: stopBodyOf(AnsweredQuestions),
  failed: stopBodyOf(StopFailure),
};

// Its heading: the first line of its message, or, for a session that stopped, who stopped and why.
const Heading = ({ action, kind }: { action: HumanActionView; kind: StopKind }) => {
  const { t } = useTranslation('delivery');
  const asker = askerOf(action);
  const title =
    kind === 'none'
      ? titleOf(action)
      : t(STOP_HEADING[kind], {
          who: t(asker.label, { slot: asker.slot }),
          count: questionsOf(action.stop).length,
        });
  return <h2 className="text-lg font-semibold tracking-tight break-words">{title}</h2>;
};

// Mark as done, where its kind offers it.
const DoneCheck = ({ action, kind }: { action: HumanActionView; kind: StopKind }) => {
  if (!MARKS_DONE[kind]) {
    return null;
  }
  return <MarkAsDone action={action} />;
};

// The human action chosen on Work: what it is about, its title, what it asks — the card
// of who asks with its one primary action, or a stopped session's questions or failure (D159) —,
// its facts, and Mark as done.
export const HumanActionDetail = ({ action }: { action: HumanActionView }) => {
  const { t } = useTranslation('delivery');
  const ticketUrlOf = useTicketUrlOf();
  const kind = stopKindOf(action);
  const Body = BODIES[kind];
  const facts = humanActionFactsOf(
    action,
    ticketUrlOf({ projectId: action.projectId, key: action.ticketKey }),
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <TicketLine action={action} />
        <Heading action={action} kind={kind} />
      </div>
      <Body action={action} />
      <FactRows
        facts={facts.map((fact) => ({
          label: t(fact.label),
          value: <ExternalLink href={fact.href}>{fact.value}</ExternalLink>,
          mono: fact.mono,
        }))}
      />
      <DoneCheck action={action} kind={kind} />
    </div>
  );
};
