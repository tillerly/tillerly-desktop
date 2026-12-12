import { useQuery } from '@tanstack/react-query';
import { actorKeys } from '@/features/actors';
import { connectorKeys } from '@/features/connectors';
import { answerOf, pollingOf } from '@/features/runner';
import { overviewKeys } from '@/features/overview';
import { REMOTE_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import {
  checkHarness,
  deleteHarnessKey,
  getHarnessUsage,
  listHarnesses,
  refreshHarnessUsage,
  saveHarnessKey,
  selectHarness,
  updateHarnessConfiguration,
  updateModel,
} from './api';
import { selectedHarnessOf } from './harness-card';
import { harnessKeys } from './keys';
import { listAnswerOf } from './runner-answer';

// The harnesses and their plan usage as the dashboard reads them, polled while the API awaits the
// member's Runner, and each write — a harness chosen, Check, Refresh, the configuration, the API
// key, a model — with what it makes stale.
//
// Edited by the member, not moved by the agents: read on mount and after a write, and polled only
// while the API awaits the Runner's answer to a check.
export const useHarnesses = () =>
  useQuery({
    queryKey: harnessKeys.list,
    queryFn: listHarnesses,
    refetchInterval: (query) => pollingOf(listAnswerOf(query.state.data), false),
  });

// The harness the member's agents run on, for the words of another page (the connectors say a server
// is authorized in its account, D105): the list's cache, read as the Harness page reads it; undefined
// until it is read, or when it cannot be.
export const useHarnessInUse = () =>
  useQuery({ queryKey: harnessKeys.list, queryFn: listHarnesses, select: selectedHarnessOf }).data;

// The plan usage of the harness account: free to read (/usage runs no model), read again every
// minute while the page is open.
export const useHarnessUsage = (id: string) =>
  useQuery({
    queryKey: harnessKeys.usage(id),
    queryFn: () => getHarnessUsage(id),
    refetchInterval: (query) => pollingOf(answerOf(query.state.data), REMOTE_MS),
  });

// Refresh asks the member's Runner to read the usage: its reading arrives on its own, and
// the usage is read again until the API says it is not awaited.
export const useRefreshHarnessUsage = () => useWrite(refreshHarnessUsage, [harnessKeys.all]);

// The harness the sessions run on: the agents show its models, the harness-mode connectors are
// checked through it.
export const useSelectHarness = () =>
  useWrite(selectHarness, [harnessKeys.all, actorKeys.all, connectorKeys.all, overviewKeys.all]);

// Check asks the member's Runner to check the harness: its report arrives on its own,
// and the harness is read again until the API says it is not awaited. The ask changes nothing else.
export const useCheckHarness = () => useWrite(checkHarness, [harnessKeys.all]);

// A change of the CLI or the login asks the Runner too; the readiness reaches the agents and the
// alerts.
export const useUpdateHarness = () =>
  useWrite(updateHarnessConfiguration, [harnessKeys.all, actorKeys.all, overviewKeys.all]);

// The API key is a credential: its expiry is an alert, and the API judges it at once.
export const useSaveHarnessKey = () =>
  useWrite(saveHarnessKey, [harnessKeys.all, overviewKeys.all]);

export const useDeleteHarnessKey = () =>
  useWrite(deleteHarnessKey, [harnessKeys.all, overviewKeys.all]);

// A model chosen changes the harness's models and the actors that name it.
export const useUpdateModel = () => useWrite(updateModel, [harnessKeys.all, actorKeys.all]);
