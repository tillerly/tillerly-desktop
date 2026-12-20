import { TriangleAlertIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ConfirmationAsked } from '@tillerly/runner/protocol/control/control.types';
import { CONFIRMATION_INTRO } from '@desktop/app/i18n/i18n.constants';
import type { ConfirmationView } from '@desktop/app/runner-app.interface';
import { Alert, AlertDescription } from '@tillerly/ui/atoms/alert';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Button } from '@tillerly/ui/atoms/button';
import { LINE_KIND_LABEL, lineKindOf, ticketsOf } from './lines';
import { LineText } from './LineText';
import { useArmed } from './use-armed';

// Confirm on this machine (D160): the first job waiting for its machine's answer, why it is asked — its
// Policy, or a Permission request allowed —, every line it runs outside the sandbox whole, with the warning of a command run outside the sandbox (D153); Confirm
// lets them all out, Refuse keeps them in for this job.
export const ConfirmScreen = ({ view }: { view: ConfirmationView }) => {
  if (view.asking === null) {
    return null;
  }
  return <AskedJob key={view.asking.id} asked={view.asking} asksAgain={view.asksAgain} />;
};

interface AskedJobProps {
  asked: ConfirmationAsked;
  // Paired again since it confirmed anything (D205): what it asks may have been confirmed before.
  asksAgain: boolean;
}

// The job asked, its answers off a moment once shown and once clicked (useArmed).
const AskedJob = ({ asked, asksAgain }: AskedJobProps) => {
  const { t } = useTranslation();
  const { armed, notTaken, disarm, answered } = useArmed(asked.id);
  const answer = (confirmed: boolean) => {
    disarm();
    void window.runnerApp.answerConfirmation({ id: asked.id, confirmed }).then(answered);
  };
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{t('window.confirm.title')}</h1>
        <SessionLine tickets={asked.tickets} />
      </div>
      <p className="text-text-2">{t(CONFIRMATION_INTRO[asked.reason])}</p>
      {asksAgain && <p className="text-text-2">{t('window.confirm.again')}</p>}
      <ul className="flex flex-col rounded-xl border bg-card px-5">
        {asked.lines.map((line) => (
          <li
            key={`${line.variable ?? ''} ${line.command}`}
            className="flex items-baseline gap-3 border-b border-row-border py-3 last:border-b-0"
          >
            <Badge variant="secondary">{t(LINE_KIND_LABEL[lineKindOf(line)])}</Badge>
            <LineText line={line} />
          </li>
        ))}
      </ul>
      <Alert>
        <TriangleAlertIcon />
        <AlertDescription>{t('window.confirm.warning')}</AlertDescription>
      </Alert>
      <div className="flex items-center justify-end gap-2">
        {notTaken && (
          <p role="alert" className="mr-auto text-destructive">
            {t('window.confirm.notTaken')}
          </p>
        )}
        <Button variant="outline" disabled={!armed} onClick={() => answer(false)}>
          {t('window.confirm.refuse')}
        </Button>
        <Button disabled={!armed} onClick={() => answer(true)}>
          {t('window.confirm.confirm')}
        </Button>
      </div>
    </>
  );
};

// The job's tickets, waiting to start; none for a triage or a plan.
const SessionLine = ({ tickets }: { tickets: readonly string[] }) => {
  const { t } = useTranslation();
  if (tickets.length === 0) {
    return <p className="text-text-3">{t('window.confirm.session')}</p>;
  }
  return (
    <p className="text-text-3">{t('window.confirm.sessionOf', { keys: ticketsOf(tickets) })}</p>
  );
};
