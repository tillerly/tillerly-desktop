import { Injectable } from '@nestjs/common';
import {
  NEVER_OUTSIDE_THE_SANDBOX,
  POLICY_COMMAND_MAX_CHARS,
  PROGRAM_PREFIX_MARK,
  NOT_A_PROGRAM,
  PROGRAM_VERSION,
  REPOSITORY_PROGRAM,
} from '../../protocol/policies/policies.constants';
import { policyCommandSchema } from '../../protocol/policies/policies.validators';
import type { OutsideCommandRule } from '../permissions.interface';

// The code's fixed limits on a command outside the sandbox (D153), which no member's answer
// opens: a command is its words only — no chain, pipe, redirection, quote, variable nor substitution
// (POLICY_COMMAND) —, never the repository's own code (REPOSITORY_PROGRAM), and never git, a shell, an
// interpreter, nor what runs other code (NEVER_OUTSIDE_THE_SANDBOX, a name ending in `*` a prefix). A job's commands are checked by them (MemberPolicyUtils), and so is a
// command a session asks to run outside the sandbox (D154), before its member is asked. The first rule
// that holds is the refusal; null: none.
@Injectable()
export class OutsideCommandsUtils {
  private readonly rules: readonly OutsideCommandRule[] = [
    {
      holds: (command) => !policyCommandSchema.safeParse(command).success,
      refusal: () =>
        `a command outside the sandbox is a program and its words only — no chain, pipe, redirection, quote, variable nor substitution — of at most ${POLICY_COMMAND_MAX_CHARS} characters`,
    },
    {
      holds: (command) => NOT_A_PROGRAM.test(command),
      refusal: (command) =>
        `${command.split(' ')[0]} is no program: a command outside the sandbox begins with the program it runs`,
    },
    {
      holds: (command) => REPOSITORY_PROGRAM.test(command),
      refusal: (command) =>
        `${command.split(' ')[0]}, the repository's own code, never runs outside the sandbox, whatever a rule says`,
    },
    {
      holds: (command) => this.isNever(this.programOf(command)),
      refusal: (command) =>
        `${this.programOf(command)} never runs outside the sandbox, whatever a rule says`,
    },
  ];

  // Why a command never runs outside the sandbox, in the limit's words; null: no limit holds.
  refusalOf(command: string): string | null {
    return this.rules.find((rule) => rule.holds(command))?.refusal(command) ?? null;
  }

  // Whether a program is one of NEVER_OUTSIDE_THE_SANDBOX: by its name, or a prefix's.
  private isNever(program: string): boolean {
    return NEVER_OUTSIDE_THE_SANDBOX.some((name) =>
      name.endsWith(PROGRAM_PREFIX_MARK)
        ? program.startsWith(name.slice(0, -PROGRAM_PREFIX_MARK.length))
        : name === program,
    );
  }

  // The program a command runs, as NEVER_OUTSIDE_THE_SANDBOX names it: its first word, a path's last
  // part, in lower case (macOS finds `Python3` as `python3`), its version dropped (PROGRAM_VERSION).
  programOf(command: string): string {
    return (command.split(' ')[0].split('/').pop() ?? '')
      .toLowerCase()
      .replace(PROGRAM_VERSION, '');
  }
}
