import type { CredentialInputBody } from '@tillerly/contracts/credentials/credentials.types';
import type {
  UpdateHarnessConfigurationBody,
  UpdateModelBody,
  HarnessUsageView,
  HarnessView,
} from '@tillerly/contracts/harnesses/harnesses.types';
import { http } from '@/lib/http/client';

// One function per endpoint of the Harness page, typed by the contract: the harnesses, the plan
// usage and its Refresh, the selection, the configuration, Check, the API key and a model.
export const listHarnesses = () => http.get<HarnessView[]>('/harnesses');

export const getHarnessUsage = (id: string) => http.get<HarnessUsageView>(`/harnesses/${id}/usage`);

// 202: the member's Runner is asked to read it.
export const refreshHarnessUsage = (id: string) =>
  http.post<void>(`/harnesses/${id}/usage/refresh`);

export const selectHarness = (id: string) => http.post<HarnessView>(`/harnesses/${id}/select`);

// 202: the member's Runner is asked to check it.
export const checkHarness = (id: string) => http.post<void>(`/harnesses/${id}/check`);

export const updateHarnessConfiguration = ({
  id,
  body,
}: {
  id: string;
  body: UpdateHarnessConfigurationBody;
}) => http.patch<HarnessView>(`/harnesses/${id}/configuration`, body);

export const saveHarnessKey = ({ id, body }: { id: string; body: CredentialInputBody }) =>
  http.put<HarnessView>(`/harnesses/${id}/credential`, body);

export const deleteHarnessKey = (id: string) =>
  http.delete<HarnessView>(`/harnesses/${id}/credential`);

export const updateModel = ({ id, body }: { id: string; body: UpdateModelBody }) =>
  http.patch<HarnessView>(`/models/${id}`, body);
