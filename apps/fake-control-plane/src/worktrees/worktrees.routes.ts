import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { worktreeIdSchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';
import type { ParamsUtils } from '../common/utils/params.utils';
import type { RowsUtils } from '../common/utils/rows.utils';
import { STATUS } from '../http/http.constants';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { RunnerAsksUtils } from '../runner-reports/utils/runner-asks.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { WorktreesBuilders } from './worktrees.builders';
import { WORKTREE_NOT_LISTED } from './worktrees.constants';
import type { WorktreesState } from './worktrees.interface';

// Settings › Runner, the worktrees of the person's Runner (D84): as it listed them last,
// listed again or one deleted by the Runner, each answered on its own — the page reads the listing
// again until the answer is not awaited.
export class WorktreesRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<WorktreesState>,
    private readonly builders: WorktreesBuilders,
    private readonly rows: RowsUtils,
    private readonly params: ParamsUtils,
    private readonly asks: RunnerAsksUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/worktrees',
        { caller: 'person' },
        (call) => this.stateOf(call).view,
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/worktrees/refresh',
        { caller: 'person', status: STATUS.accepted },
        (call) => {
          this.asks.ask(call.person(), RUNNER_EVENTS.worktrees);
          const state = this.stateOf(call);
          state.view = this.builders.answering(state.view, 'waiting');
        },
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/worktrees/:id',
        { caller: 'person', status: STATUS.accepted },
        (call) => {
          const id = this.params.parsed(worktreeIdSchema, call.param('id'));
          const state = this.stateOf(call);
          this.rows.found(state.view.worktrees, id, WORKTREE_NOT_LISTED);
          this.asks.askToRemove(call.person(), id);
          state.view = this.builders.removing(state.view, id);
        },
      ),
    ];
  }

  // The person's worktrees, the same in every tenant of theirs: their Runner's, which lists them
  // all.
  private stateOf(call: FakeCall<object, object>): WorktreesState {
    return this.store.of(this.world.machineTenantOf(call.person().user.id));
  }
}
