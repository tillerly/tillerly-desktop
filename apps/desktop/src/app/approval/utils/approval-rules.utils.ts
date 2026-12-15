import { Injectable } from '@nestjs/common';
import { JsonUtils } from '../../../common/utils/json.utils';
import { ANOTHER_MACHINE_STATUS, APPROVAL_TRANSITIONS, REFUSAL_MAX } from '../approval.constants';
import type { DomainError } from '../../../common/domain-error';
import { ApprovalTransitionRefused } from '../../runner-app.errors';
import type { ApprovalAnswer, ApprovalOutcomeRule } from '../approval.interface';
import type { AnotherMachine, ApprovalOutcome, ApprovalPhase } from '../approval.types';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { anotherMachineSchema } from '../approval.validators';

// The approval's rules: what the control plane answered it, the first rule that holds —
// approved (2xx); another machine of the person's paired (409 RUNNER_ON_ANOTHER_MACHINE, its body
// read); else refused —, and which phase may follow which (APPROVAL_TRANSITIONS).
@Injectable()
export class ApprovalRulesUtils {
  constructor(private readonly json: JsonUtils) {}

  private readonly rules: readonly ApprovalOutcomeRule[] = [
    { holds: (answer) => answer.status >= 200 && answer.status < 300, outcome: 'approved' },
    {
      holds: (answer) =>
        answer.status === ANOTHER_MACHINE_STATUS && this.anotherMachineOf(answer) !== null,
      outcome: 'another_machine',
    },
  ];

  outcomeOf(answer: ApprovalAnswer): ApprovalOutcome {
    return this.rules.find((rule) => rule.holds(answer))?.outcome ?? 'refused';
  }

  // The other machine a 409 names, or none when its body is not RUNNER_ON_ANOTHER_MACHINE's.
  anotherMachineOf(answer: ApprovalAnswer): AnotherMachine | null {
    return this.json.parseText({ text: answer.text, schema: anotherMachineSchema });
  }

  // The control plane's words for a refusal ({ code, message }), or none when it said none.
  reasonOf(answer: ApprovalAnswer): string | null {
    const refusal = this.json.parseText({ text: answer.text, schema: errorAnswerSchema });
    return refusal?.message.slice(0, REFUSAL_MAX) ?? null;
  }

  // The refusal of a phase that may not follow the one the approval is in, if so.
  transitionRefusalOf(from: ApprovalPhase, to: ApprovalPhase): DomainError | null {
    return APPROVAL_TRANSITIONS[from].includes(to) ? null : new ApprovalTransitionRefused(from, to);
  }
}
