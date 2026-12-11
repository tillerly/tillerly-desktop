import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { ASKS } from '../requests';
import type { PermissionRequestView } from '@tillerly/contracts/permission-requests/permission-requests.types';

// A tool's arguments, as the harness gave them: none for a command or a destination.
const Arguments = ({ detail }: { detail: string | null }) => {
  const { t } = useTranslation('permissionRequests');
  if (detail === null) {
    return null;
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-text-3">{t('asks.arguments')}</p>
      <pre className="max-h-40 overflow-y-auto rounded-md bg-muted px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap">
        {detail}
      </pre>
    </div>
  );
};

// A line said of what is asked — the warning outside the sandbox, the machine's confirmation —, when
// its kind has one.
const Warning = ({ text }: { text: ParseKeys<'permissionRequests'> | null }) => {
  const { t } = useTranslation('permissionRequests');
  if (text === null) {
    return null;
  }
  return <Notice level="warning" title={t(text)} />;
};

const MachineLine = ({ text }: { text: ParseKeys<'permissionRequests'> | null }) => {
  const { t } = useTranslation('permissionRequests');
  if (text === null) {
    return null;
  }
  return <p className="text-xs text-text-3">{t(text)}</p>;
};

// What a session asks, whole (D153, D154): a command, a tool and its arguments, a destination.
export const RequestAsked = ({ request }: { request: PermissionRequestView }) => {
  const { t } = useTranslation('permissionRequests');
  const asks = ASKS[request.kind];
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-sm">{t(asks.lead)}</p>
        <pre className="rounded-md bg-muted px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap text-foreground">
          {request.target}
        </pre>
      </div>
      <Arguments detail={request.detail} />
      <Warning text={asks.warning} />
      <MachineLine text={asks.machine} />
    </div>
  );
};
