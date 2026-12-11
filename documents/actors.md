# Actors

> **Owns** the actors: what each agent is — one definition per actor (`ActorDefinition`, `actors/definitions/<actor>.actor.ts`) in the explicit list `ACTOR_DEFINITIONS`, from which every per-actor table is derived — (its profile, the code's: name, description, timeout, policy), how many resolvers run — each member's own (the tickets they work at once, D58), up to their organization's limit, which an organization admin sets (D41, D72) —, what each agent may do in each role of a project (`ROLE_ACCESS`), and the field of Settings › Harness that sets the resolvers (there is no Agents page and no slot page).
> **Depends on** [runs](runs.md), [prompts-and-permissions](prompts-and-permissions.md), [harness](harness.md), [workspace](workspace.md), [configuration-and-bootstrap](configuration-and-bootstrap.md), [server-state](server-state.md), [design-system](design-system.md), [tenancy](tenancy.md).
> **Depended on by** [prompts-and-permissions](prompts-and-permissions.md), [delivery](delivery.md).

An [Actor](../CONTEXT.md#agent-runtime) is a kind of agent — **Triage**, **Resolver**, **Planner**, **Publisher** — with its prompt, policy, model and timeout, and its access to each role of the projects it works on; a **Slot** is one instance of it: the triage, resolver 1 … resolver N, and slot 1 of the planner and of the publisher, whose sessions are keyed by plan. The actors are the agents — all of them, the planner and the publisher included: each takes a prompt and runs as a session. They belong to **Agent Runtime**, whose code column of [Bounded contexts](../CONTEXT.md#bounded-contexts) lists `actors/` (the [decision](../CONTEXT.md#decisions) "Actors are the agents, and belong to the Agent Runtime"); the module reads and writes the actors' tables (`actors`, `actors_configurations`), writes a member's own resolvers through `SettingsService` (which owns `members_settings`), and reads from the runs only the member's sessions on the resolvers a lowering turns off (`busySlotsTurnedOff`). What is left of it on the dashboard is on Settings › Harness (the [Dashboard](../CONTEXT.md#dashboard) table's row of Settings › Connectors and Settings › Harness).

## On the dashboard

There is no Agents page and no slot page: the agents are the code's. The `actors` feature of the web ([`index.ts`](../apps/web/src/features/actors/index.ts): `actorKeys`, `useActors`, `useUpdateActor`, `useUpdateResolverSlots`, `TicketsAtOnceRow`, `ResolverLimitRow`) is a row of Settings › Harness ([harness](harness.md)) and a card of Settings › Organization ([teams](teams.md#settings--organization)):

- **Tickets worked at once** ([`TicketsAtOnceRow`](../apps/web/src/features/actors/components/TicketsAtOnceRow.tsx), D58): the member's own resolvers, a setting row of Settings › Harness with a `Stepper` ([design-system](design-system.md)) of `MIN_SLOTS` (1) to their organization's limit, its pips the limit, showing the resolver actor's `slots` (`GET /api/actors`, read on mount and after a write, not polled), "How many resolvers run on your Runner, one ticket each. Your organization allows up to 3." and under it "Resolver 1 to Resolver 2. A ticket stays on its resolver." One more is sent at once (`PUT /api/actors/:id/slots { slots }`, `slotsBody`, [`form.ts`](../apps/web/src/features/actors/form.ts)); one fewer asks first ([`PendingConfirmDialog`](../packages/ui/src/molecules/PendingConfirmDialog.tsx), a molecule, Settings › Organization reading it too; `resolverLoweringOf`): "Lower your resolvers to N?", "The tickets of your resolver 3 wait until you raise it again.", **Lower to N** or **Cancel** (nothing sent). A refusal (`RESOLVERS_BUSY`) is said under the stepper. A member who never chose works the limit (`ResolverSlotsUtils.slotsOf`): raising the limit raises them.
- **Most tickets a member works at once** (D72, on Settings › Organization: [`ResolverLimitRow`](../apps/web/src/features/actors/components/ResolverLimitRow.tsx)), for an organization admin only (`useIsOrganizationAdmin`, from `GET /api/me`, [teams](teams.md)): a setting row, **Tickets worked at once**, "Each member chooses how many tickets they work at once, on Settings › Harness, up to this limit.", with a `Stepper` of 1 to `MAX_RESOLVERS` (the protocol's bound), the actor's `instances` — **Lower the limit**, **Raise the limit**, "Up to N tickets per member." under it. Raising it is sent at once (`PATCH /api/actors/:id/configuration { instances }`, `instancesBody`); lowering it asks first: "Lower the limit to N?", "Members working more than N tickets at once are brought down to N. The tickets of their resolvers turned off wait until they raise them again; a session already running finishes." A member who is no admin sees no row. A refusal is said under the stepper.
- A lowering asks first through one hook, [`useLoweringConfirm`](../apps/web/src/features/actors/use-lowering-confirm.ts) (more sent at once, fewer waiting for the dialog's answer), which both steppers read: [`TicketsAtOnceRow`](../apps/web/src/features/actors/components/TicketsAtOnceRow.tsx)'s and [`ResolverLimitRow`](../apps/web/src/features/actors/components/ResolverLimitRow.tsx)'s (the limit, its refusal, its confirmation). `useUpdateResolverSlots` and `useUpdateActor` invalidate `actorKeys.all`, `runKeys.all`, `deliveryKeys.all`, `overviewKeys.all`: the sessions of a resolver turned off wait with their reason.

A session names its resolver ("Resolver 2") on Work and on its page, without a link: there is no slot page any more.

## The API

**The agents are the code's**: their prompts are the files of `apps/api/prompts` ([prompts-and-permissions](prompts-and-permissions.md)), their policies and timeouts are their definitions' profiles (`ACTOR_PROFILES`, [`actor-definitions.constants.ts`](../apps/api/src/actors/actor-definitions.constants.ts), below), and every agent runs on the selected harness with its model ([harness](harness.md)). What is set is how many resolvers run: each member's **tickets worked at once** (D58), up to their organization's limit (D72). `actors_configurations` holds nothing else: no harness, model, timeout, edited prompt, permission or connector key is stored for an actor.

| Endpoint | What it does | Body / params | Answers | Refusals |
| --- | --- | --- | --- | --- |
| `GET /api/actors` | Every actor, with the member's organization's limit and the member's own number | — | `ActorView[]`, ordered planner, publisher, triage, resolver (`ACTOR_ORDER`) | — |
| `PATCH /api/actors/:id/configuration` | `@OrganizationAdmin()` (D41): sets the organization's limit (`actors_configurations`, upserted by `(actor_id, organization_id)`), the members above it brought down to it in the same transaction (D72, below); never refused for a session | `updateActorConfigurationBodySchema`: `instances`: int 1..5 (`MAX_RESOLVERS`), required | `ActorView` | `403 NOT_AN_ORGANIZATION_ADMIN` "Only an admin of the organization changes this." (before the body is read, [tenancy](tenancy.md)); `400 REQUEST_REJECTED`; `404 ACTOR_NOT_FOUND` "Actor <id> not found"; `400 SINGLE_INSTANCE_ACTOR` "The <actor, lower case> runs as a single instance" (other than 1 for an actor that is not the resolver) |
| `PUT /api/actors/:id/slots` | Any member (D58): their own resolvers (`members_settings.resolver_slots`, written through `SettingsService`, [workspace](workspace.md#workspace-settings)) | `updateResolverSlotsBodySchema`: `slots`: int 1..5, required | `ActorView` | `400 REQUEST_REJECTED`; `404 ACTOR_NOT_FOUND`; `400 SINGLE_INSTANCE_ACTOR` (not the resolver); `400 RESOLVERS_ABOVE_MAXIMUM` "The organization allows <n> at most: ask an admin of it to raise it"; `409 RESOLVERS_BUSY` "Your resolver <n> still has a session queued or running: lower your resolvers once it ends" |

The codes are those of [`actors.errors.ts`](../apps/api/src/actors/actors.errors.ts). Each is given to `assertFound` or `assertAffected` as a function, `() => new X()`, built only when it is thrown (D122). There is no slot endpoint and no prompt reset.

`ActorView` ([`actors.validators.ts`](../apps/api/src/actors/actors.validators.ts), a schema, D177, built by `ActorMapper.toView` in [`actor.mapper.ts`](../apps/api/src/actors/actor.mapper.ts)): `id`, `type`, `name`, `description`, `instances` — the organization's limit for the resolver, 1 for the others (`ActorRulesUtils.instancesOf`; the actor's own `ACTOR_PROFILES[type].instances` for an organization that set none, `ActorMapper.toRecord`) — and `slots`, the member's own number, at most `instances` (`ActorRulesUtils.slotsOf`). Who may change the limit is not the view's: the dashboard reads the role from `GET /api/me` (D52).

**A member's resolvers, up to the organization's limit** (D58, D72): the limit is `actors_configurations.instances`, unique `(actor_id, organization_id)`; the actors themselves are the code's and global. A member's own number is `members_settings.resolver_slots`, **null being as many as the organization allows** — every member starts with the organization's number, as D72 asks, a member who joins later too, with no row to write. What runs for a member is `min(own ?? limit, limit)`, stated once in `ResolverSlotsUtils.slotsOf` ([`resolver-slots.utils.ts`](../apps/api/src/actors/utils/resolver-slots.utils.ts), exported by `ActorsModule`) and read twice: by `ActorRulesUtils.slotsOf` for the view, and by `PlannableRunMapper.toActor` for the run queue and the planner ([runs](runs.md)), which read the run's owner's. A slot is a place on that member's Runner: two members' resolver 1 run at once.

**An actor chooses no connector**: its sessions reach the connectors of the projects they work on, with the tools of its access to each role — its definition's `roleAccess`, below. The shared [`actors.constants.ts`](../apps/runner/src/protocol/actors/actors.constants.ts) keeps only `MAX_RESOLVERS`, which the job's schemas and the Runner's checkout read too (no branch prefix, D136).

### The actors' definitions

Everything the code knows of one actor is in **its own file**, `apps/api/src/actors/definitions/<actor>.actor.ts` — [`triage.actor.ts`](../apps/api/src/actors/definitions/triage.actor.ts), [`resolver.actor.ts`](../apps/api/src/actors/definitions/resolver.actor.ts), [`planner.actor.ts`](../apps/api/src/actors/definitions/planner.actor.ts), [`publisher.actor.ts`](../apps/api/src/actors/definitions/publisher.actor.ts) — an `ActorDefinition<Type>` ([`actors.interface.ts`](../apps/api/src/actors/actors.interface.ts)), and in **one line** of the explicit list `ACTOR_DEFINITIONS` ([`actor-definitions.ts`](../apps/api/src/actors/actor-definitions.ts)), never discovered — the shape of the connectors' plug-ins (D100). The list's order is the dashboard's (`ACTOR_ORDER`). Every per-actor table of [`actor-definitions.constants.ts`](../apps/api/src/actors/actor-definitions.constants.ts) is **derived** from the list, under the name its readers already imported, and pinned by [`actor-tables.spec.ts`](../apps/api/test/actors/actor-tables.spec.ts), written against the tables as they were before the definitions and kept green since.

- **The closed set stays the enum's.** The Prisma enum `ActorType` and `actorTypeSchema` (with `projectActorTypeSchema`) say which actors exist; the list says what each is. The compiler proves the list total: `EVERY_ACTOR_DEFINED` is typed `EveryActor<the list's types>`, which is `never` when an actor of the enum has no definition, so the module does not compile; each `Record<ActorType, …>` built from the list is total because the list is (a cast says what the proof holds; the test checks each type is listed once). `worksOn` and `sessionTarget` are typed by the actor: an actor of `projectActorTypeSchema` works on a project with a project session, every other on a plan — a definition that says otherwise does not compile.
- **What another module does for an actor, the definition names by a key**, and the owning module keeps its behaviour in a table by that key: `actors/` imports neither `runs/` nor `builder/` nor `mcp/` (no Nest module cycle, `npm run boundaries` unchanged). A new actor whose sessions are of a kind these tables already know adds nothing to them.

| Field of the definition | Derived table (`actor-definitions.constants.ts`, D177) | Read by |
| --- | --- | --- |
| `type`, the list's order | `ACTOR_ORDER` | `ActorsService` (the views' order, `ensureDefaults`) |
| `profile` (name, description, instances, timeout, policy — the planner's naming the git commands of its history, `log`, `show`, `grep`, `ls-files`: the API's choice (D137), the Runner's sandbox writing nothing whatever it names) | `ACTOR_PROFILES`, `ACTOR_NAMES` (the profile's name) | the mappers (the instances an organization did not set), the run planner (the timeout), the session's policy ([prompts-and-permissions](prompts-and-permissions.md#permissions)), `SlotNameUtils` |
| `worksOn` (`project` · `plan`) | `PROJECT_ACTOR_TYPES` | [workspace](workspace.md) (`ProjectMapper`) |
| `slots` (`one` · `per_instance`) | `ACTOR_SLOTS`; `MULTI_INSTANCE_ACTOR` (`actors.constants.ts`) a literal the dashboard reads, held equal to the one `per_instance` by `actor-tables.spec.ts` | `SLOTS_OF` (runs/queue, by `SLOTS_OF_KIND`), `ProjectTargetRulesUtils` (a turned-off resolver), `ReassignSlotsUtils` (`RUN_SLOT` by kind, [reassign](reassign.md)), `ActorRulesUtils` |
| `roleAccess`, `requiredRoles`, `readsCodeHost` | `ROLE_ACCESS`, `REQUIRED_ROLES`, `CODE_HOST_ACTORS` | `SessionToolsUtils`, `ProjectTargetRulesUtils` ([runs](runs.md)) |
| `workflowTools` | `WORKFLOW_TOOLS` | the session's grants; the registrar of `mcp/tools/<actor>.tools.ts` must register exactly these ([`workflow-tools.spec.ts`](../apps/api/test/mcp/workflow-tools.spec.ts), [workflow-mcp](workflow-mcp.md)) |
| `runnerAccess` (`none` · `every_tool`) | `RUNNER_ACCESS` | `RUNNER_GRANTS` (runs/planning, by `GRANTS_OF_RUNNER_ACCESS`): `none` is still `ask_permission`, which every session has (D154), `every_tool` the worktree's tools beside it |
| `sessionTarget` (`project_errors` · `project_tickets` · `plan_turn` · `plan_publication`) | `SESSION_TARGET_OF` | `SessionReadinessService` (one `SessionTarget` per key, [runs](runs.md#preparation-the-run-planner)) |
| `builderStep` (`plan` · `publish` · `resolve` · `none`) | `BUILDER_STEP_OF` | `BuilderFlowUtils` (its reactions by Step, [builder](builder.md)) |
| `prompt` | `ACTOR_PROMPTS` | `PromptTemplatesService.promptOf` (`apps/api/prompts/<prompt>/`, its `core.md` and its `instructions.md`) |

```mermaid
classDiagram
  direction LR
  class ActorDefinition~Type~ {
    type: Type
    profile: ActorProfile
    worksOn: project | plan
    slots: one | per_instance
    roleAccess: RoleAccess
    requiredRoles: ConnectorRole[]
    readsCodeHost: boolean
    workflowTools: string[]
    runnerAccess: none | every_tool
    sessionTarget: SessionTargetKey
    builderStep: ActorBuilderStep
    prompt: string
  }
  class ACTOR_DEFINITIONS {
    PLANNER_ACTOR
    PUBLISHER_ACTOR
    TRIAGE_ACTOR
    RESOLVER_ACTOR
    EVERY_ACTOR_DEFINED: true
  }
  class actor_definitions_constants {
    ACTOR_ORDER · PROJECT_ACTOR_TYPES
    ACTOR_PROFILES · ACTOR_NAMES
    ACTOR_SLOTS
    ROLE_ACCESS · REQUIRED_ROLES · CODE_HOST_ACTORS
    WORKFLOW_TOOLS · RUNNER_ACCESS
    SESSION_TARGET_OF · BUILDER_STEP_OF · ACTOR_PROMPTS
  }
  class runs_planning {
    RUNNER_GRANTS by RunnerAccess
    targets by SessionTargetKey
    sessions by ProjectSessionKey
  }
  class runs_queue {
    SLOTS_OF by ActorSlots
  }
  class reassign {
    RUN_SLOT by ActorSlots
  }
  class builder {
    queuedByStep · startedByStep · finishedByStep
  }
  class mcp {
    registrars by ActorType
  }
  class actors_constants {
    MULTI_INSTANCE_ACTOR: 'resolver'
  }
  ACTOR_DEFINITIONS o-- ActorDefinition~Type~ : one per actor
  actor_definitions_constants ..> ACTOR_DEFINITIONS : derived from
  runs_planning ..> actor_definitions_constants : RUNNER_ACCESS, SESSION_TARGET_OF, ACTOR_PROMPTS
  runs_queue ..> actor_definitions_constants : ACTOR_SLOTS
  reassign ..> actor_definitions_constants : ACTOR_SLOTS
  builder ..> actor_definitions_constants : BUILDER_STEP_OF
  mcp ..> actor_definitions_constants : WORKFLOW_TOOLS (test)
  actors_constants ..> ACTOR_DEFINITIONS : held equal by actor-tables.spec.ts, imports nothing of it (D177)
```

**What a new actor costs.** Without the definitions it would be about 18 edits — the Prisma enum and its migration, `actorTypeSchema`, six tables of `actors.constants.ts`, `RUNNER_GRANTS` and `SLOTS_OF`, the session targets of `SessionReadinessService`, the registrar table of `WorkflowMcpService`, its tools file and `McpModule`, `RUN_SLOT` of `ReassignSlotsUtils`, three tables of `BuilderFlowUtils`, the prompt, the web's tables and words. With them:

1. the Prisma enum, a migration, and `actorTypeSchema` (plus `projectActorTypeSchema` for an actor of projects) — the closed set;
2. its definition, `definitions/<actor>.actor.ts`, and its line in `ACTOR_DEFINITIONS`;
3. its prompt, `apps/api/prompts/<prompt>/` — its Core instructions (`core.md`) and its Default instructions (`instructions.md`);
4. its workflow tools: `mcp/tools/<actor>.tools.ts`, a row of the registrars of `WorkflowMcpService` and a provider of `McpModule` (a test fails when its tools and its definition's differ);
5. only for a new kind of session: a `SessionTargetKey` with its target in runs/planning (and a `ProjectSessionKind` for a project); only for a new Step: an `ActorBuilderStep` with its reactions; the path that queues it (a `RunQueueService` use case);
6. the dashboard's tables over `ActorType` (`AUTHOR_OF_ACTOR`, `STARTS_A_TICKET`, `IS_PLANNER_TURN`) and its words — the compiler names each.

## The rules

- **Only the resolver has several slots** (`MULTI_INSTANCE_ACTOR`). `ActorRulesUtils.instancesRefusal` ([`actor-rules.utils.ts`](../apps/api/src/actors/utils/actor-rules.utils.ts)) answers `SingleInstanceActor` when `instances` is not 1 for another actor; `updateConfiguration` asserts it after the schema; the view forces 1 for the others (`instancesOf`).
- **A member lowering their resolvers** (`ActorRulesUtils.changeOf(current, next)` answers `lowered`, else `kept`, which writes it as it is: `SettingsService.saveResolverSlots`, an upsert). Asking for more than the limit is refused first (`slotsRefusal`, a rule table: the resolver only, at most the limit). The `change` table of `ActorsService` lowers them with **one conditional write** (`SettingsService.lowerResolverSlots` with a `ResolverSlotsChange` `{ actorId, from, to }`: the member's row made first when they have none, then an `updateMany` whose `where` holds that none of **their** sessions is queued or running on a resolver it turns off — above `to`, up to `from`, `member.runs.none`); a colleague's session there does not count, and neither does one waiting on a resolver off already, which waits whatever the member lowers. When it matched nothing, `409 RESOLVERS_BUSY` names the busy ones (`busySlotsTurnedOff(owner, change)`, read on the failure only, `assertAffectedOr`); nothing is written. Read after the refusal, they may have ended meanwhile: the refusal then names none and says to lower again. Once lowered, **nothing moves** (D58: there is no Takeover): the tickets of the resolvers turned off wait, and a session queued on one of them waits with "Resolver 3 of <name> is off: raise the resolvers on Settings › Harness" ([runs](runs.md)).
- **An admin lowering the limit** is never refused (D72): `ActorsService.updateConfiguration` writes it and brings every member of the organization above it down to it (`SettingsService.capResolverSlots`, an `updateMany` of `members_settings`), in one transaction (`Transactions`, D46). A session already running on a resolver turned off finishes; the queued ones wait as above. A member who set none follows the limit up and down; a member brought down stays down when the limit is raised again.
- **The name and the description are the code's**: `ActorRepository.ensure` writes both at every start; no configuration is written at start: an organization's row is made by its admin's first change.

## Where it lives

| File | Role |
| --- | --- |
| [`apps/api/src/actors/actors.module.ts`](../apps/api/src/actors/actors.module.ts) | Wiring; imports Members (the guard and `MemberRolesUtils`); binds `ActorRepository` to its Prisma implementation; exports `ActorsService` and `ResolverSlotsUtils` |
| [`apps/api/src/actors/actors.controller.ts`](../apps/api/src/actors/actors.controller.ts) | `/api/actors` endpoints, `@WithoutTeam()` on the controller (an organization setting, changed from no team too, D51), `ZodValidationPipe` with the actors validators, `@OrganizationAdmin()` on the limit, the member's own resolvers for anyone; no logic |
| [`apps/api/src/actors/actors.service.ts`](../apps/api/src/actors/actors.service.ts) | Views, the organization's limit (with the members brought down, in one transaction), a member's own resolvers (`change` table: lowered, refused while busy, or kept), `ensureDefaults` |
| [`apps/api/src/actors/actors.validators.ts`](../apps/api/src/actors/actors.validators.ts), [`actors.types.ts`](../apps/api/src/actors/actors.types.ts), [`actors.interface.ts`](../apps/api/src/actors/actors.interface.ts), [`actors.errors.ts`](../apps/api/src/actors/actors.errors.ts), [`actors.constants.ts`](../apps/api/src/actors/actors.constants.ts) | The contract: `actorTypeSchema`, `projectActorTypeSchema`, the body and param schemas (`updateActorConfigurationBodySchema`, `updateResolverSlotsBodySchema`, `actorIdParamSchema`), `actorViewSchema` (the view, a schema, D177); `MULTI_INSTANCE_ACTOR`, the literal the dashboard reads, held equal to the definitions' by `actor-tables.spec.ts` (D177); `ActorType`, `ProjectActorType`, `UpdateActorConfigurationBody`, `UpdateResolverSlotsBody`, `SlotsChangeKind`; `ActorView`, `ActorRecord`, `ActorProfile`, `SlotRef`, `InstancesChange`, `SlotsChange`; `ActorNotFound`, `SingleInstanceActor`, `ResolversBusy`, `ResolversAboveMaximum`; `ActorDefinition` and the keys it names (`ActorWorkSubject`, `ActorSlots`, `RunnerAccess`, `SessionTargetKey`, `ProjectSessionKey`, `PlanSessionKey`, `ActorBuilderStep`, `EveryActor`); the tables derived from the definitions: `ACTOR_ORDER`, `PROJECT_ACTOR_TYPES`, `ACTOR_NAMES`, `ACTOR_SLOTS`, `MULTI_INSTANCE_ACTOR`, `ROLE_ACCESS`, `REQUIRED_ROLES`, `CODE_HOST_ACTORS`, `WORKFLOW_TOOLS`, `RUNNER_ACCESS`, `SESSION_TARGET_OF`, `BUILDER_STEP_OF`, `ACTOR_PROMPTS`, `ACTOR_PROFILES` |
| [`apps/api/src/actors/actor-definitions.constants.ts`](../apps/api/src/actors/actor-definitions.constants.ts) | Every per-actor table derived from `ACTOR_DEFINITIONS` (below): the server's, which no contract imports, so that the definitions stay out of `@tillerly/contracts` (D177) |
| [`apps/api/src/actors/actor-definitions.ts`](../apps/api/src/actors/actor-definitions.ts), [`apps/api/src/actors/definitions/`](../apps/api/src/actors/definitions/) | `ACTOR_DEFINITIONS`, the explicit list of the actors in the dashboard's order, and `EVERY_ACTOR_DEFINED`, the compiler's proof that it is total; one `<actor>.actor.ts` per actor (`TRIAGE_ACTOR`, `RESOLVER_ACTOR`, `PLANNER_ACTOR`, `PUBLISHER_ACTOR`) |
| [`apps/runner/src/protocol/actors/actors.validators.ts`](../apps/runner/src/protocol/actors/actors.validators.ts), [`apps/api/test/actors/slot.spec.ts`](../apps/api/test/actors/slot.spec.ts) | `slotSchema` and `slotQuerySchema`: a slot of an actor, 1 to `MAX_RESOLVERS`, one rule for the human's ticket patch, the queries of the tickets, human actions and runs, and the job the Runner takes |
| [`apps/api/src/actors/actor.repository.ts`](../apps/api/src/actors/actor.repository.ts) | `ActorRepository`, the abstract class (DI token) |
| [`apps/api/src/actors/prisma/prisma-actor.repository.ts`](../apps/api/src/actors/prisma/prisma-actor.repository.ts) | Its Prisma implementation: reads by organization, `changeInstances` (an upsert by `(actor_id, organization_id)`, joining the open transaction), `busySlotsTurnedOff` (the member's sessions on the resolvers a lowering turns off, read from the runs), `ensure` (the actor, upserted) |
| [`apps/api/src/actors/actor.mapper.ts`](../apps/api/src/actors/actor.mapper.ts), [`prisma-actor.types.ts`](../apps/api/src/actors/prisma/prisma-actor.types.ts) | `actorSelectOf(tenantId)` and its row type; row → `ActorRecord` (the actor's own instances when the organization set none), record → `ActorView` |
| [`apps/api/src/actors/utils/actor-rules.utils.ts`](../apps/api/src/actors/utils/actor-rules.utils.ts) | The single-instance refusal, the rules of a member's change (`slotRules`), the limit of an actor (`instancesOf`), what runs for a member (`slotsOf`), what a change does (`changeOf`) |
| [`apps/api/src/actors/utils/resolver-slots.utils.ts`](../apps/api/src/actors/utils/resolver-slots.utils.ts) | `ResolverSlotsUtils.slotsOf(maximum, own)`: what runs for a member, the one rule the view and the run queue read |
| [`apps/web/src/features/actors/index.ts`](../apps/web/src/features/actors/index.ts), [`apps/web/src/features/actors/api.ts`](../apps/web/src/features/actors/api.ts), [`apps/web/src/features/actors/keys.ts`](../apps/web/src/features/actors/keys.ts), [`apps/web/src/features/actors/queries.ts`](../apps/web/src/features/actors/queries.ts) | The barrel, the three endpoints, `actorKeys`, `useActors`, `useUpdateActor` and `useUpdateResolverSlots` |
| [`apps/web/src/features/actors/form.ts`](../apps/web/src/features/actors/form.ts) | `MIN_SLOTS` (the least of the member's own and of the limit), `instancesBody`, `slotsBody`, `resolverLoweringOf`; [`use-lowering-confirm.ts`](../apps/web/src/features/actors/use-lowering-confirm.ts) (`useLoweringConfirm`) |
| [`apps/web/src/features/actors/components/`](../apps/web/src/features/actors/components/) | `TicketsAtOnceRow` (the member's own, a row of Settings › Harness), `ResolverLimitRow` (the admin's limit, a row of Settings › Organization), both a `Stepper` whose lowering is asked in the molecule `PendingConfirmDialog`, `test-resolvers.ts` (the actors and the writes the tests read) |
| [`apps/web/src/lib/i18n/en/actors.ts`](../apps/web/src/lib/i18n/en/actors.ts) | The words of the row, the card and their confirmations |
| [`apps/web/src/features/actors/form.test.ts`](../apps/web/src/features/actors/form.test.ts), [`apps/web/src/features/actors/queries.test.ts`](../apps/web/src/features/actors/queries.test.ts), [`TicketsAtOnceRow.test.tsx`](../apps/web/src/features/actors/components/TicketsAtOnceRow.test.tsx), [`ResolverLimitRow.test.tsx`](../apps/web/src/features/actors/components/ResolverLimitRow.test.tsx) | The tests of the two rows and their rules |

What each actor is (name, description, instances it starts with, timeout, policy) is its definition's `profile`, `ACTOR_PROFILES` in [`actor-definitions.constants.ts`](../apps/api/src/actors/actor-definitions.constants.ts) — the resolver's git `{ access: 'own_branches' }`, its tickets' branches with no prefix (D136: which branch a ticket has is the API's to decide, [delivery](delivery.md#the-rules)); `ActorsService.ensureDefaults` creates the actors and writes their name and description when the bootstrap runs ([configuration-and-bootstrap](configuration-and-bootstrap.md)). No summary or derived state of a slot is kept: there is no slot page.

## Gotchas

- **The row is not polled.** `useActors` is read on mount, on focus and after a write: a limit an admin lowers from another dashboard reaches a member's stepper when they come back to the tab, or after their own write.
- **A table of `actor-definitions.constants.ts` is never edited**: it is derived from the definitions, so a change is made in the actor's own file, and [`actor-tables.spec.ts`](../apps/api/test/actors/actor-tables.spec.ts) — which pins every derived table — says what it changed.
- **The definitions' order is the dashboard's** (`ACTOR_ORDER`), so the derived `Record`s list their keys planner, publisher, triage, resolver; nothing reads them in key order.
- **A change of `ACTOR_PROFILES` reaches every installation at its next start**, and its instances every organization that set none: the timeout, the policy, the name and the description are read from the code, never stored.
- **A session running when its resolver is turned off** finishes on it, its token keeping its slot; the next session of that ticket waits until the resolver is on again: nothing moves a ticket to another resolver (D58). **Reassign** ([reassign](reassign.md)) moves it to another member.
- **A member's number above a limit lowered meanwhile** is possible: the limit is read, then the member's number written, so an admin lowering it between the two leaves the member above it. What runs is still at most the limit (`min`, in the view and in the runs), and the admin's next change brings them down.
- **A session queued as the member lowers may land on a resolver it turns off.** The lowering's `where` sees the sessions written before it; the scheduler and **Implement** read the member's number, then queue, so a session queued from the number read just before the lowering lands on a resolver now off. It waits there with its reason, as a follow-up does, and does not refuse a later lowering.

## Against the standards

- **Branching on the actor type in a util** — `ActorRulesUtils.instancesRefusal` and `instancesOf` test `actorType === MULTI_INSTANCE_ACTOR` → a table of what each actor type accepts (`Record<ActorType, …>`), or a body schema per actor type (the `nestjs-backend` skill, `references/architecture.md` §1).
- **A change of a member's resolvers is a table keyed by a decision of a util** — `ActorRulesUtils.changeOf` decides with a ternary on the count → acceptable as one rule of one value; listed so that a second kind of change gets its row.
- **The limit read, then the member's number written** — `updateSlots` reads the limit and refuses above it before the write: the invariant "a member at most the limit" is held by the readers' `min`, not by PostgreSQL (above, Gotchas).
- **Settings forwards** — `SettingsService.resolverSlotsOf`, `saveResolverSlots`, `lowerResolverSlots` and `capResolverSlots` only forward to the repository, so that Actors writes `members_settings` through the module that owns it.
- **Web: a rule in the components, twice** — [`TicketsAtOnceRow.tsx`](../apps/web/src/features/actors/components/TicketsAtOnceRow.tsx) and [`ResolverLimitRow.tsx`](../apps/web/src/features/actors/components/ResolverLimitRow.tsx) each declare a `ResolverOf` that picks the resolver among the actors (`actors.find((actor) => actor.type === MULTI_INSTANCE_ACTOR)`) beside their own component → a selector in a module of the feature, read by both.

## Tests

API: [`actor-tables.spec.ts`](../apps/api/test/actors/actor-tables.spec.ts) (every table derived from the definitions pinned as it was before them — the order, the project actors, the names, the multi-instance actor, the access, the required roles, the code host's readers, the workflow tools (the resolver's ten, without `track_pull_request`, D123, with `ask_questions`, D159, and `list_ci_jobs` and `read_ci_log`, D163), the profiles, `RUNNER_GRANTS`, `SLOTS_OF` —; the list holding every actor of `actorTypeSchema` once, its project actors those of `projectActorTypeSchema`; the slots, session targets, Builder Steps, Runner access and prompts each names, and each prompt's file in `apps/api/prompts`); [`workflow-tools.spec.ts`](../apps/api/test/mcp/workflow-tools.spec.ts) (each actor's workflow server holds exactly its definition's tools); [`actor-rules.spec.ts`](../apps/api/test/actors/actor-rules.spec.ts) (`instancesRefusal`: the resolvers change their number, another actor asked to run as several is refused; `slotsOf`: a member's own number under the limit, the limit when they set none; `changeOf`; `slotsRefusal`: above the limit, or several planners; `ResolversBusy` naming one resolver, several, or none when their sessions ended meanwhile). `ACTOR_PROFILES` is read by [`run-planner.spec.ts`](../apps/api/test/runs/run-planner.spec.ts) (a resolver's timeout and rules, the harness's model), `ROLE_ACCESS` through [`session-tools.spec.ts`](../apps/api/test/runs/session-tools.spec.ts) and `REQUIRED_ROLES` through [`project-target-rules.spec.ts`](../apps/api/test/runs/project-target-rules.spec.ts). [`member-settings.spec.ts`](../apps/api/test/integration/member-settings.spec.ts), on a migrated PostgreSQL database through `ActorsService`, the real repositories and one `PrismaTransactions`: an admin raising the limit gives it to the members who set none, another organization keeping its own; a member setting 2 then 3, a colleague untouched, 4 refused `RESOLVERS_ABOVE_MAXIMUM`; a member's lowering refused `RESOLVERS_BUSY` by their own session on a resolver it turns off, not by a colleague's, and passing once theirs ended; a session waiting on a resolver turned off already neither refusing a further lowering nor named by a refusal; an admin lowering the limit while a session runs on a resolver 3 — never refused, the member above brought down, staying down when it is raised again while a member who set none follows it; PostgreSQL refusing 0 resolvers (the `CHECK` `members_settings_resolver_slots_check`); the guard refusing a member `NOT_AN_ORGANIZATION_ADMIN`; the run repository answering each member their number under their organization's limit, a queued run its owner's with their name, and the least busy resolver counted on the member's own sessions.

Web (Vitest, Testing Library and MSW typed by the contract, [testing](testing.md)):
- [`TicketsAtOnceRow.test.tsx`](../apps/web/src/features/actors/components/TicketsAtOnceRow.test.tsx): a member's own number with its resolvers and the limit said, one up and one down offered; one more sent at once; one fewer asking first, naming the resolver whose tickets wait, nothing sent on **Cancel**; `RESOLVERS_BUSY` said under the stepper. [`ResolverLimitRow.test.tsx`](../apps/web/src/features/actors/components/ResolverLimitRow.test.tsx): an admin's limit of 3 with what it limits, one up and one down offered; one up sent at once, no dialog; one down asked first, saying the members above it are brought down, nothing sent on **Cancel**, **Lower to 2** sending it; a refusal said under the stepper; a member sees no row.
- [`form.test.ts`](../apps/web/src/features/actors/form.test.ts): 1 to `MAX_RESOLVERS`, the two bodies, the resolvers turned off when lowering.
- [`queries.test.ts`](../apps/web/src/features/actors/queries.test.ts), through `invalidatedBy` ([testing](testing.md)): either number saved reads again the agents, the sessions, the tickets and the alerts.
