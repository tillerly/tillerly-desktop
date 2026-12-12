import type {
  CreateConnectorBody,
  UpdateConnectorBody,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import type {
  CredentialInputBody,
  CredentialUpdateBody,
} from '@tillerly/contracts/credentials/credentials.types';
import { http } from '@/lib/http/client';

// The Connectors page's calls of the API, one function per endpoint, typed by the contract: the
// connectors listed, added, changed, deleted and tested, and a connector's credential stored, its
// expiry changed and removed.
export const listConnectors = () => http.get<ConnectorView[]>('/connectors');

export const createConnector = (body: CreateConnectorBody) =>
  http.post<ConnectorView>('/connectors', body);

export const updateConnector = ({ id, body }: { id: string; body: UpdateConnectorBody }) =>
  http.patch<ConnectorView>(`/connectors/${id}`, body);

export const deleteConnector = (id: string) => http.delete<void>(`/connectors/${id}`);

export const checkConnector = (id: string) => http.post<ConnectorView>(`/connectors/${id}/check`);

export const saveCredential = ({ id, body }: { id: string; body: CredentialInputBody }) =>
  http.put<ConnectorView>(`/connectors/${id}/credential`, body);

export const updateCredential = ({ id, body }: { id: string; body: CredentialUpdateBody }) =>
  http.patch<ConnectorView>(`/connectors/${id}/credential`, body);

export const deleteCredential = (id: string) =>
  http.delete<ConnectorView>(`/connectors/${id}/credential`);
