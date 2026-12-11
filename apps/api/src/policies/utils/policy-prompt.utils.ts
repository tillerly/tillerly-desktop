import { Injectable } from '@nestjs/common';
import type { MemberGrants } from '@tillerly/runner/protocol/policies/policies.types';
import { POLICY_PROMPT } from '../policies.constants';

// What a session is told of its member's Policy, after its prompt (D153): each command secret by
// its variable — never its value, which the API never holds — and each command it may run outside the
// sandbox. Empty when the Policy gives it neither.
@Injectable()
export class PolicyPromptUtils {
  noteOf(grants: MemberGrants): string {
    const lines = grants.secrets
      .map((secret) => POLICY_PROMPT.secret.replaceAll('{{variable}}', secret.variable))
      .concat(
        grants.commands.map((command) => POLICY_PROMPT.command.replaceAll('{{command}}', command)),
      );
    return lines.length === 0 ? '' : ['', '', POLICY_PROMPT.title, ''].concat(lines).join('\n');
  }
}
