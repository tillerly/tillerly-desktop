import { QueryClientProvider, type UseMutationResult } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { createQueryClient } from '@/app/query-client';
import { actorKeys } from '@/lib/query/keys/actors';
import { builderKeys } from '@/lib/query/keys/builder';
import { connectorKeys } from '@/lib/query/keys/connectors';
import { deliveryKeys } from '@/lib/query/keys/delivery';
import { harnessKeys } from '@/lib/query/keys/harness';
import { membersKeys, peopleKeys } from '@/lib/query/keys/members';
import { organizationSettingsKeys } from '@/lib/query/keys/organization-settings';
import { overviewKeys } from '@/lib/query/keys/overview';
import { permissionRequestsKeys } from '@/lib/query/keys/permission-requests';
import { planKeys } from '@/lib/query/keys/plans';
import { policiesKeys } from '@/lib/query/keys/policies';
import { promptBlocksKeys, promptsKeys } from '@/lib/query/keys/prompts';
import { runnerKeys } from '@/lib/query/keys/runner';
import { runKeys } from '@/lib/query/keys/runs';
import { triageKeys } from '@/lib/query/keys/triage';
import { workspaceKeys } from '@/lib/query/keys/workspace';
import { server } from '@/mocks/server';

// What a write makes the dashboard read again, as a test watches it: a cached read under each part
// of the dashboard a write can change, and the ones the write's answer, or its refusal,
// invalidated.
//
// The plan whose own read a test can watch.
export const PROBED_PLAN = 'plan-probed';

// One cached read under each part of the dashboard a write can change: every feature, the tickets
// of the projects (the Builder's list), one plan's own page, who is asking and the listing of the
// member's folder. Read when a write is run, in the tenant the test shows (D174): a key of a read in
// a tenant starts with it.
const probesNow = () => ({
  actors: actorKeys.all,
  builder: builderKeys.all,
  runs: runKeys.all,
  delivery: deliveryKeys.all,
  projectTickets: builderKeys.projectTicketViews,
  plans: planKeys.list,
  plan: planKeys.detail(PROBED_PLAN),
  overview: overviewKeys.all,
  workspace: workspaceKeys.all,
  connectors: connectorKeys.all,
  harness: harnessKeys.all,
  runner: runnerKeys.mine,
  worktrees: runnerKeys.worktrees,
  people: peopleKeys.all,
  me: membersKeys.me,
  triage: triageKeys.all,
  prompts: promptsKeys.all,
  blocks: promptBlocksKeys.all,
  policies: policiesKeys.view,
  permissionRequests: permissionRequestsKeys.all,
  organization: organizationSettingsKeys.all,
  scan: workspaceKeys.scan,
});

export type Probe = keyof ReturnType<typeof probesNow>;

const PROBE_NAMES = Object.keys(probesNow()) as Probe[];

// Every request the write sends, of the work or of the person's own.
const anyRequest = (): string => `${window.location.origin}/api/*`;

// What a write makes the dashboard read again: the write, answered 204 by the API, run through the
// app's query client holding one read under each probe; the probes it invalidated, in the order
// above.
export const invalidatedBy = async <TInput, TOutput>(
  useMutation: () => UseMutationResult<TOutput, Error, TInput>,
  input: NoInfer<TInput>,
): Promise<Probe[]> => {
  server.use(http.all(anyRequest(), () => new HttpResponse(null, { status: 204 })));
  const probes = probesNow();
  const client = createQueryClient();
  PROBE_NAMES.forEach((probe) => client.setQueryData(probes[probe], probe));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(useMutation, { wrapper });
  await act(() => result.current.mutateAsync(input));
  return PROBE_NAMES.filter((probe) => client.getQueryState(probes[probe])?.isInvalidated === true);
};

// What a write's refusal makes the dashboard read again: the write, refused 409 by the API, run
// through the app's query client holding one read under each probe; the probes it invalidated.
export const staleAfterRefusalOf = async <TInput, TOutput>(
  useMutation: () => UseMutationResult<TOutput, Error, TInput>,
  input: NoInfer<TInput>,
): Promise<Probe[]> => {
  server.use(
    http.all(anyRequest(), () =>
      HttpResponse.json({ code: 'REFUSED', message: 'Refused' }, { status: 409 }),
    ),
  );
  const probes = probesNow();
  const client = createQueryClient();
  PROBE_NAMES.forEach((probe) => client.setQueryData(probes[probe], probe));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(useMutation, { wrapper });
  await act(() => result.current.mutateAsync(input).catch(() => undefined));
  return PROBE_NAMES.filter((probe) => client.getQueryState(probes[probe])?.isInvalidated === true);
};
