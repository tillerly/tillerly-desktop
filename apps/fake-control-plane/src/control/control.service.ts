import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { SessionStarter } from '../sessions/session-starter.port';
import type { StartedSession } from '../sessions/sessions.types';
import type { AcmeWorld } from '../world/acme-world';
import { EXAMPLE_PROJECT_IDS, NO_SUCH_PERSON, NOT_AN_EXAMPLE_PROJECT } from './control.constants';
import type { ControlJobBody } from './control.types';

// What the fake's control does (D172): a session started for a person of the world, in their
// organization (else their own tenant), as the dashboard starts one — its job sent to their Runner
// when it is connected, at its hello else; on one of the example's projects, or on none.
export class ControlService {
  constructor(
    private readonly world: AcmeWorld,
    private readonly sessions: SessionStarter,
  ) {}

  startJob(body: ControlJobBody): StartedSession {
    if (body.projectId !== null && !EXAMPLE_PROJECT_IDS.has(body.projectId)) {
      throw new FakeRefusal(
        STATUS.rejected,
        NOT_AN_EXAMPLE_PROJECT.code,
        NOT_AN_EXAMPLE_PROJECT.message,
      );
    }
    const user = this.world.userByEmail(body.email);
    if (user === undefined) {
      throw new FakeRefusal(STATUS.notFound, NO_SUCH_PERSON.code, NO_SUCH_PERSON.message);
    }
    const tenant = this.world.defaultTenantOf(user.id);
    return this.sessions.start({
      asker: { user, tenant, member: this.world.memberIn(user.id, tenant.id) },
      actorType: body.actorType,
      projectId: body.projectId,
      planId: body.planId,
      ticketKey: body.ticketKey,
      prompt: body.prompt,
      harnessKey: body.harnessKey,
    });
  }
}
