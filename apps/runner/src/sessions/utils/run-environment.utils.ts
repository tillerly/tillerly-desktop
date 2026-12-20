import { Injectable } from '@nestjs/common';
import { homedir } from 'node:os';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import {
  SERVICE_SECRET_ENV,
  SESSION_ENV_NAMES,
  SESSION_ENV_PREFIXES,
  SESSION_GIT_ENV,
} from '../sessions.constants';
import type { EnvironmentInput } from '../sessions.interface';
import { NodePathUtils } from './node-path.utils';

// The environment the harness starts with (D176): an allowlist of the Runner's own —
// SESSION_ENV_NAMES and SESSION_ENV_PREFIXES, the prefixes its harness reads its settings by, the
// names the machine's settings add —, less what the harness asks to remove; then the run's own
// TMPDIR, the Node of the repository's .nvmrc first in PATH, the API key the job carries, its
// harness's variables, its git with no credential helper (SESSION_GIT_ENV) and its command secrets.
// Never a variable the control plane names.
@Injectable()
export class RunEnvironmentUtils {
  constructor(
    private readonly nodePath: NodePathUtils,
    private readonly environment: EnvironmentUtils,
  ) {}

  environmentFor({
    adapter,
    apiKey,
    repoPath,
    tmpDir,
    machineVariables,
    harnessEnv,
    secretValues,
  }: EnvironmentInput): NodeJS.ProcessEnv {
    const env = this.environment.without(
      this.environment.allowed(process.env, {
        names: SESSION_ENV_NAMES.concat(machineVariables),
        prefixes: SESSION_ENV_PREFIXES.concat(adapter.passedEnvPrefixes),
      }),
      // The service's secrets, whatever the machine's settings name (D113).
      { names: adapter.envToRemove.concat(SERVICE_SECRET_ENV) },
    );
    env.TMPDIR = tmpDir;
    const nodeBin = repoPath ? this.nodePath.nvmNodeBin({ repoPath, home: homedir() }) : null;
    if (nodeBin) {
      env.PATH = `${nodeBin}:${env.PATH ?? ''}`;
    }
    if (apiKey) {
      env[adapter.apiKeyEnv] = apiKey;
    }
    // What its adapter sets for this session: a variable of the harness's own (D154).
    Object.entries(harnessEnv).forEach(([variable, value]) => {
      env[variable] = value;
    });
    // Its git, with no login to find (D87): over a machine's variable of the same name.
    Object.entries(SESSION_GIT_ENV).forEach(([variable, value]) => {
      env[variable] = value;
    });
    // Its member's command secrets (D153): the fixed limits keep them from the names above.
    Object.entries(secretValues).forEach(([variable, value]) => {
      env[variable] = value;
    });
    return env;
  }

  // The environment a command secret's command starts with (D153): the service's own less its secrets,
  // with no harness's variable to remove nor a command secret's value — run outside the sandbox, once
  // its machine confirmed it (D160), as its member would run it in a terminal.
  commandEnvironment(): NodeJS.ProcessEnv {
    return this.environment.without(process.env, { names: Array.from(SERVICE_SECRET_ENV) });
  }
}
