import { posix } from 'node:path';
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
import type { PolicyCapacity, PolicyLimitFacts, StandingLimits } from '../policies.interface';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  CommandSecretView,
  NoLongerAllowedView,
  PolicyRuleKind,
  PolicyRuleView,
} from '../policies.types';
import type {
  CommandSecret,
  MemberGrants,
  PolicyDestination,
} from '@tillerly/runner/protocol/policies/policies.types';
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

  // The refusal a command, a destination or a command secret stored before a fixed limit meets now
  // (D224, D225, D226), each checked as it would be written today; null: it still holds. Never the
  // agents nor the room left: those held when it was written.
  commandRefusalOf(command: string, { apiPort }: StandingLimits): DomainError | null {
    return this.refusalOf(
      this.factsOfRule({ kind: 'command', command, agents: [] }, false, apiPort, 0),
    );
  }

  destinationRefusalOf(
    { host, port }: PolicyDestination,
    { apiPort }: StandingLimits,
  ): DomainError | null {
    return this.refusalOf(
      this.factsOfRule({ kind: 'destination', host, port, agents: [] }, false, apiPort, 0),
    );
  }

  secretRefusalOf(
    { variable, command }: CommandSecret,
    { apiPort, harnessPrefixes }: StandingLimits,
  ): DomainError | null {
    return this.refusalOf(
      this.factsOfCommandSecret({ variable, command, agents: [] }, apiPort, 0, harnessPrefixes),
    );
  }

  // What a session is given of the grants stored: those the fixed limits still let out, so that one
  // stored before a limit refused it never stops every session of its agent at the Runner (D224).
  standingGrantsOf(grants: MemberGrants, limits: StandingLimits): MemberGrants {
    return {
      commands: grants.commands.filter((command) => !this.commandRefusalOf(command, limits)),
      destinations: grants.destinations.filter(
        (destination) => !this.destinationRefusalOf(destination, limits),
      ),
      secrets: grants.secrets.filter((secret) => !this.secretRefusalOf(secret, limits)),
    };
  }

  // The rules and command secrets stored before a fixed limit refused them, each with its refusal, as
  // the page says them; a tool's rule is its connector's, checked when it was written.
  noLongerAllowedOf(
    rules: readonly PolicyRuleView[],
    secrets: readonly CommandSecretView[],
    limits: StandingLimits,
  ): NoLongerAllowedView[] {
    const ruleRefusals = rules.map((rule) => ({
      id: rule.id,
      refusal: this.standingRuleRefusalOf(rule, limits),
    }));
    const secretRefusals = secrets.map((secret) => ({
      id: secret.id,
      refusal: this.secretRefusalOf(secret, limits),
    }));
    return ruleRefusals
      .concat(secretRefusals)
      .flatMap(({ id, refusal }) => (refusal === null ? [] : [{ id, message: refusal.message }]));
  }

  // A stored rule's refusal now, by its kind.
  private standingRuleRefusalOf(rule: PolicyRuleView, limits: StandingLimits): DomainError | null {
    switch (rule.kind) {
      case 'command':
        return this.commandRefusalOf(rule.command, limits);
      case 'destination':
        return this.destinationRefusalOf({ host: rule.host, port: rule.port }, limits);
      case 'tool':
        return null;
      default: {
        const unknownKind: never = rule;
        return unknownKind;
      }
    }
  }

  // The program a command runs, as NEVER_OUTSIDE_THE_SANDBOX names it: its first word, a path's last
  // part, in lower case (macOS finds `Python3` as `python3`), its version dropped (PROGRAM_VERSION).
  programOf(command: string): string {
    return (this.firstWordOf(command).split('/').pop() ?? '')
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
        holds:
          NOT_A_PROGRAM.test(command) ||
          REPOSITORY_PROGRAM.test(command) ||
          WRITABLE_PROGRAM.test(posix.normalize(this.firstWordOf(command))),
        named: this.firstWordOf(command),
      },
      {
        holds: never.some((name) => this.names(name, program)),
        named: program,
      },
    ];
    return ways.find((way) => way.holds)?.named ?? null;
  }

  // The first word of a command: the program it runs, by its name or its path.
  private firstWordOf(command: string): string {
    return command.split(' ')[0];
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
