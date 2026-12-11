import { connectorAuthModeSchema } from '@tillerly/contracts/connectors/connectors.validators';
import { useTranslation } from 'react-i18next';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { AUTH_MODE_SWITCHABLE } from '../connector-card';
import { authModeChange } from '../form';
import { useHarnessAccount } from '../harness-account';
import { AUTH_MODE } from '../labels';
import { useUpdateConnector } from '../queries';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// How an MCP server authenticates, at the head of its detail: inside the account of the
// member's harness, or with a credential stored here. Saved as it is chosen.
export const AuthModeToggle = ({ connector }: { connector: ConnectorView }) => {
  const { t } = useTranslation('connectors');
  const update = useUpdateConnector();
  const account = useHarnessAccount();
  if (!AUTH_MODE_SWITCHABLE[connector.kind]) {
    return null;
  }
  const change = (value: string) => {
    const body = authModeChange(value);
    if (body) {
      update.mutate({ id: connector.id, body });
    }
  };
  return (
    <>
      <Segmented
        size="sm"
        className="justify-self-start"
        options={connectorAuthModeSchema.options.map((mode) => ({
          value: mode,
          label: t(AUTH_MODE[mode], { account }),
        }))}
        value={connector.authMode}
        onChange={change}
        disabled={update.isPending}
      />
      <ErrorNotice error={update.error} />
    </>
  );
};
