import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  PolicyRuleView,
  CommandSecretView,
  ConnectorToolsView,
  PolicyRefusalsView,
  PolicyView,
} from '@tillerly/contracts/policies/policies.types';
import { http, searchParams } from '@/lib/http/client';

export const getPolicy = () => http.get<PolicyView>('/policies');

export const addPolicyRule = (body: AddPolicyRuleBody) =>
  http.post<PolicyRuleView>('/policies/rules', body);

export const removePolicyRule = (id: string) => http.delete<void>(`/policies/rules/${id}`);

export const addCommandSecret = (body: AddCommandSecretBody) =>
  http.post<CommandSecretView>('/policies/command-secrets', body);

export const removeCommandSecret = (id: string) =>
  http.delete<void>(`/policies/command-secrets/${id}`);

export const getConnectorTools = (connectorId: string) =>
  http.get<ConnectorToolsView>(`/policies/connectors/${connectorId}/tools`);

export const getRefusals = (agent: ActorType) =>
  http.get<PolicyRefusalsView>(`/policies/refusals${searchParams({ agent })}`);
