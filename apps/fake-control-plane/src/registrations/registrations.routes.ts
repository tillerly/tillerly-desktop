import {
  registrationBodySchema,
  verifyRegistrationBodySchema,
} from '@tillerly/contracts/registrations/registrations.validators';
import type { VerifyRegistrationBody } from '@tillerly/contracts/registrations/registrations.types';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { SignInsService } from '../identity/sign-ins.service';
import { EXAMPLE_ONE_TIME_CODE } from '../people/people.constants';
import type { AcmeWorld } from '../world/acme-world';
import { MEMBER_ID_PREFIX, USER_ID_PREFIX } from '../world/world.constants';
import type { PendingRegistration, Registered } from './registrations.interface';
import { REGISTRATION_REFUSED, TENANT_ID_PREFIX } from './registrations.constants';
import type { RegistrationsStore } from './registrations.store';

// A person registers (D174): 202 whatever the email, the code "sent" to it — the fake sends no
// mail: EXAMPLE_ONE_TIME_CODE —; verified with that code and the same password, the person, their own
// tenant and their member of it are made, and a sign-in begun.
export class RegistrationsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly signIns: SignInsService,
    private readonly registrations: RegistrationsStore,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.empty(
        'POST /api/registrations',
        { caller: 'anyone', body: registrationBodySchema, status: STATUS.accepted },
        (call) => {
          this.registrations.ask({
            email: call.body.email,
            name: call.body.name,
            password: call.body.password,
            code: EXAMPLE_ONE_TIME_CODE,
          });
        },
      ),
      this.define.answered(
        'POST /api/registrations/verify',
        { caller: 'anyone', body: verifyRegistrationBodySchema, status: STATUS.ok },
        (call) => {
          const registered = this.registered(this.verified(call.body));
          this.signIns.beginOn(call, registered.userId);
          return { tenantId: registered.tenantId };
        },
      ),
    ];
  }

  private verified(body: VerifyRegistrationBody): PendingRegistration {
    const registration = this.registrations.pendingOf(body.email);
    const holds =
      registration?.code === body.code &&
      registration.password === body.password &&
      this.world.userByEmail(body.email) === undefined;
    if (!holds) {
      throw new FakeRefusal(
        STATUS.rejected,
        REGISTRATION_REFUSED.code,
        REGISTRATION_REFUSED.message,
      );
    }
    this.registrations.close(body.email);
    return registration;
  }

  // The person, their own tenant and their member of it.
  private registered(registration: PendingRegistration): Registered {
    const userId = this.world.nextId(USER_ID_PREFIX);
    const tenantId = this.world.nextId(TENANT_ID_PREFIX);
    this.world.addUser({
      id: userId,
      name: registration.name,
      email: registration.email,
      password: registration.password,
    });
    this.world.addTenant({ id: tenantId, kind: 'personal', name: null });
    this.world.addMember({
      id: this.world.nextId(MEMBER_ID_PREFIX),
      userId,
      tenantId,
      role: null,
    });
    return { userId, tenantId };
  }
}
