import { Injectable } from '@nestjs/common';
import type { EnvironmentFilter } from '../common.interface';

// The environment of a process the Runner starts, built from another: the Runner's own, less what
// the process must not read — the variables named, and every one that starts with a prefix given —,
// or only the few it needs, by name or by prefix (an allowlist).
@Injectable()
export class EnvironmentUtils {
  without(
    env: NodeJS.ProcessEnv,
    { names = [], prefixes = [] }: EnvironmentFilter,
  ): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(env).filter(
        ([name]) => !names.includes(name) && !prefixes.some((prefix) => name.startsWith(prefix)),
      ),
    );
  }

  // Only the variables named: the environment of a process that needs few of the Runner's.
  only(env: NodeJS.ProcessEnv, names: readonly string[]): NodeJS.ProcessEnv {
    return Object.fromEntries(Object.entries(env).filter(([name]) => names.includes(name)));
  }

  // Only the variables named and those of a prefix given: an allowlist (D176).
  allowed(
    env: NodeJS.ProcessEnv,
    { names = [], prefixes = [] }: EnvironmentFilter,
  ): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(env).filter(
        ([name]) => names.includes(name) || prefixes.some((prefix) => name.startsWith(prefix)),
      ),
    );
  }
}
