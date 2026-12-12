import { QueryClientProvider, type UseMutationResult } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { createQueryClient } from '@/app/query-client';
import { actorKeys } from '@/features/actors';
import { builderKeys } from '@/features/builder';
import { connectorKeys } from '@/features/connectors';
import { deliveryKeys } from '@/features/delivery';
import { harnessKeys } from '@/features/harness';
import { overviewKeys } from '@/features/overview';
import { planKeys } from '@/features/plans';
import { runnerKeys } from '@/features/runner';
import { runKeys } from '@/features/runs';
import { workspaceKeys } from '@/features/workspace';
import { server } from '@/mocks/server';

// What a write makes the dashboard read again, as a test watches it: a cached read under each part
// of the dashboard a write can change, and the ones the write's answer, or its refusal,
// invalidated.
//
// The plan whose own read a test can watch.
export const PROBED_PLAN = 'plan-probed';

// One cached read under each part of the dashboard a write can change: every feature, the tickets
// of the projects (the Builder's list), and one plan's own page. Read when a write is run, in the
// tenant the test shows (D174): a key of a read in a tenant starts with it.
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
