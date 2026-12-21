import { Injectable } from '@nestjs/common';
import {
  NEVER_OUTSIDE_THE_SANDBOX,
  NEVER_RUN_BY_A_SECRET,
  PROGRAM_PREFIX_MARK,
  NOT_A_PROGRAM,
  PROGRAM_VERSION,
  REPOSITORY_PROGRAM,
  WRITABLE_PROGRAM,
  RESERVED_VARIABLE,
} from '@tillerly/runner/protocol/policies/policies.constants';
import { ACTOR_NAMES, ACTOR_PROFILES } from '../../actors/actor-definitions.constants';
import type { ActorType } from '../../actors/actors.types';
import type { DomainError } from '../../common/domain-error';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ALL_TOOLS, POLICY_CAPACITY, RUNS_COMMANDS } from '../policies.constants';
import {
  AgentRunsNoCommand,
  AllToolsOfCustomServerOnly,
  CommandNeverOutsideTheSandbox,
  PolicyFull,
  VariableReserved,
} from '../policies.errors';
import type { PolicyCapacity, PolicyLimitFacts } from '../policies.interface';
import type { AddCommandSecretBody, AddPolicyRuleBody, PolicyRuleKind } from '../policies.types';
import type { PolicyLimitRow } from '../policies-internal.interface';
import type { ConnectorView } from '../../connectors/connectors.types';
import { DestinationLimitsUtils } from './destination-limits.utils';

// The code's fixed limits on a member's Policy (D153), checked before a rule or a command secret
// is written — the Runner checks them again on every job: an agent with no shell runs nothing; git, a
// shell or what runs other code never leaves the sandbox; a destination is never the API's port, a
// whole top-level domain, a code host or a cloud's metadata (DestinationLimitsUtils); every
// tool is given only of a custom server; a command secret never sets what changes how a program
// starts. The first row that holds is the refusal; null: none.
@Injectable()
export class PolicyLimitsUtils {
  constructor(
    private readonly optional: OptionalUtils,
    private readonly destinations: DestinationLimitsUtils,
  ) {}

  private readonly rows: readonly PolicyLimitRow[] = [
    {
      refusalsOf: (facts) =>
        this.optional
          .listOf(facts.silentAgent)
          .map((agent) => new AgentRunsNoCommand(ACTOR_NAMES[agent])),
    },
    {
      refusalsOf: (facts) =>
        this.optional
          .listOf(facts.forbiddenProgram)
          .map((program) => new CommandNeverOutsideTheSandbox(program)),
    },
    {
      refusalsOf: (facts) =>
        this.optional
          .listOf(facts.destination)
          .flatMap((destination) =>
            this.optional.listOf(this.destinations.refusalOf(destination, facts.apiPort)),
          ),
    },
    {
      refusalsOf: (facts) =>
        this.optional.itemsWhen(facts.allToolsOfIntegrated, [new AllToolsOfCustomServerOnly()]),
    },
    {
      refusalsOf: (facts) =>
        this.optional
          .listOf(facts.reservedVariable)
          .map((variable) => new VariableReserved(variable)),
    },
    {
      refusalsOf: (facts) =>
        this.optional.listOf(facts.full).map(({ what, most }) => new PolicyFull(what, most)),
    },
  ];

  refusalOf(facts: PolicyLimitFacts): DomainError | null {
    return this.rows.flatMap((row) => row.refusalsOf(facts))[0] ?? null;
  }

  // A rule's facts: what each kind asks. `integrated`: its tool's connector fills a role of the code's;
  // `held`: how many rules of its kind the member has.
  factsOfRule(
    body: AddPolicyRuleBody,
    integrated: boolean,
    apiPort: number,
    held: number,
  ): PolicyLimitFacts {
    const full = this.fullOf(POLICY_CAPACITY[body.kind], held);
    switch (body.kind) {
      case 'command':
        return {
          silentAgent: this.silentAgentOf(body.agents),
          forbiddenProgram: this.forbiddenProgramOf(body.command, NEVER_OUTSIDE_THE_SANDBOX),
          destination: null,
          allToolsOfIntegrated: false,
          reservedVariable: null,
          full,
          apiPort,
        };
      case 'tool':
        return {
          silentAgent: null,
          forbiddenProgram: null,
          destination: null,
          allToolsOfIntegrated: integrated && body.tool === ALL_TOOLS,
          reservedVariable: null,
          full,
          apiPort,
        };
      case 'destination':
        return {
          silentAgent: this.silentAgentOf(body.agents),
          forbiddenProgram: null,
          destination: { host: body.host, port: body.port },
          allToolsOfIntegrated: false,
          reservedVariable: null,
          full,
          apiPort,
        };
      default: {
        const unknownKind: never = body;
        return unknownKind;
      }
    }
  }

