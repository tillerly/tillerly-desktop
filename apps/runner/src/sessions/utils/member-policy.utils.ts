import { Injectable } from '@nestjs/common';
import { RESERVED_VARIABLE } from '../../protocol/policies/policies.constants';
import { OutsideCommandsUtils } from '../../permissions/utils/outside-commands.utils';
import type { MemberGrants } from '../../protocol/policies/policies.types';
import type { DomainError } from '../../common/domain-error';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { CommandSecretFailed, MemberPolicyRefused } from '../sessions.errors';
import type {
  CommandArgv,
  CommandSecretFailureRow,
  CommandSecretOutcome,
  MemberPolicyRow,
} from '../sessions.interface';

// The code's fixed limits on a member's Policy, checked again by the Runner on every job (D153),
// whatever the API sent: no command it runs outside the sandbox — a rule's or a command secret's — is
// git, a shell or what runs other code (OutsideCommandsUtils, which a session's Permission request of a
// command meets too, D154), and no command secret sets a variable that changes how a program starts.
// The first that holds is the refusal; null: none.
@Injectable()
export class MemberPolicyUtils {
  private readonly rows: readonly MemberPolicyRow[] = [
    {
      refusalsOf: ({ commands, secrets }) =>
        commands
          .map((command) => this.outside.refusalOf(command))
          .concat(secrets.map((secret) => this.outside.secretRefusalOf(secret.command)))
          .flatMap((reason) => this.optional.listOf(reason))
          .map((reason) => new MemberPolicyRefused(reason)),
    },
    {
      refusalsOf: ({ secrets }, harnessPrefixes) =>
        secrets
          .filter(
            (secret) =>
              RESERVED_VARIABLE.test(secret.variable) ||
              harnessPrefixes.some((prefix) => secret.variable.startsWith(prefix)),
          )
          .map(
            (secret) => new MemberPolicyRefused(`a command secret never sets $${secret.variable}`),
          ),
    },
  ];

  // Why a command secret's command gave no value: it failed, or printed nothing.
  private readonly failures: readonly CommandSecretFailureRow[] = [
    {
      failuresOf: ({ variable, code }) =>
        [code]
          .filter((exit) => exit !== 0)
          .map((exit) => new CommandSecretFailed(variable, `failed (exit ${exit})`)),
    },
    {
      failuresOf: ({ variable, value }) =>
        [value]
          .filter((printed) => printed === '')
          .map(() => new CommandSecretFailed(variable, 'printed nothing')),
    },
  ];

  constructor(
    private readonly outside: OutsideCommandsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // `harnessPrefixes`: the prefixes of the variables the job's harness reads (its adapter's).
  refusalOf(grants: MemberGrants, harnessPrefixes: readonly string[]): DomainError | null {
    return this.rows.flatMap((row) => row.refusalsOf(grants, harnessPrefixes))[0] ?? null;
  }

  // A command's program and its arguments, as a process is started with them (never a shell).
  argvOf(command: string): CommandArgv {
    const words = command.split(' ');
    return { file: words[0], args: words.slice(1) };
  }

  // Why a command secret's command gave no value; null: it gave one.
  secretFailureOf(outcome: CommandSecretOutcome): DomainError | null {
    return this.failures.flatMap((row) => row.failuresOf(outcome))[0] ?? null;
  }
}
