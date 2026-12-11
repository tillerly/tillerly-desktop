import type {
  AnswerPermissionRequestBody,
  PermissionRequestView,
  PermissionRequestsQuery,
} from '@tillerly/contracts/permission-requests/permission-requests.types';
import type { PermissionAsked } from '@tillerly/runner/protocol/policies/policies.types';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { ListFilter } from '../common/utils/filters.types';
import type { FiltersUtils } from '../common/utils/filters.utils';
import type { RunnerEvents } from '../runner/runner-events.port';
import type { RunsService } from '../runs/runs.service';
import type { PairedRunner } from '../runner/runner.interface';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { PersonInTenant } from '../world/world.interface';
import type { PermissionRequestsBuilders } from './permission-requests.builders';
import { PERMISSION_REQUEST_NOT_FOUND, STATUS_OF_ANSWER } from './permission-requests.constants';
import type {
  FakePermissionRequest,
  PermissionRequestsState,
} from './permission-requests.interface';
import { FakeRefusal } from '../http/http.errors';
import { STATUS } from '../http/http.constants';

// Permission requests in memory (D154, D172): asked by a Runner for a run of its person's, listed for
// that person, answered — the answer pushed on the person's Runner's stream at once, as the API does
// —, with the schemas' rules alone: a request answered may be answered again.
export class PermissionRequestsService {
  // Each filter a query of the list may name; one not named lets every request pass.
  private readonly filters: readonly ListFilter<PermissionRequestView, PermissionRequestsQuery>[] =
    [
      (view, query) => this.lists.matches(query.status, view.status),
      (view, query) => this.lists.matches(query.runId, view.runId),
    ];

  constructor(
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<PermissionRequestsState>,
    private readonly builders: PermissionRequestsBuilders,
    private readonly runnerEvents: RunnerEvents,
    private readonly runs: RunsService,
    private readonly lists: FiltersUtils,
  ) {}

  // The person's requests, of the status or the run the query names, oldest first.
  list(asker: PersonInTenant, query: PermissionRequestsQuery): PermissionRequestView[] {
    return this.store
      .of(asker.tenant.id)
      .requests.filter((request) => request.userId === asker.user.id)
      .map((request) => request.view)
      .filter((view) => this.lists.passes(this.filters, view, query))
      .sort((first, second) => first.askedAt.localeCompare(second.askedAt));
  }

  answer(
    asker: PersonInTenant,
    id: string,
    body: AnswerPermissionRequestBody,
  ): PermissionRequestView {
    const request = this.request(asker, id);
    request.view.status = STATUS_OF_ANSWER[body.answer];
    request.view.answer = body.answer;
    request.view.answeredAt = this.world.now();
    this.runnerEvents.push(asker.user.id, {
      type: RUNNER_EVENTS.permissionAnswered,
      data: { runId: request.view.runId, requestId: request.view.id, answer: body.answer },
    });
    return request.view;
  }

  // POST /api/runner/runs/:id/permission-requests: kept once by its id, in the tenant of its run — a
  // run of the Runner's person, else refused 404 as every report of a run is (RUN_NOT_FOUND).
  asked(runner: PairedRunner, runId: string, asked: PermissionAsked): void {
    const located = this.runs.located(runner.userId, runId);
    const state = this.store.of(located.tenantId);
    const known = state.requests.some((request) => request.view.id === asked.id);
    state.requests = known
      ? state.requests
      : state.requests.concat(
          this.builders.askedOf(runner.userId, located.run.detail, asked, this.world.now()),
        );
  }

  private request(asker: PersonInTenant, id: string): FakePermissionRequest {
    const request = this.store
      .of(asker.tenant.id)
      .requests.find((kept) => kept.userId === asker.user.id && kept.view.id === id);
    if (request === undefined) {
      throw new FakeRefusal(STATUS.notFound, PERMISSION_REQUEST_NOT_FOUND, `${id} not found`);
    }
    return request;
  }
}
