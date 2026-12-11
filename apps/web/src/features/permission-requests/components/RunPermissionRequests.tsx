import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { Async } from '@tillerly/ui/organisms/Async';
import { usePutAside } from '../put-aside';
import { useRunPermissionRequests } from '../queries';
import { ANSWERABLE, askedLineOf, KIND_LABEL, requestStateOf } from '../requests';
import type { PermissionRequestView } from '@tillerly/contracts/permission-requests/permission-requests.types';

// Answer, beside a request still waiting: the dialog opened again.
const AnswerButton = ({ request }: { request: PermissionRequestView }) => {
  const { t } = useTranslation('permissionRequests');
  const { reopen } = usePutAside();
  if (!ANSWERABLE[request.status]) {
    return null;
  }
  return (
    <Button variant="outline" size="sm" onClick={reopen}>
      {t('run.answer')}
    </Button>
  );
};

// Its kind and its state — Answer while it waits — on one line; what it asks, whole, and when, below:
// the detail pane is narrow.
const RequestRow = ({ request }: { request: PermissionRequestView }) => {
  const { t } = useTranslation('permissionRequests');
  return (
    <li className="flex flex-col gap-1 border-b py-2 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs text-text-3">{t(KIND_LABEL[request.kind])}</span>
        <div className="flex shrink-0 items-center gap-2">
          <LabelledBadge ns="permissionRequests" badge={requestStateOf(request)} />
          <AnswerButton request={request} />
        </div>
      </div>
      <code className="font-mono text-xs break-all">{request.target}</code>
      <span className="text-2xs text-text-3">{askedLineOf(request, Date.now())}</span>
    </li>
  );
};

const NoneAsked = () => {
  const { t } = useTranslation('permissionRequests');
  return <p className="text-sm text-text-3">{t('run.none')}</p>;
};

const NONE_ASKED = (requests: readonly PermissionRequestView[]) => requests.length === 0;

// A session's Permission requests on its page, answered or not (D154): the member's own — a
// teammate's session asked them nothing, and says so —. The heading always, so that a refusal to read
// them says what it is about.
export const RunPermissionRequests = ({ runId, live }: { runId: string; live: boolean }) => {
  const { t } = useTranslation('permissionRequests');
  const requests = useRunPermissionRequests(runId, live);
  return (
    <section aria-labelledby="run-permission-requests" className="flex flex-col gap-2">
      <h2 id="run-permission-requests" className="text-sm font-medium">
        {t('run.title')}
      </h2>
      <Async query={requests} isEmpty={NONE_ASKED} empty={<NoneAsked />}>
        {(asked) => (
          <ul aria-labelledby="run-permission-requests" className="flex flex-col">
            {asked.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        )}
      </Async>
    </section>
  );
};
