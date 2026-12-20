import { Injectable } from '@nestjs/common';
import {
  ACTOR_PROFILES,
  SESSION_TARGET_OF,
  WORKFLOW_TOOLS,
} from '../../actors/actor-definitions.constants';
import type { SessionTargetKey } from '../../actors/actors.types';
import { RunConnectorsService } from '../../connectors/run-connectors.service';
import { HarnessesService } from '../../harnesses/harnesses.service';
import { MembersService } from '../../members/members.service';
import { PolicyQueriesService } from '../../policies/policy-queries.service';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { PromptRendererUtils } from '../utils/prompt-renderer.utils';
import { RUNNER_SERVER, WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';
import { Runner } from '../runner.port';
import type { PlannableRun } from '../runs.interface';
import { RUNNER_GRANTS } from './planning.constants';
import type {
  Blocked,
  PreparationFacts,
  PromptTemplate,
  ReadySession,
  ServerGrant,
  SessionTarget,
} from './planning.interface';
import { PlannerSessionTargetService } from './planner-session-target.service';
import { ProjectSessionTargetService } from './project-session-target.service';
import { PromptTemplatesService } from './prompt-templates.service';
import { PublisherSessionTargetService } from './publisher-session-target.service';
import { BlockedUtils } from './utils/blocked.utils';
import { OnceUtils } from './utils/once.utils';
import { SessionPolicyUtils } from './utils/session-policy.utils';
import { SessionReadinessRulesUtils } from './utils/session-readiness-rules.utils';
import { SessionToolsUtils } from './utils/session-tools.utils';

// Whether a queued run can start: the facts its preparation reads, each read once and only when a row
// of SessionReadinessRulesUtils asks for it, and what a run nothing blocks is ready with. What every
// run needs: its owner's Runner to hand it to (D55), the selected harness ready, its model, and the
// session's connectors. Every agent runs on the selected harness with its model. Whether the
// harness is ready is what the owner's Runner last reported of it, on its machine (D57,
// D73), read after its hello. The harness's key, its login, the API key, the model and the connectors
// are the run owner's (D30, D32, D44).
@Injectable()
export class SessionReadinessService {
  // What a run works on, by the key its actor's definition names (SESSION_TARGET_OF).
  private readonly targets: Record<SessionTargetKey, SessionTarget>;

  constructor(
    projectTargets: ProjectSessionTargetService,
    plannerTarget: PlannerSessionTargetService,
    publisherTarget: PublisherSessionTargetService,
    private readonly members: MembersService,
    private readonly memberPolicies: PolicyQueriesService,
    private readonly harnesses: HarnessesService,
    private readonly connectors: RunConnectorsService,
    private readonly runner: Runner,
    private readonly prompts: PromptTemplatesService,
    private readonly renderer: PromptRendererUtils,
    private readonly sessionTools: SessionToolsUtils,
    private readonly policies: SessionPolicyUtils,
    private readonly rules: SessionReadinessRulesUtils,
    private readonly blocked: BlockedUtils,
    private readonly once: OnceUtils,
  ) {
    this.targets = {
      project_errors: projectTargets.forSession('project_errors'),
      project_tickets: projectTargets.forSession('project_tickets'),
      plan_turn: plannerTarget,
      plan_publication: publisherTarget,
    };
  }

  // What blocks the run, the first row that does; null when nothing does.
  blockerOf(facts: PreparationFacts): Promise<Blocked | null> {
    return this.rules.blockerOf(facts);
  }

  // What a run nothing blocks is ready with: read once the table's rows all held.
  async readyOf(facts: PreparationFacts): Promise<ReadySession> {
    const harness = await facts.harness();
    return {
      target: await facts.readyTarget(),
      common: {
        harness,
        model: this.blocked.presentOf(harness.defaultModelKey, 'default model'),
        connectors: await facts.connectors(),
      },
      policy: await facts.policy(),
      memberGrants: (await facts.memberPolicy()).grants,
    };
  }

  // The facts of one run's preparation, none read yet.
  factsOf(run: PlannableRun): PreparationFacts {
    const once = this.once;
    const teamRuleHolds = once.of(() => this.members.teamRuleHolds(run.owner));
    // The run's Effective prompt, read at this preparation (PromptTemplatesService): the one that
    // starts it runs the active version of now, whatever was active when it was queued.
    const template = once.of(() => this.templateOf(run));
    const target = once.of(async () =>
      this.targets[SESSION_TARGET_OF[run.actor.type]].of(run, await template()),
    );
    const readyTarget = once.of(async () => this.blocked.readyOf(await target()));
    const tools = once.of(async () =>
      this.sessionTools.of({
        actorType: run.actor.type,
        connections: (await readyTarget()).connections,
        codeHostKeys: (await readyTarget()).codeHosts,
      }),
    );
    const waiting = once.of(() => this.runner.waitOf(run.owner));
    const harness = once.of(() => this.harnesses.readiness(run.owner));
    // What the member's Policy gives this agent (D153): its tools join the session's connectors and
    // grants as the code's do.
    const memberPolicy = once.of(() => this.memberPolicies.forSession(run.owner, run.actor.type));
    const connectors = once.of(async () => {
      const readiness = await harness();
      const policyServers = (await memberPolicy()).tools.map((grant) => grant.server);
      const keys = (await tools()).connectorKeys
        .concat((await readyTarget()).extraConnectorKeys)
        .concat(policyServers);
      const grants = (await tools()).grants
        .concat((await readyTarget()).extraGrants)
        .concat((await memberPolicy()).tools);
      return this.connectors.resolveForRun({
        owner: run.owner,
        keys: Array.from(new Set(keys)),
        agentKeys: grants.map((grant) => grant.server),
        descriptor: readiness.descriptor,
        servers: readiness.servers,
        binaryPath: readiness.binaryPath,
      });
    });
    const policy = once.of(async () =>
      this.policies.of({
        actor: ACTOR_PROFILES[run.actor.type].policy,
        grants: Array.of<ServerGrant>({
          server: WORKFLOW_SERVER,
          tools: WORKFLOW_TOOLS[run.actor.type],
        }).concat(
          RUNNER_GRANTS[run.actor.type],
          (await tools()).grants,
          (await readyTarget()).extraGrants,
          (await memberPolicy()).tools,
        ),
        // The workflow server is in every session's MCP configuration, under its key, and the
        // Runner's in the configuration of a session granted its tools.
        harnessNames: Object.fromEntries(
          Object.entries((await connectors()).harnessNames).concat([
            [WORKFLOW_SERVER, null],
            [RUNNER_SERVER, null],
          ]),
        ),
      }),
    );
    const policyRefusal = once.of(async () => {
      const readiness = await harness();
      return this.policies.refusalOf({
        policy: await policy(),
        guarantees: readiness.descriptor.guarantees,
        harnessKey: readiness.harnessKey,
        actorName: run.actor.name,
      });
    });
    return {
      run,
      teamRuleHolds,
      target,
      readyTarget,
      waiting,
      harness,
      connectors,
      memberPolicy,
      policy,
      policyRefusal,
    };
  }

  // The run's template, the words of its owner's harness filled in, and what of it the run records.
  private async templateOf(run: PlannableRun): Promise<PromptTemplate> {
    const effective = await this.prompts.templateOf(run.owner, run.actor.type);
    return {
      text: await this.withHarnessWords(run.owner, effective.text),
      prompt: {
        versionId: effective.versionId,
        coreRevision: effective.coreRevision,
        defaultInstructionsRevision: effective.defaultInstructionsRevision,
      },
    };
  }

  // The words of the harness the run's owner runs on, filled in the prompt before its target's
  // variables ({{harnessRulesFiles}}): the prompts name no harness. A run on no harness is blocked
  // by its readiness before what its prompt misses is read.
  private async withHarnessWords(owner: OwnerRef, template: string): Promise<string> {
    const descriptor = await this.harnesses.selectedDescriptor(owner);
    return this.renderer.render({
      template,
      variables: { harnessRulesFiles: descriptor?.rulesFiles ?? '' },
    }).text;
  }
}
