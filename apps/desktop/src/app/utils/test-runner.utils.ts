import { Injectable } from '@nestjs/common';
import { APP_VARIABLES } from '../runner-app.constants';
import type { RunnerProgram, TestRunnerFacts } from '../runner-app.interface';
import { testRunnerSchema } from '../runner-app.validators';

// The Runner the end-to-end tests stand in (D200): its program, when the application is not
// installed and the environment names both its Node and its script — then the pairing runs it, and
// the services' commands are its own, so that a test touches neither launchd nor systemd. An
// application installed never honours it (app.isPackaged), as it never honours the tests' keychain.
@Injectable()
export class TestRunnerUtils {
  // What an application not installed reads; an installed one reads nothing.
  private readonly read: Readonly<
    Record<`${boolean}`, (facts: TestRunnerFacts) => RunnerProgram | null>
  > = {
    true: () => null,
    false: (facts) => {
      const named = testRunnerSchema.safeParse({
        node: facts.environment[APP_VARIABLES.testRunnerNode],
        script: facts.environment[APP_VARIABLES.testRunnerScript],
      });
      return named.data ?? null;
    },
  };

  programOf(facts: TestRunnerFacts): RunnerProgram | null {
    return this.read[`${facts.packaged}`](facts);
  }
}
