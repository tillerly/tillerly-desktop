import type {
  HarnessUsageView,
  HarnessView,
  UpdateHarnessConfigurationBody,
} from '@tillerly/contracts/harnesses/harnesses.types';
import {
  updateHarnessConfigurationBodySchema,
  updateModelBodySchema,
} from '@tillerly/contracts/harnesses/harnesses.validators';
import { credentialInputBodySchema } from '@tillerly/contracts/credentials/credentials.validators';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { HarnessRequest } from '@tillerly/runner/protocol/runners/runners.types';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { CredentialsBuilders } from '../credentials/credentials.builders';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { RunnerAsksUtils } from '../runner-reports/utils/runner-asks.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { HarnessesBuilders } from './harnesses.builders';
import {
  ASKED_AGAIN,
  HARNESS_NOT_FOUND,
  MODEL_NOT_FOUND,
  RUNNER_READS,
} from './harnesses.constants';
import type { HarnessesState } from './harnesses.interface';
import type { ConfigurationChange } from './harnesses.types';

// The Harness page (D44, D105): the harnesses, the one the agents run on, its CLI and its
// login, a check and a reading of the plan usage asked of the Runner, its API key saved or removed —
// never shown —, a model on or off.
export class HarnessesRoutes implements RouteGroup {
  // What waits for the Runner's answer once it is asked: the harness's check, or the usage's reading.
  private readonly waiting: Record<HarnessRequest, (call: FakeCall<object, object>) => void> = {
    check: (call) =>
      this.machineChanged(call, (configuration) =>
        this.builders.answering(configuration, 'waiting'),
      ),
    usage: (call) => {
      const usage = this.usageOf(call);
      this.stateOf(call).usages.set(
        usage.harnessId,
        this.builders.usageAnswering(usage, 'waiting'),
      );
    },
  };

  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<HarnessesState>,
    private readonly builders: HarnessesBuilders,
    private readonly credentials: CredentialsBuilders,
    private readonly rows: RowsUtils,
    private readonly asks: RunnerAsksUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/harnesses', { caller: 'person' }, (call) =>
        this.stateOf(call).harnesses.map((harness) => this.asRead(call, harness)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/harnesses/:id/select',
        { caller: 'person' },
        (call) => this.select(call),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/harnesses/:id/configuration',
        { caller: 'person', body: updateHarnessConfigurationBodySchema },
        (call) => {
          const harness = this.harnessOf(call);
          const parts = this.builders.partsOf(harness);
          parts.configuration = this.builders.configured(harness.configuration, call.body);
          this.save(call, this.builders.rebuilt(harness, parts));
          this.machineChanged(call, (configuration) =>
            this.builders.machineConfigured(configuration, call.body),
          );
          this.askedAgain(call, call.body);
          return this.asRead(call, this.harnessOf(call));
        },
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/harnesses/:id/check',
        { caller: 'person', status: STATUS.accepted },
        (call) => {
          // A harness the tenant does not have is refused HARNESS_NOT_FOUND before the Runner is asked.
          this.harnessOf(call);
          this.asks.ask(call.person(), RUNNER_EVENTS.check);
          this.waiting.check(call);
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/harnesses/:id/usage',
        { caller: 'person' },
        (call) => this.usageOf(call),
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/harnesses/:id/usage/refresh',
        { caller: 'person', status: STATUS.accepted },
        (call) => {
          // A harness without its usage is refused HARNESS_NOT_FOUND before the Runner is asked.
          this.usageOf(call);
          this.asks.ask(call.person(), RUNNER_EVENTS.usage);
          this.waiting.usage(call);
        },
      ),
      this.define.answered(
        'PUT /api/tenants/:tenantId/harnesses/:id/credential',
        { caller: 'person', body: credentialInputBodySchema },
        (call) => {
          const harness = this.harnessOf(call);
          const parts = this.builders.partsOf(harness);
          parts.credential = this.credentials.saved(this.world.nextId('credential'), call.body);
          return this.save(call, this.builders.rebuilt(harness, parts));
        },
      ),
      this.define.answered(
        'DELETE /api/tenants/:tenantId/harnesses/:id/credential',
        { caller: 'person' },
        (call) => {
          const harness = this.harnessOf(call);
          const parts = this.builders.partsOf(harness);
          parts.credential = null;
          return this.save(call, this.builders.rebuilt(harness, parts));
        },
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/models/:id',
        { caller: 'person', body: updateModelBodySchema },
        (call) => this.modelSet(call, call.param('id'), call.body.enabled),
      ),
    ];
  }

  // A change of what the person's Runner reads — the CLI, the login — asks it again to check the harness
  // and read the usage, when it is connected, each then waiting for its answer; a change of the default
  // model asks nothing, and a Runner not connected is asked nothing and refuses nothing, as the API
  // does.
  private askedAgain(call: FakeCall<object, object>, body: UpdateHarnessConfigurationBody): void {
    const readByRunner = RUNNER_READS.some((field) => body[field] !== undefined);
    const asked = (readByRunner ? ASKED_AGAIN : []).filter(
      (request) => this.asks.askIfConnected(call.person(), RUNNER_EVENTS[request]) !== null,
    );
    asked.forEach((request) => this.waiting[request](call));
  }

  // The harness chosen is the one the agents run on; the others are not.
  private select(call: FakeCall<object, object>): HarnessView {
    const chosen = this.harnessOf(call);
    const state = this.stateOf(call);
    state.harnesses = state.harnesses.map((harness) => {
      const parts = this.builders.partsOf(harness);
      parts.selected = harness.id === chosen.id;
      return this.builders.rebuilt(harness, parts);
    });
    return this.asRead(call, this.rows.found(state.harnesses, chosen.id, HARNESS_NOT_FOUND));
  }

  // A model of the catalogue on or off: the harness it is of, as it is now.
  private modelSet(call: FakeCall<object, object>, modelId: string, enabled: boolean): HarnessView {
    const harness = this.stateOf(call).harnesses.find((candidate) =>
      candidate.models.some((model) => model.id === modelId),
    );
    if (harness === undefined) {
      throw new FakeRefusal(STATUS.notFound, MODEL_NOT_FOUND, `Model ${modelId} not found`);
    }
    const parts = this.builders.partsOf(harness);
    parts.models = harness.models.map((model) =>
      this.builders.modelToggled(model, modelId, enabled),
    );
    return this.save(call, this.builders.rebuilt(harness, parts));
  }

  private usageOf(call: FakeCall<object, object>): HarnessUsageView {
    const harness = this.harnessOf(call);
    const usage = this.stateOf(call).usages.get(harness.id);
    if (usage === undefined) {
      throw new FakeRefusal(STATUS.notFound, HARNESS_NOT_FOUND, `Harness ${harness.id} not found`);
    }
    return usage;
  }

  private stateOf(call: FakeCall<object, object>): HarnessesState {
    return this.store.of(call.person().tenant.id);
  }

  private harnessOf(call: FakeCall<object, object>): HarnessView {
    return this.rows.found(this.stateOf(call).harnesses, call.param('id'), HARNESS_NOT_FOUND);
  }

  private save(call: FakeCall<object, object>, harness: HarnessView): HarnessView {
    const state = this.stateOf(call);
    state.harnesses = this.rows.replaced(state.harnesses, harness);
    return this.asRead(call, harness);
  }

  // The harnesses where the person's machine facts are kept (AcmeWorld.machineTenantOf, D179).
  private machineStateOf(call: FakeCall<object, object>): HarnessesState {
    return this.store.of(this.world.machineTenantOf(call.person().user.id));
  }

  // A harness of the tenant as the person reads it: its machine part theirs (D179).
  private asRead(call: FakeCall<object, object>, harness: HarnessView): HarnessView {
    const machine = this.rows.found(
      this.machineStateOf(call).harnesses,
      harness.id,
      HARNESS_NOT_FOUND,
    );
    const parts = this.builders.partsOf(harness);
    parts.configuration = this.builders.ofPerson(machine.configuration, harness.configuration);
    return this.builders.rebuilt(harness, parts);
  }

  // The person's machine part of the harness the URL names, changed.
  private machineChanged(call: FakeCall<object, object>, change: ConfigurationChange): void {
    const state = this.machineStateOf(call);
    const harness = this.rows.found(state.harnesses, call.param('id'), HARNESS_NOT_FOUND);
    const parts = this.builders.partsOf(harness);
    parts.configuration = change(harness.configuration);
    state.harnesses = this.rows.replaced(state.harnesses, this.builders.rebuilt(harness, parts));
  }
}
