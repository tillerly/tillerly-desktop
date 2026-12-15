import { describe, expect, test } from 'vitest';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { ApprovalRulesUtils } from '../../src/app/approval/utils/approval-rules.utils';
// The approval's answers, read by the API's contracts (D200): another machine only from a 409 whose
// code is RUNNER_ON_ANOTHER_MACHINE, and a refusal's words cut to what This machine shows.

const rules = new ApprovalRulesUtils(new JsonUtils());
const OTHER = {
  code: 'RUNNER_ON_ANOTHER_MACHINE',
  message: 'Your Runner on bea-laptop is paired.',
  machine: 'bea-laptop',
  lastSeenAt: null,
  runningSessions: 2,
};

describe("The approval's answers (D200)", () => {
  test('Given a 409 RUNNER_ON_ANOTHER_MACHINE, when it is read, then it asks about that machine', () => {
    const answer = { status: 409, text: JSON.stringify(OTHER) };

    expect(rules.outcomeOf(answer)).toBe('another_machine');
    expect(rules.anotherMachineOf(answer)?.machine).toBe('bea-laptop');
  });

  test('Given a 409 of another code with the same fields, when it is read, then it is a refusal, not another machine', () => {
    const answer = {
      status: 409,
      text: JSON.stringify({
        code: 'PAIRING_CODE_REFUSED',
        message: 'No.',
        machine: 'x',
        lastSeenAt: null,
        runningSessions: 0,
      }),
    };

    expect(rules.outcomeOf(answer)).toBe('refused');
    expect(rules.anotherMachineOf(answer)).toBeNull();
  });

  test('Given a refusal whose message is longer than This machine shows, when its reason is read, then it is cut, never dropped', () => {
    const answer = {
      status: 400,
      text: JSON.stringify({ code: 'REQUEST_REJECTED', message: 'x'.repeat(800) }),
    };

    expect(rules.reasonOf(answer)).toBe('x'.repeat(500));
  });
});
