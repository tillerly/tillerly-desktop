import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import { http } from '@/lib/http/client';

// The person's Runner, the same in every tenant of theirs (D175): out of the tenant's routes.
// Settings › Runner pairs and revokes it at the same path (features/runner/api.ts).
export const MY_RUNNER_PATH = '/runners/mine';

export const getMyRunner = () => http.get<MyRunnerView>(MY_RUNNER_PATH);
