import { Injectable } from '@nestjs/common';
import type { PermissionPromptReading } from '../../harnesses/harnesses.types';
import type { PermissionAnswer, PermissionKind } from '../../protocol/policies/policies.types';
import { TextUtils } from '../../common/utils/text.utils';
import {
  PERMISSION_DETAIL_MAX,
  PERMISSION_TARGET_MAX,
} from '../../protocol/policies/policies.constants';
import { PERMISSION_ANSWER_WORDS, PERMISSION_KIND_WORDS } from '../permissions.constants';
import type { PermissionAsk } from '../permissions.interface';
import type { PermissionDecision } from '../permissions.types';
import { OutsideCommandsUtils } from './outside-commands.utils';

// What a session's Permission request is before its member is asked (D154): the harness's reading of
// its permission prompt, a command first meeting the code's fixed limits — refused with the
// limit's words, nobody asked —; the key it is known by for the rest of the session, by kind and
// target; and the lines of the run's log that tell it.
@Injectable()
export class PermissionAsksUtils {
  // The code's limits a kind meets before its member is asked: a command's; a tool and a
  // destination have theirs elsewhere — the code's servers, the proxy's fixed refusals.
  private readonly limits: Readonly<Record<PermissionKind, (target: string) => string | null>> = {
    command: (target) => this.outside.refusalOf(target),
    tool: () => null,
    destination: () => null,
  };

  constructor(
    private readonly outside: OutsideCommandsUtils,
    private readonly text: TextUtils,
  ) {}

  decisionOf(reading: PermissionPromptReading): PermissionDecision {
    switch (reading.outcome) {
      case 'refused':
        return { outcome: 'refused', message: reading.message };
      case 'ask':
        return this.limitedOf({
          kind: reading.kind,
          target: reading.target,
          detail: reading.detail,
          exact: reading.exact,
        });
      default: {
        const exhaustive: never = reading;
        return exhaustive;
      }
    }
  }

  // The ask as the Runner tells it and the API keeps it: its target and its detail without a value of
  // the session's command secrets (D153), within the protocol's bounds; the call itself kept whole, for
  // the Runner alone.
  redactedOf(ask: PermissionAsk, redact: (text: string) => string): PermissionAsk {
    return {
      kind: ask.kind,
      target: this.text.cut(redact(ask.target), PERMISSION_TARGET_MAX),
      detail: ask.detail === null ? null : this.text.cut(redact(ask.detail), PERMISSION_DETAIL_MAX),
      exact: ask.exact,
    };
  }

  // What an answer for the session — this session, always, deny — is kept by: the same kind and the
  // same target, exactly (a tool by its name, whatever its arguments).
  keyOf(ask: PermissionAsk): string {
    return JSON.stringify([ask.kind, ask.target]);
  }

  // What the member answers about one call — the request pending, an answer once —: its kind, its
  // target and the call whole, so that a call with other arguments is never let through by an answer
  // its member gave on what they were shown of another.
  callKeyOf(ask: PermissionAsk): string {
    return JSON.stringify([ask.kind, ask.target, ask.exact]);
  }

  askedLineOf(ask: PermissionAsk): string {
    return `The session asks its member to ${PERMISSION_KIND_WORDS[ask.kind]}: ${ask.target}`;
  }

  answeredLineOf(ask: PermissionAsk, answer: PermissionAnswer): string {
    return `Its member ${PERMISSION_ANSWER_WORDS[answer]}: ${PERMISSION_KIND_WORDS[ask.kind]} ${ask.target}`;
  }

  // A command breaching a fixed limit is refused in its words; anything else is asked.
  private limitedOf(ask: PermissionAsk): PermissionDecision {
    const limit = this.limits[ask.kind](ask.target);
    return limit === null
      ? { outcome: 'ask', ask }
      : { outcome: 'refused', message: `Refused by the machine: ${limit}` };
  }
}
