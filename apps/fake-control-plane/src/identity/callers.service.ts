import type { IncomingHttpHeaders } from 'node:http';
import { HeadersUtils } from '../common/utils/headers.utils';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { PairedRunner } from '../runner/runner.interface';
import type { PairedRunnersStore } from '../runner/paired-runners.store';
import type { AcmeWorld } from '../world/acme-world';
import type { PersonInTenant } from '../world/world.interface';
import { RUNNER_NOT_PAIRED_RULE, RUNNER_TOKEN_RULES } from './identity.constants';
import type { SignInsService } from './sign-ins.service';

// Who calls a route: the person signed in, in the tenant the request names — on a route of the
// person's, which names none, their organization —, refused NOT_SIGNED_IN or TENANT_NOT_FOUND; or
// the paired Runner whose bearer it carries, refused RUNNER_REVOKED or RUNNER_NOT_PAIRED
// (RUNNER_TOKEN_RULES), as the Runner reads them (RunnerConnectionService) and forgets its token.
export class CallersService {
  constructor(
    private readonly world: AcmeWorld,
    private readonly signIns: SignInsService,
    private readonly runners: PairedRunnersStore,
    private readonly headers: HeadersUtils,
  ) {}

  person(headers: IncomingHttpHeaders, tenantId: string | null): PersonInTenant {
    const user = this.signIns.userOf(headers);
    const tenant =
      tenantId === null ? this.world.defaultTenantOf(user.id) : this.world.tenant(tenantId);
    return { user, tenant, member: this.world.memberIn(user.id, tenant.id) };
  }

  runner(headers: IncomingHttpHeaders): PairedRunner {
    const token = this.headers.tokensOf(headers).bearer ?? '';
    const runner = this.runners.byToken(token);
    const facts = { revoked: this.runners.isRevoked(token), paired: runner !== undefined };
    const broken = RUNNER_TOKEN_RULES.find((rule) => !rule.holds(facts));
    if (broken !== undefined || runner === undefined) {
      const refusal = broken ?? RUNNER_NOT_PAIRED_RULE;
      throw new FakeRefusal(STATUS.unauthenticated, refusal.code, refusal.message);
    }
    return runner;
  }
}
