import { Injectable } from '@nestjs/common';
import { ENTITLEMENT_GIVER } from '../entitlements/entitlements.constants';
import { EntitlementsService } from '../entitlements/entitlements.service';
import type { EntitlementGiver } from '../entitlements/entitlements.types';
import { Transactions } from '../prisma/transactions';
import { TenantsService } from '../tenants/tenants.service';
import type { DeveloperInput, LocalPerson, NewUser } from '../users/users.interface';
import { UsersService } from '../users/users.service';
import type { BornPerson } from './people.interface';
import type { PersonGiver } from './people.types';

// Where a person is born (D199): their user, their entitlement and their own tenant — its member
// and its settings —, in a unit of work of its own, a part of the caller's when one is open (a
// registration's code, an invitation's join), so that PostgreSQL finds every user with their tenant
// at commit (users_have_a_personal_tenant). An email that has a user already makes nobody: null,
// nothing written, and the caller refuses in its own words. What follows the commit — the start's
// defaults, a sign-in — is the caller's.
@Injectable()
export class PeopleService {
  constructor(
    private readonly users: UsersService,
    private readonly entitlements: EntitlementsService,
    private readonly tenants: TenantsService,
    private readonly transactions: Transactions,
  ) {}

  // A person who registers or joins an invitation, with the password they chose, hashed before.
  async make(user: NewUser, givenBy: PersonGiver): Promise<BornPerson | null> {
    return this.transactions.run(async () => this.bornOf(await this.users.create(user), givenBy));
  }

  // The person of this machine (D185), made by its first local sign-in: `local`.
  async makeLocal(person: LocalPerson): Promise<BornPerson | null> {
    return this.transactions.run(async () =>
      this.bornOf(await this.users.createLocalPerson(person), ENTITLEMENT_GIVER.first_start),
    );
  }

  // The development seed's person (D33), made at the first start that finds none; a later start
  // leaves them as they are.
  async ensureDeveloper(developer: DeveloperInput): Promise<void> {
    await this.transactions.run(async () => {
      await this.users.ensureDeveloper(developer);
      await this.entitlements.give(developer.id, ENTITLEMENT_GIVER.development_seed);
      await this.tenants.ensurePersonal(developer.id);
    });
  }

  // A user just made becomes a person; an email taken made no user, and nobody is born.
  private async bornOf(
    userId: string | null,
    givenBy: EntitlementGiver,
  ): Promise<BornPerson | null> {
    return userId === null ? null : this.born(userId, givenBy);
  }

  private async born(userId: string, givenBy: EntitlementGiver): Promise<BornPerson> {
    await this.entitlements.give(userId, givenBy);
    return { userId, owner: await this.tenants.makePersonal(userId) };
  }
}
