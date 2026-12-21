import { posix } from 'node:path';
import { Injectable } from '@nestjs/common';
import {
  NEVER_OUTSIDE_THE_SANDBOX,
  NEVER_RUN_BY_A_SECRET,
  POLICY_COMMAND_MAX_CHARS,
  PROGRAM_PREFIX_MARK,
  NOT_A_PROGRAM,
  PROGRAM_VERSION,
  REPOSITORY_PROGRAM,
  WRITABLE_PROGRAM,
} from '../../protocol/policies/policies.constants';
import { policyCommandSchema } from '../../protocol/policies/policies.validators';
import type { OutsideCommandRule } from '../permissions.interface';

// The code's fixed limits on a command outside the sandbox (D153), which no member's answer
// opens: a command is its words only — no chain, pipe, redirection, quote, variable nor substitution
// (POLICY_COMMAND) —, never the repository's own code (REPOSITORY_PROGRAM) nor a program of a folder
// anyone writes (WRITABLE_PROGRAM, on the path normalized), and never git, a shell, an interpreter, nor
// what runs other code or reads a credential (NEVER_OUTSIDE_THE_SANDBOX, a name ending in `*` a prefix).
// A job's commands are checked by them (MemberPolicyUtils), and so is a command a session asks to run
// outside the sandbox (D154), before its member is asked; a command secret's command by the same rules
// with the programs of NEVER_RUN_BY_A_SECRET, which may read a credential (`secretRefusalOf`, D224). The
// first rule that holds is the refusal; null: none.
@Injectable()
export class OutsideCommandsUtils {
  // The rules of a command checked against one list of programs never run: the first that holds is
  // the refusal.
  private rulesAgainst(never: readonly string[]): readonly OutsideCommandRule[] {
    return [
      {
        holds: (command) => !policyCommandSchema.safeParse(command).success,
        refusal: () =>
          `a command outside the sandbox is a program and its words only — no chain, pipe, redirection, quote, variable nor substitution — of at most ${POLICY_COMMAND_MAX_CHARS} characters`,
      },
      {
        holds: (command) => NOT_A_PROGRAM.test(command),
        refusal: (command) =>
          `${this.firstWordOf(command)} is no program: a command outside the sandbox begins with the program it runs`,
      },
      {
        holds: (command) => REPOSITORY_PROGRAM.test(command),
        refusal: (command) =>
          `${this.firstWordOf(command)}, the repository's own code, never runs outside the sandbox, whatever a rule says`,
      },
      {
        holds: (command) => WRITABLE_PROGRAM.test(posix.normalize(this.firstWordOf(command))),
        refusal: (command) =>
          `${this.firstWordOf(command)}, in a folder a session or another program writes, never runs outside the sandbox, whatever a rule says`,
      },
      {
        holds: (command) => this.isOneOf(never, this.programOf(command)),
        refusal: (command) =>
          `${this.programOf(command)} never runs outside the sandbox, whatever a rule says`,
      },
    ];
  }

  private readonly rules = this.rulesAgainst(NEVER_OUTSIDE_THE_SANDBOX);
  private readonly secretRules = this.rulesAgainst(NEVER_RUN_BY_A_SECRET);

  // Why a command — a rule's, or one a session asks — never runs outside the sandbox, in the limit's
  // words; null: no limit holds.
  refusalOf(command: string): string | null {
    return this.rules.find((rule) => rule.holds(command))?.refusal(command) ?? null;
  }

  // The same of a command secret's command, which may read a credential (SECRET_COMMAND_KINDS).
  secretRefusalOf(command: string): string | null {
    return this.secretRules.find((rule) => rule.holds(command))?.refusal(command) ?? null;
  }

  // The first word of a command: the program it runs, by its name or its path.
  private firstWordOf(command: string): string {
    return command.split(' ')[0];
  }

  // Whether a program is one of the list: by its name, or a prefix's.
  private isOneOf(never: readonly string[], program: string): boolean {
    return never.some((name) =>
      name.endsWith(PROGRAM_PREFIX_MARK)
        ? program.startsWith(name.slice(0, -PROGRAM_PREFIX_MARK.length))
        : name === program,
    );
  }

  // The program a command runs, as NEVER_OUTSIDE_THE_SANDBOX names it: its first word, a path's last
  // part, in lower case (macOS finds `Python3` as `python3`), its version dropped (PROGRAM_VERSION).
  programOf(command: string): string {
    return (this.firstWordOf(command).split('/').pop() ?? '')
      .toLowerCase()
      .replace(PROGRAM_VERSION, '');
  }
}
