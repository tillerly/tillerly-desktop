import { Injectable } from '@nestjs/common';
import { ErrorUtils } from '../common/utils/error.utils';
import { MachineConfirmationsService } from '../confirmations/machine-confirmations.service';
import type { PermissionVerdict } from '../harnesses/harnesses.interface';
import type { PermissionPromptCall } from '../harnesses/harnesses.types';
import type { PermissionKind } from '../protocol/policies/policies.types';
import {
  PERMISSION_ALLOWED,
  PERMISSION_NOT_ANSWERED,
  PERMISSION_NOT_CONFIRMED,
} from './permissions.constants';
import type { PermissionAsk, PermissionSession } from './permissions.interface';
import type { PermissionDecision } from './permissions.types';
import { PermissionRequestsService } from './permission-requests.service';
import { PermissionAsksUtils } from './utils/permission-asks.utils';

// What a session asks beyond its job through its harness's permission prompt tool (D154, the Runner's
// ask_permission; its proxy asks PermissionRequestsService itself). A prompt is read by the session's
// harness; what no member is asked — what the harness refuses, a command breaching the
// code's fixed limits — is refused at once; else its member is asked (PermissionRequestsService),
// within the session's timeout. A command its member allowed is confirmed on this machine too
// (D160) — refused there, with no Runner app or the app quitting, it is denied, the run's log
// saying why —; a tool allowed runs.
@Injectable()
export class SessionPermissionsService {
  // What an ask its member allowed still needs, by its kind: a command, its machine's confirmation.
  private readonly afterAllowed: Readonly<
    Record<
      PermissionKind,
      (
        session: PermissionSession,
        ask: PermissionAsk,
        signal: AbortSignal,
      ) => Promise<PermissionVerdict>
    >
  > = {
    command: (session, ask, signal) => this.confirmedOnMachine(session, ask.target, signal),
    tool: () => Promise.resolve(PERMISSION_ALLOWED),
    destination: () => Promise.resolve(PERMISSION_ALLOWED),
  };

  // What its member's verdict comes to: allowed, what its kind still needs; denied, as it is.
  private readonly byVerdict: Readonly<
    Record<
      `${boolean}`,
      (
        session: PermissionSession,
        ask: PermissionAsk,
        signal: AbortSignal,
        verdict: PermissionVerdict,
      ) => Promise<PermissionVerdict>
    >
  > = {
    true: (session, ask, signal) => this.afterAllowed[ask.kind](session, ask, signal),
    false: (_session, _ask, _signal, verdict) => Promise.resolve(verdict),
  };

  // Whether the line its machine kept is the command asked.
  private readonly machineVerdicts: Readonly<Record<`${boolean}`, PermissionVerdict>> = {
    true: PERMISSION_ALLOWED,
    false: { allowed: false, message: PERMISSION_NOT_CONFIRMED },
  };

  constructor(
    private readonly requests: PermissionRequestsService,
    private readonly asks: PermissionAsksUtils,
    private readonly confirmations: MachineConfirmationsService,
    private readonly errors: ErrorUtils,
  ) {}

  // A call of the session's permission prompt tool, decided, in its harness's words. `closed` aborts
  // when the call's request closes: the harness gone — its timeout kills it —, nobody to answer.
  async prompted(runId: string, call: PermissionPromptCall, closed: AbortSignal): Promise<object> {
    const session = this.requests.sessionOf(runId);
    const decision = this.asks.decisionOf(session.prompt.permissionReadingOf(call));
    const verdict = await this.verdictOf(session, decision, closed);
    return session.prompt.permissionAnswerOf(verdict, call);
  }

  private verdictOf(
    session: PermissionSession,
    decision: PermissionDecision,
    closed: AbortSignal,
  ): Promise<PermissionVerdict> {
    switch (decision.outcome) {
      case 'refused':
        return Promise.resolve({ allowed: false, message: decision.message });
      case 'ask':
        return this.asked(session, decision.ask, closed);
      default: {
        const exhaustive: never = decision;
        return exhaustive;
      }
    }
  }

  // Its member asked, within the session's timeout; what they allowed then goes on by its kind.
  private async asked(
    session: PermissionSession,
    ask: PermissionAsk,
    closed: AbortSignal,
  ): Promise<PermissionVerdict> {
    const signal = AbortSignal.any([closed, AbortSignal.timeout(session.timeoutMs)]);
    const verdict = await this.requests.ask(session.runId, ask, {
      signal,
      unanswered: PERMISSION_NOT_ANSWERED,
    });
    return this.byVerdict[`${verdict.allowed}`](session, ask, signal, verdict);
  }

  // The command, as the harness asked to run it, confirmed on this machine: asked of the Runner
  // app watching — kept in confirmations.json once confirmed —, refused at once with none.
  private confirmedOnMachine(
    session: PermissionSession,
    command: string,
    signal: AbortSignal,
  ): Promise<PermissionVerdict> {
    return this.confirmations
      .grantsOf({
        runId: session.runId,
        tickets: session.tickets,
        grants: { commands: [command], destinations: [], secrets: [] },
        reason: 'permission_request',
        signal: AbortSignal.any([session.stopping, signal]),
        timeoutMs: session.timeoutMs,
        tell: session.tell,
      })
      .then(
        (machine) => this.machineVerdicts[`${machine.grants.commands.includes(command)}`],
        (error: unknown) => this.notConfirmed(session, this.errors.messageOf(error)),
      );
  }

  // Its machine never answered: the session stopped, or nobody answered in time — the log says which.
  private notConfirmed(session: PermissionSession, why: string): PermissionVerdict {
    session.tell(`${PERMISSION_NOT_CONFIRMED}: ${why}`);
    return this.machineVerdicts.false;
  }
}
