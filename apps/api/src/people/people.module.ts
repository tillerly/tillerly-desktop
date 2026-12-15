import { Module } from '@nestjs/common';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { TenantsModule } from '../tenants/tenants.module';
import { UsersModule } from '../users/users.module';
import { PeopleService } from './people.service';

// Where a person is born (D199), over the families that keep their tables: the users, the
// entitlements and the tenants. Imported by the registrations, the invitations, the sign-ins (the
// first local sign-in) and the tenancy (the development seed).
@Module({
  imports: [UsersModule, EntitlementsModule, TenantsModule],
  providers: [PeopleService],
  exports: [PeopleService],
})
export class PeopleModule {}
