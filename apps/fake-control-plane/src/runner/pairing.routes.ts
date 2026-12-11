import {
  pairingCodeParamsSchema,
  pairRunnerBodySchema,
} from '@tillerly/contracts/runners/runners.validators';
import {
  claimPairingBodySchema,
  pairingClaimAnswerSchema,
  pairingRequestAnswerSchema,
  requestPairingBodySchema,
} from '@tillerly/runner/protocol/runners/runners.validators';
import type { HeadersUtils } from '../common/utils/headers.utils';
import type { ParamsUtils } from '../common/utils/params.utils';
import { STATUS } from '../http/http.constants';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { PairingsService } from './pairings.service';

// A person's pairing (D75): the Runner asks and claims before it has a token; the person
// sees which Runner asks with a code, approves it, sees their Runner and revokes it.
export class PairingRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly pairings: PairingsService,
    private readonly headers: HeadersUtils,
    private readonly params: ParamsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.json(
        'POST /api/runner/pairings',
        pairingRequestAnswerSchema,
        { caller: 'anyone', body: requestPairingBodySchema },
        (call) => this.pairings.request(call.body.name),
      ),
      this.define.json(
        'POST /api/runner/pairings/claim',
        pairingClaimAnswerSchema,
        { caller: 'anyone', body: claimPairingBodySchema, status: STATUS.ok },
        (call) => this.pairings.claim(call.body.secret),
      ),
      this.define.answered('GET /api/runners/mine', { caller: 'person' }, (call) =>
        this.pairings.mineOf(call.person().user.id, this.headers.ownUrlOf(call.headers)),
      ),
      this.define.answered(
        'PUT /api/runners/mine',
        { caller: 'person', body: pairRunnerBodySchema },
        (call) =>
          this.pairings.approve({
            userId: call.person().user.id,
            code: call.body.code,
            replace: call.body.replace,
            controlPlaneUrl: this.headers.ownUrlOf(call.headers),
          }),
      ),
      this.define.empty('DELETE /api/runners/mine', { caller: 'person' }, (call) =>
        this.pairings.revoke(call.person().user.id),
      ),
      this.define.answered('GET /api/runners/pairings/:code', { caller: 'person' }, (call) =>
        this.pairings.pairingOf(
          this.params.parsed(pairingCodeParamsSchema.shape.code, call.param('code')),
        ),
      ),
    ];
  }
}
