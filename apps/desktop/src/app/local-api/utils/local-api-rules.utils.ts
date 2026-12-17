import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../../common/domain-error';
import type { DesktopStart, DesktopStartPhase } from '../../../bridge/bridge.types';
import type { ApiServiceReport, ApiStep } from '../../../service/api/api-service.types';
import {
  LOCAL_API_MOVES,
  READY_SHOWN_AS,
  SIGN_IN_MOVES,
  SIGNED_IN_STATUS,
  STEP_PHASES,
  STEP_REFUSED,
} from '../local-api.constants';
import { LocalSignInRefused, NotThisMachine, StartNotFailed } from '../local-api.errors';
import type {
  LocalApiFacts,
  LocalApiRule,
  LocalApiStart,
  LocalSignInAnswer,
  RefusedStep,
  ShownStartFacts,
} from '../local-api.interface';
import type { CommandResult } from '../../runner-app.interface';
import type { LocalApiPhase, LocalApiStep, LocalSignInPhase } from '../local-api.types';
import { localApiUrlSchema } from '../local-api.validators';

// The decisions of this machine's API's start (D184, D185), each a table: what a
// read of its state leads to, the phase that follows, the URL taken, and a local sign-in refused.
@Injectable()
export class LocalApiRulesUtils {
  // The first row that holds is the step; none holds: wait, it starts. While Try again's command is on
  // its way nothing is asked nor said. A failed start is said first —
  // nothing is sent to an API whose start failed (runner.md) —, once its service ended: one that runs
  // with a failure named is at its next start, whose failure is the last one's until it is over. Then a
  // start waiting for the system's keychain; installed, a service not running is
  // installed again, once (not installed yet, or stopped), and one that started the API on another
  // version is restarted, once, as the Runner's service is after an update; then the API is used
  // once it answers on the loopback. A command its service refused, and an API that does not answer,
  // is a failed start: waiting for it would never end, and Try again asks it once more.
  private readonly rules: readonly LocalApiRule[] = [
    { holds: (facts) => facts.report === null || facts.retrying, step: 'wait' },
    {
      holds: (facts) => facts.report?.failure !== null && facts.report?.running !== true,
      step: 'failed',
    },
    { holds: (facts) => (facts.report?.waiting ?? null) !== null, step: 'keychain' },
    { holds: (facts) => facts.report?.failure !== null, step: 'wait' },
    {
      holds: (facts) =>
        facts.packaged && facts.report?.running !== true && !facts.taken.has('install'),
      step: 'install',
    },
    {
      holds: (facts) =>
        facts.packaged &&
        facts.report?.running === true &&
        facts.report.version !== facts.version &&
        !facts.taken.has('restart'),
      step: 'restart',
    },
    { holds: (facts) => facts.url !== null && facts.answers, step: 'ready' },
    { holds: (facts) => facts.refused, step: 'failed' },
  ];

  stepOf(facts: LocalApiFacts): LocalApiStep {
    return this.rules.find((rule) => rule.holds(facts))?.step ?? 'wait';
  }

  // What a step says failed: a failed start only — what its service wrote, else the step the service
  // refused. Any other step says nothing of the start before.
  failureOf(
    step: LocalApiStep,
    report: ApiServiceReport | null,
    refused: RefusedStep | null,
  ): LocalApiStart['failure'] {
    return step === 'failed' ? (report?.failure ?? refused?.failure ?? null) : null;
  }

  // The phase a step leads to from the phase the start is in; a move the machine does not have —
  // anything but Try again out of a failed start — leaves it starting, which every phase may reach.
  nextOf(from: LocalApiPhase, step: LocalApiStep): LocalApiPhase {
    const to = STEP_PHASES[step];
    return LOCAL_API_MOVES[from].includes(to) ? to : 'starting';
  }

  // The API's URL when it is the loopback's and no failed start is named — nothing is sent to an
  // API whose start failed (runner.md): any other is never used, not even asked its health.
  urlOf(report: ApiServiceReport | null): string | null {
    const named = report?.failure === null ? report.url : null;
    return localApiUrlSchema.nullable().catch(null).parse(named);
  }

  // What the dashboard's window is told of the start: on this machine, its API ready is told by
  // where the sign-in is (READY_SHOWN_AS) — starting while the main process signs the person in, the
  // refusal a screen of its own with its first line —; any other phase, and another control plane's,
  // as it is.
  shownOf(start: LocalApiStart, facts: ShownStartFacts): DesktopStart {
    const bySignIn = facts.thisMachine && start.phase === 'ready';
    return {
      phase: bySignIn ? READY_SHOWN_AS[facts.signIn.phase] : start.phase,
      failure: start.failure,
      refusal: bySignIn ? facts.signIn.refusal : null,
      version: start.version,
    };
  }

  // A move the sign-in's machine does not have is a fault of the code (SIGN_IN_MOVES).
  assertSignInMove(from: LocalSignInPhase, to: LocalSignInPhase): void {
    const allowed = SIGN_IN_MOVES[from].includes(to);
    if (!allowed) {
      throw new Error(`The local sign-in cannot go from ${from} to ${to}`);
    }
  }

  // A step the service refused, as a failed start: what the system said, its first line. Null: taken.
  refusedOf(step: ApiStep, { ok, said }: CommandResult): RefusedStep | null {
    return ok
      ? null
      : {
          step,
          failure: { kind: 'api', firstLine: said.split('\n')[0] || STEP_REFUSED, backup: null },
        };
  }

  // What only a failed start is asked (Try again, Show the copy): refused in any other phase.
  unlessFailed(phase: DesktopStartPhase, asked: string): DomainError | null {
    return phase === 'failed' ? null : new StartNotFailed(asked);
  }

  // Where the local secret may go (D185): this machine's API only, at a URL of the
  // loopback — whatever asked the sign-in, Try again included, and whatever a later start named since.
  secretRefusalOf(thisMachine: boolean, url: string): DomainError | null {
    return thisMachine && localApiUrlSchema.safeParse(url).success ? null : new NotThisMachine();
  }

  // A local sign-in that carries no token on a 204 is refused, by its status and the API's code.
  refusalOf(answer: LocalSignInAnswer): DomainError | null {
    return answer.status === SIGNED_IN_STATUS && answer.token !== null
      ? null
      : new LocalSignInRefused(answer.status, answer.code);
  }
}
