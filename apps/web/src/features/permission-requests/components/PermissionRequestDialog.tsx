import type { PermissionAnswer } from '@tillerly/runner/protocol/policies/policies.types';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@tillerly/ui/atoms/alert-dialog';
import { Button } from '@tillerly/ui/atoms/button';
import { errorSentence } from '@/lib/http/error-sentence';
import { usePutAside } from '../put-aside';
import { useAnswerPermissionRequest, usePendingPermissionRequests } from '../queries';
import {
  AGENT,
  ANSWER_LABEL,
  ASKS,
  allowingOf,
  answeredToastOf,
  sessionLineOf,
  shownOf,
  waitingOf,
} from '../requests';
import { useArmed } from '../use-armed';
import { RequestAsked } from './RequestAsked';
import type { PermissionRequestView } from '@tillerly/contracts/permission-requests/permission-requests.types';

// "1 of 2", when more than one waits.
const Position = ({ count }: { count: number }) => {
  const { t } = useTranslation('permissionRequests');
  if (count < 2) {
    return null;
  }
  return (
    <span className="shrink-0 font-mono text-2xs text-text-3 tabular-nums">
      {t('dialog.position', { index: 1, count })}
    </span>
  );
};

// What Always writes, or why it is not offered.
const AlwaysLine = ({ request }: { request: PermissionRequestView }) => {
  const { t } = useTranslation('permissionRequests');
  if (!request.alwaysOffered) {
    return <p className="text-xs text-text-3">{t('always.notOffered')}</p>;
  }
  return (
    <p className="text-xs text-text-3">
      {t(ASKS[request.kind].always, { agent: t(AGENT[request.actorType]) })}
    </p>
  );
};

interface RequestDialogProps {
  shown: readonly PermissionRequestView[];
  onLater: () => void;
}

// The oldest request shown, its four answers and Later (D154). Its answers stay off a moment once
// it is shown (useArmed), and while one is on its way.
const RequestDialog = ({ shown, onLater }: RequestDialogProps) => {
  const { t } = useTranslation('permissionRequests');
  const request = shown[0];
  const answer = useAnswerPermissionRequest();
  const armed = useArmed(request.id);
  const off = !armed.armed || answer.isPending;
  const respond = (given: PermissionAnswer) => {
    armed.disarm();
    // What follows hangs on the promise, not on the mutation's callbacks: the last request answered takes
    // the dialog away as the queries are read again, and an unmounted component's callbacks never run.
    void answer.mutateAsync({ id: request.id, answer: given }).then(
      () => {
        const said = answeredToastOf(request.kind, given);
        toast.success(said.title, { description: said.description });
      },
      (error: unknown) => {
        toast.error(errorSentence(error));
        armed.rearm();
      },
    );
  };
  return (
    // Escape, the one way Radix closes it, is Later.
    <AlertDialog open onOpenChange={onLater}>
      {/* Wide enough for a command on one line: the atom's own width, replaced by its variant. */}
      <AlertDialogContent className="data-[size=default]:sm:max-w-xl">
        <AlertDialogHeader>
          <div className="flex items-baseline justify-between gap-4">
            <AlertDialogTitle>{t('dialog.title')}</AlertDialogTitle>
            <Position count={shown.length} />
          </div>
          <AlertDialogDescription>{sessionLineOf(request, Date.now())}</AlertDialogDescription>
        </AlertDialogHeader>
        <RequestAsked request={request} />
        <AlwaysLine request={request} />
        <AlertDialogFooter className="sm:justify-between">
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" disabled={off} onClick={() => respond('deny')}>
              {t('answers.deny')}
            </Button>
            <Button variant="ghost" onClick={onLater}>
              {t('answers.later')}
            </Button>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {allowingOf(request).map((given) => (
              <Button key={given} disabled={off} onClick={() => respond(given)}>
                {t(ANSWER_LABEL[given])}
              </Button>
            ))}
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

// The dialog on every page of the frame (D154): the member's requests waiting, one at a time, the
// oldest first; nothing while none is shown.
export const PermissionRequestDialog = () => {
  const pending = usePendingPermissionRequests();
  const { putAside, later } = usePutAside();
  const shown = shownOf(waitingOf(pending.data), putAside);
  if (shown.length === 0) {
    return null;
  }
  return <RequestDialog shown={shown} onLater={() => later(shown.map((request) => request.id))} />;
};