  // The Policy's room alone, for a rule whose other limits were checked: whether `held` rules of its
  // kind fill it.
  factsOfRoom(kind: PolicyRuleKind, apiPort: number, held: number): PolicyLimitFacts {
    return {
      silentAgent: null,
      forbiddenProgram: null,
      destination: null,
      allToolsOfIntegrated: false,
      reservedVariable: null,
      full: this.fullOf(POLICY_CAPACITY[kind], held),
      apiPort,
    };
  }

  // `harnessPrefixes`: the variables' prefixes every harness reads its own settings from (D225).
  factsOfCommandSecret(
    body: AddCommandSecretBody,
    apiPort: number,
    held: number,
    harnessPrefixes: readonly string[],
  ): PolicyLimitFacts {
    return {
      silentAgent: this.silentAgentOf(body.agents),
      // A secret's command may read a credential (SECRET_COMMAND_KINDS): the Runner runs it, not an agent.
      forbiddenProgram: this.forbiddenProgramOf(body.command, NEVER_RUN_BY_A_SECRET),
      destination: null,
      allToolsOfIntegrated: false,
      reservedVariable: this.reservedVariableOf(body.variable, harnessPrefixes),
      full: this.fullOf(POLICY_CAPACITY.secret, held),
      apiPort,
    };
  }

  // The program a command runs, as NEVER_OUTSIDE_THE_SANDBOX names it: its first word, a path's last
  // part, in lower case (macOS finds `Python3` as `python3`), its version dropped (PROGRAM_VERSION).
  programOf(command: string): string {
    return (command.split(' ')[0].split('/').pop() ?? '')
      .toLowerCase()
      .replace(PROGRAM_VERSION, '');
  }

  // Whether a rule may give every tool (`*`) of a connector: only of a custom server, which the code
  // integrates in no role (ALL_TOOLS_OF_CUSTOM_SERVER_ONLY).
  allToolsAllowed(connector: Pick<ConnectorView, 'roles'>): boolean {
    return connector.roles.length === 0;
  }

  // Whether an agent runs commands: only such an agent takes a command, a destination or a command
  // secret. The page's agents read it too (CodeGrantsUtils).
  runsCommands(agent: ActorType): boolean {
    return RUNS_COMMANDS[ACTOR_PROFILES[agent].policy.shell];
  }

  // The first of the agents that runs no command; null when every one does.
  private silentAgentOf(agents: readonly ActorType[]): ActorType | null {
    return agents.find((agent) => !this.runsCommands(agent)) ?? null;
  }

  // The program of a command that never runs outside the sandbox, as its refusal names it: a first
  // word that is no program (NOT_A_PROGRAM), the repository's own code or a program of a folder anyone
  // writes by the path written (REPOSITORY_PROGRAM, WRITABLE_PROGRAM), else a program of
  // NEVER_OUTSIDE_THE_SANDBOX by its name, or a prefix's (`git-*`); null: none.
  private forbiddenProgramOf(command: string, never: readonly string[]): string | null {
    const program = this.programOf(command);
    const ways = [
      {
        holds: [NOT_A_PROGRAM, REPOSITORY_PROGRAM, WRITABLE_PROGRAM].some((pattern) =>
          pattern.test(command),
        ),
        named: command.split(' ')[0],
      },
      {
        holds: never.some((name) => this.names(name, program)),
        named: program,
      },
    ];
    return ways.find((way) => way.holds)?.named ?? null;
  }

  private names(name: string, program: string): boolean {
    return name.endsWith(PROGRAM_PREFIX_MARK)
      ? program.startsWith(name.slice(0, -PROGRAM_PREFIX_MARK.length))
      : name === program;
  }

  // A kind's capacity when `held` reached it; null: room left, or a kind with no bound.
  private fullOf(capacity: PolicyCapacity | null, held: number): PolicyCapacity | null {
    return this.optional.listOf(capacity).find(({ most }) => held >= most) ?? null;
  }

  // A command secret's variable that a shell, a program or a harness reads its own settings from:
  // RESERVED_VARIABLE, or a prefix of a harness's (D225); null: another.
  private reservedVariableOf(variable: string, harnessPrefixes: readonly string[]): string | null {
    const reserved =
      RESERVED_VARIABLE.test(variable) ||
      harnessPrefixes.some((prefix) => variable.startsWith(prefix));
    return reserved ? variable : null;
  }
}
