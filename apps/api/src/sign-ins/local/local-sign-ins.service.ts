import { Inject, Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { APP_CONFIG } from '../../config/app-config';
import type { AppConfig } from '../../config/config.interface';
import { LocalInstanceUtils } from '../../config/utils/local-instance.utils';
import { ConnectorsService } from '../../connectors/connectors.service';
import { ENTITLEMENT_GIVER } from '../../entitlements/entitlements.constants';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { Transactions } from '../../prisma/transactions';
import { AuthFailuresService } from '../../rate-limit/auth-failures.service';
import { FAILURE_KINDS } from '../../rate-limit/rate-limit.constants';
import { ClientAddressUtils } from '../../rate-limit/utils/client-address.utils';
import { TenantsService } from '../../tenants/tenants.service';
import { UsersService } from '../../users/users.service';
import type { IssuedSignIn } from '../sign-ins.interface';
import { SignInsService } from '../sign-ins.service';
import type { SignInClient } from '../sign-ins.types';
import { LocalPersonTaken, LocalSignInNotFound } from './local-sign-ins.errors';
import type { LocalSignInBody } from './local-sign-ins.types';
import { LocalPersonUtils } from './utils/local-person.utils';
import { LocalSecretUtils } from './utils/local-secret.utils';

// The sign-in with no password on a person's machine (D185): the application's main process
// presents the local secret it read from the keychain, and the person is signed in as Tillerly
// Desktop's sign-in of today (D175) — its token in Tillerly-Sign-In-Token. On a hosted API, which has
// no local secret, there is no such route. A wrong secret counts against the address, as a wrong
// password does. The first call makes the person — the system's user —, their own tenant and the
// entitlement `local`, in one transaction; every later one signs that person in again.
@Injectable()
export class LocalSignInsService {
  constructor(
    private readonly instance: LocalInstanceUtils,
    private readonly secrets: LocalSecretUtils,
    private readonly people: LocalPersonUtils,
    private readonly failures: AuthFailuresService,
    private readonly clients: ClientAddressUtils,
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    private readonly entitlements: EntitlementsService,
    private readonly connectors: ConnectorsService,
    private readonly signIns: SignInsService,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async signIn(
    body: LocalSignInBody,
    address: string,
    client: SignInClient,
  ): Promise<IssuedSignIn> {
    const localSecret = assertFound(this.instance.secret(), () => new LocalSignInNotFound());
    await this.failures.guarding(
      [
        {
          key: this.clients.failureKeyOfAddress(address, FAILURE_KINDS.localSecret),
          strictness: 'standard',
        },
      ],
      async () =>
        assertNoRefusal(this.secrets.refusalOf(body.secret, localSecret, this.config.tokenKey)),
    );
    return this.signIns.begin(await this.person(), client);
  }

  // The person of this machine: the one who holds `local`, made by the first call.
  private async person(): Promise<string> {
    return (await this.entitlements.localPerson()) ?? this.made();
  }

  // The person, their own tenant and `local`, together (PostgreSQL finds the tenant at commit);
  // then what the start gives every member. Two first calls at once make one person: the second's
  // user collides on the email, or its `local` on user_entitlements_one_local_person, and its unit of
  // work is undone.
  private async made(): Promise<string> {
    const person = this.people.person();
    const { userId, owner } = await this.transactions.run(async () => {
      const created = assertFound(
        await this.users.createLocalPerson(person),
        () => new LocalPersonTaken(),
      );
      await this.entitlements.give(created, ENTITLEMENT_GIVER.first_start);
      return { userId: created, owner: await this.tenants.makePersonal(created) };
    });
    await this.connectors.welcome([owner]);
    return userId;
  }
}
