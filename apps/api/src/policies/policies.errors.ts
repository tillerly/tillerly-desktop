import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';

// The member's Policy already has this rule (policy_rules_member_target_key,
// policy_rules_member_tool_key).
export class PolicyRuleExists extends ConflictError {
  readonly code = 'POLICY_RULE_EXISTS';

  constructor() {
    super('Your Policy already has this rule.');
  }
}

export class PolicyRuleNotFound extends NotFoundError {
  readonly code = 'POLICY_RULE_NOT_FOUND';

  constructor(id: string) {
    super(`Rule ${id} not found`);
  }
}

// One command secret by variable (command_secrets_member_id_variable_key).
export class CommandSecretExists extends ConflictError {
  readonly code = 'COMMAND_SECRET_EXISTS';

  constructor(variable: string) {
    super(`Your Policy already fills $${variable}.`);
  }
}

export class CommandSecretNotFound extends NotFoundError {
  readonly code = 'COMMAND_SECRET_NOT_FOUND';

  constructor(id: string) {
    super(`Command secret ${id} not found`);
  }
}

// The code's fixed limits (D153): what no rule opens.
export class CommandNeverOutsideTheSandbox extends RejectedError {
  readonly code = 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX';

  constructor(program: string) {
    super(
      `${program} never runs outside the sandbox, whatever a rule says: see the programs always refused.`,
    );
  }
}

export class DestinationNeverReached extends RejectedError {
  readonly code = 'DESTINATION_NEVER_REACHED';

  constructor(port: number) {
    super(`Tillerly's port (${port}) is never reached by a session, on any host.`);
  }
}

// A destination of a code host — its name, a name below one (`gist.github.com`), a `*.` that covers
// one, or an address of its published ranges —: a session never reaches it, whatever a rule says (D87, D153), its branches pushed
// by the Runner.
export class DestinationOfCodeHost extends RejectedError {
  readonly code = 'DESTINATION_CODE_HOST';

  constructor(host: string) {
    super(
      `${host} is a code host's: a session never reaches it, whatever a rule says — the machine pushes its branches.`,
    );
  }
}

// A destination where a cloud serves its metadata and its credentials, by name or address — a number
// written for one read as the address it is.
export class DestinationOfCloudMetadata extends RejectedError {
  readonly code = 'DESTINATION_CLOUD_METADATA';

  constructor(host: string) {
    super(
      `${host} is where a cloud serves its metadata and its credentials: a session never reaches it.`,
    );
  }
}

// A registry every confined session reaches already, on its port (D202): no rule is needed (D226).
export class DestinationAlreadyReachable extends RejectedError {
  readonly code = 'DESTINATION_ALREADY_REACHABLE';

  constructor(host: string) {
    super(`${host} is already reachable by every session: it needs no rule.`);
  }
}

// A destination naming every host of a top-level domain (`*.com`): a rule names a domain.
export class DestinationWholeDomain extends RejectedError {
  readonly code = 'DESTINATION_WHOLE_DOMAIN';

  constructor(host: string) {
    super(
      `${host} names every host of a whole top-level domain: name one domain of it, such as *.example${host.slice(1)}.`,
    );
  }
}

export class AgentRunsNoCommand extends RejectedError {
  readonly code = 'AGENT_RUNS_NO_COMMAND';

  constructor(agent: string) {
    super(
      `The ${agent} runs no command: a command, a destination or a command secret is for an agent that does.`,
    );
  }
}

export class AllToolsOfCustomServerOnly extends RejectedError {
  readonly code = 'ALL_TOOLS_OF_CUSTOM_SERVER_ONLY';

  constructor() {
    super(
      'Every tool is given only of a custom MCP server: a connector the code integrates gives its tools by name.',
    );
  }
}

export class VariableReserved extends RejectedError {
  readonly code = 'VARIABLE_RESERVED';

  constructor(variable: string) {
    super(
      `$${variable} changes how a program or the harness starts: a command secret never sets it.`,
    );
  }
}

// A Policy holds no more of a kind than one session's job carries (JOB_COMMANDS_MAX,
// JOB_DESTINATIONS_MAX, JOB_COMMAND_SECRETS_MAX): past it, every session of its agents would be refused.
export class PolicyFull extends RejectedError {
  readonly code = 'POLICY_FULL';

  constructor(what: string, most: number) {
    super(
      `Your Policy holds ${most} ${what} already, the most a session carries: remove one first.`,
    );
  }
}
