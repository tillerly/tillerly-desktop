import { Injectable } from '@nestjs/common';
import { homedir } from 'node:os';
import type { CommandSecret } from '../protocol/policies/policies.types';
import { ProcessUtils } from '../common/utils/process.utils';
import { assertNoRefusal } from '../common/assert';
import { COMMAND_SECRET_TIMEOUT_MS } from './sessions.constants';
import { MemberPolicyUtils } from './utils/member-policy.utils';
import { RunEnvironmentUtils } from './utils/run-environment.utils';

// The command secrets of a session (D153): each command run by the Runner, outside the sandbox,
// before the harness — never through a shell, in the member's home, with the Runner's environment less
// its own secrets —, its output the value of its variable. A command that fails, prints nothing or is
// stopped ends the run before the harness starts, naming its variable and never its output.
@Injectable()
export class CommandSecretsService {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly environment: RunEnvironmentUtils,
    private readonly policies: MemberPolicyUtils,
  ) {}

  // Each variable and its value, in the order of the job.
  async valuesOf(
    secrets: readonly CommandSecret[],
    signal: AbortSignal,
  ): Promise<Record<string, string>> {
    const values: Record<string, string> = {};
    for (const secret of secrets) {
      values[secret.variable] = await this.valueOf(secret, signal);
    }
    return values;
  }

  private async valueOf(
    { variable, command }: CommandSecret,
    signal: AbortSignal,
  ): Promise<string> {
    const { file, args } = this.policies.argvOf(command);
    const result = await this.processes.execFile({
      file,
      args,
      cwd: homedir(),
      timeoutMs: COMMAND_SECRET_TIMEOUT_MS,
      env: this.environment.commandEnvironment(),
      signal,
    });
    const value = result.stdout.trim();
    assertNoRefusal(this.policies.secretFailureOf({ variable, code: result.code, value }));
    return value;
  }
}
