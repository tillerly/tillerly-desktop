import { MEMBER_POLICY_CAPABILITY } from '@tillerly/runner/protocol/policies/policies.constants';
import type { RunCapabilityNeed, RunnerStreamEvent } from './remote-runner.interface';

// What the API writes on a Runner's stream every RUNNER_KEEPALIVE_MS.
export const RUNNER_KEEPALIVE: RunnerStreamEvent = { comment: 'keepalive' };

// A job the Runner has not taken (POST …/accepted) after this long ends the run: the stream it was
// written on was gone.
export const JOB_ACCEPT_TIMEOUT_MS = 15_000;

// Why a job is not handed over: its owner's Runner is not connected. A queued run waits with the
// reason RunnersService words instead, naming the member.
export const RUNNER_NOT_RUNNING = "The run's owner has no Runner connected";

// What a job needs of its Runner beyond the wire it speaks (D137): each capability and the jobs
// that need it, checked before a job is handed over, so that a member whose Runner is older has that
// feature refused by its run and the rest goes on. Whatever version 2 of the channel holds is taken for
// granted, and a mechanism added after it adds its row: a member's Policy (D153), for a job carrying a
// command, a destination or a command secret — its tools are grants of its policy, which any Runner
// reads.
export const RUN_CAPABILITY_NEEDS: readonly RunCapabilityNeed[] = [
  {
    capability: MEMBER_POLICY_CAPABILITY,
    neededBy: ({ memberPolicy }) =>
      memberPolicy.commands.length +
        memberPolicy.destinations.length +
        memberPolicy.secrets.length >
      0,
  },
];
