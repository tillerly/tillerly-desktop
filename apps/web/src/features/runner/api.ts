import type {
  PairRunnerInput,
  MyRunnerView,
  PairingRequestView,
} from '@tillerly/contracts/runners/runners.types';
import { http } from '@/lib/http/client';
import { MY_RUNNER_PATH } from '@/features/my-runner';

// The requests of Settings › This machine: the Runner asking with a code, the person's Runner paired and
// revoked (its read is my-runner's).
//
// The Runner asking with a code, before Pair with this code (D77).
export const getPairing = (code: string) =>
  http.get<PairingRequestView>(`/runners/pairings/${encodeURIComponent(code)}`);

export const pairRunner = (body: PairRunnerInput) => http.put<MyRunnerView>(MY_RUNNER_PATH, body);

export const revokeRunner = () => http.delete<void>(MY_RUNNER_PATH);
