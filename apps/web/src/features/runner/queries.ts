import { useQuery } from '@tanstack/react-query';
import type { PairRunnerInput } from '@tillerly/contracts/runners/runners.types';
import { READ_ON_OPEN } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import { getPairing, pairRunner, revokeRunner } from './api';
import { runnerKeys } from '@/lib/query/keys/runner';
import { isWholeCode } from './pairing';

// The reads and writes of Settings › This machine: the Runner asking with a code, pairing and revoking.
// The person's Runner itself, and whether it can be asked
// now, are my-runner's (useMyRunner, useRunnerAsk).

// The Runner asking with the code typed (D77): read once the code is whole, never polled — when it
// asked does not change, and the page says how long ago from it —, read again when the page comes
// back into view, and never answered from a cache: the member decides on what asks now.
export const usePairing = (code: string) =>
  useQuery({
    queryKey: runnerKeys.pairing(code),
    queryFn: () => getPairing(code),
    enabled: isWholeCode(code),
    ...READ_ON_OPEN,
  });

// Pairing a Runner revokes the one before, and a revocation ends its sessions: the sessions and
// the alerts are read again, as after Revoke. The pairing it used is gone: its read ends, rather than
// read its 404 on the way out. What follows a pairing is told as the API answers, before those reads: the
// Runner read again takes the form that sent it away, and a success told after would reach nobody.
export const usePairRunner = (onPaired: () => void) =>
  useWrite(
    async (input: PairRunnerInput) => {
      const runner = await pairRunner(input);
      onPaired();
      return runner;
    },
    ['runner'],
    ({ code }) => [runnerKeys.pairing(code)],
  );

export const useRevokeRunner = () => useWrite(revokeRunner, ['runner']);
