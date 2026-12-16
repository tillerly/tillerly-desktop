import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import { PAUSE_PATH } from '@tillerly/contracts/runs/pause/pause.constants';
import type { PauseBody } from '@tillerly/contracts/runs/pause/pause.types';
import { http } from '@/lib/http/client';

// The person's Runner, the same in every tenant of theirs (D175): out of the tenant's routes.
// Settings › This machine pairs and revokes it at the same path (features/runner/api.ts).
export const MY_RUNNER_PATH = '/runners/mine';

export const getMyRunner = () => http.get<MyRunnerView>(MY_RUNNER_PATH);

// The person's sessions paused, resumed or stopped (D204): theirs in every tenant.
export const chooseSessions = (body: PauseBody) => http.put<MyRunnerView>(`/${PAUSE_PATH}`, body);
