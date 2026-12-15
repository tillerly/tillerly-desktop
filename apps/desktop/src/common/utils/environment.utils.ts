import { Injectable } from '@nestjs/common';

// The environment of a process the application starts, built from another: only the few variables it
// needs, by name.
@Injectable()
export class EnvironmentUtils {
  // Only the variables named: the environment of a process that needs few of the application's.
  only(env: NodeJS.ProcessEnv, names: readonly string[]): NodeJS.ProcessEnv {
    return Object.fromEntries(Object.entries(env).filter(([name]) => names.includes(name)));
  }
}
