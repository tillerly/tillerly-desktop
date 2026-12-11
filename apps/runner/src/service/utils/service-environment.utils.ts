import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import type { RunnerHost } from '../../config/config.interface';
import {
  CONTROL_CHARACTERS,
  DATA_DIR_VARIABLE,
  RUN_AS_NODE_VARIABLE,
  SERVICE_ENVIRONMENT,
} from '../service.constants';
import {
  ServiceVariableNotSet,
  ServiceVariableReserved,
  ServiceVariableUnwritable,
} from '../service.errors';
import type { EnvironmentFacts, EnvironmentRule, ServiceUnit } from '../service.interface';
import { ServiceProgramUtils } from './service-program.utils';

// service env (D157): the variables the member chose for their sessions — install's --env —,
// changed on the service installed: what it is refused on, and the service written again otherwise,
// every other variable kept as it was recorded.
@Injectable()
export class ServiceEnvironmentUtils {
  // The service's own: recorded by install from the terminal it runs in, or by its runtime,
  // never changed here.
  private readonly reserved: ReadonlySet<string> = new Set(
    SERVICE_ENVIRONMENT.concat(DATA_DIR_VARIABLE, RUN_AS_NODE_VARIABLE),
  );

  private readonly rules: readonly EnvironmentRule[] = [
    {
      holds: (facts) => facts.reserved.length === 0,
      refusal: (facts) => new ServiceVariableReserved(facts.reserved),
    },
    {
      holds: (facts) => facts.missing.length === 0,
      refusal: (facts) => new ServiceVariableNotSet(facts.missing, '--set'),
    },
    {
      holds: (facts) => facts.unwritable.length === 0,
      refusal: (facts) => new ServiceVariableUnwritable(facts.unwritable),
    },
  ];

  constructor(private readonly programs: ServiceProgramUtils) {}

  factsOf(host: RunnerHost, set: readonly string[], unset: readonly string[]): EnvironmentFacts {
    return {
      reserved: set.concat(unset).filter((name) => this.reserved.has(name)),
      missing: set.filter((name) => host.environment[name] === undefined),
      unwritable: set.filter((name) => CONTROL_CHARACTERS.test(host.environment[name] ?? '')),
    };
  }

  refusalOf(facts: EnvironmentFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // The service started as install starts it, by what runs this process (ServiceProgramUtils) — the
  // application's binary where it is now, or its AppImage —, its variables those recorded,
  // each --set given this process's value and each --unset left out, the runtime's own written again.
  unitOf(
    host: RunnerHost,
    recorded: Readonly<Record<string, string>>,
    set: readonly string[],
    unset: readonly string[],
  ): ServiceUnit {
    const runtime = this.programs.runtimeOf(host);
    const changed = new Set(set.concat(unset, this.programs.owned));
    const kept = Object.entries(recorded).filter(([name]) => !changed.has(name));
    const given = set.map((name): [string, string] => [name, host.environment[name] ?? '']);
    return {
      program: runtime.program,
      environment: Object.fromEntries(kept.concat(given, runtime.environment)),
    };
  }

  // The names the member chose, among those the service records: all but its own, sorted.
  chosenOf(recorded: Readonly<Record<string, string>>): string[] {
    return Object.keys(recorded)
      .filter((name) => !this.reserved.has(name))
      .sort();
  }
}
