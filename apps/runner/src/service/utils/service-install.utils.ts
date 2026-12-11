import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import type { RunnerHost } from '../../config/config.interface';
import { CONTROL_CHARACTERS, DATA_DIR_VARIABLE, SERVICE_ENVIRONMENT } from '../service.constants';
import {
  ServiceRunnerNotPaired,
  ServiceVariableNotSet,
  ServiceVariableUnwritable,
} from '../service.errors';
import type { InstallFacts, InstallRule, ServiceUnit } from '../service.interface';
import { ServiceProgramUtils } from './service-program.utils';

// service install: what it is refused on, the first rule that does not hold, and the service it
// writes otherwise.
@Injectable()
export class ServiceInstallUtils {
  private readonly rules: readonly InstallRule[] = [
    // Paired in a terminal first.
    { holds: (facts) => facts.paired, refusal: () => new ServiceRunnerNotPaired() },
    // Every --env name has a value to record.
    {
      holds: (facts) => facts.missing.length === 0,
      refusal: (facts) => new ServiceVariableNotSet(facts.missing),
    },
    // Every value recorded fits its file whole.
    {
      holds: (facts) => facts.unwritable.length === 0,
      refusal: (facts) => new ServiceVariableUnwritable(facts.unwritable),
    },
  ];

  constructor(private readonly programs: ServiceProgramUtils) {}

  factsOf(host: RunnerHost, names: readonly string[], paired: boolean): InstallFacts {
    const recorded = this.valuesOf(host, SERVICE_ENVIRONMENT.concat(names));
    return {
      paired,
      missing: names.filter((name) => host.environment[name] === undefined),
      unwritable: Object.keys(recorded).filter((name) =>
        CONTROL_CHARACTERS.test(recorded[name] ?? ''),
      ),
    };
  }

  refusalOf(facts: InstallFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // What ran service install, started as a service (ServiceProgramUtils); the variables of
  // SERVICE_ENVIRONMENT that are set, the names --env gave, what the runtime needs, and the data
  // directory.
  unitOf(host: RunnerHost, dataDir: string, names: readonly string[]): ServiceUnit {
    const runtime = this.programs.runtimeOf(host);
    return {
      program: runtime.program,
      environment: Object.fromEntries(
        this.entriesOf(host, SERVICE_ENVIRONMENT.concat(names))
          .concat(runtime.environment)
          .concat([[DATA_DIR_VARIABLE, dataDir]]),
      ),
    };
  }

  private valuesOf(host: RunnerHost, names: readonly string[]): Record<string, string> {
    return Object.fromEntries(this.entriesOf(host, names));
  }

  private entriesOf(host: RunnerHost, names: readonly string[]): [string, string][] {
    return names.flatMap((name): [string, string][] => {
      const value = host.environment[name];
      return value === undefined ? [] : [[name, value]];
    });
  }
}
