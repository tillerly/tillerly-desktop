import { Module } from '@nestjs/common';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { MailerModule } from '../mailer/mailer.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { TenantsModule } from '../tenants/tenants.module';
import { UsersModule } from '../users/users.module';
import { PrismaRegistrationRepository } from './prisma/prisma-registration.repository';
import { RegistrationMapper } from './registration.mapper';
import { RegistrationRepository } from './registration.repository';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

// The registrations (D174): the one module that writes registrations. The connectors are
// global (ConnectorsModule.forPlugins).
@Module({
  imports: [UsersModule, TenantsModule, SignInsModule, MailerModule, EntitlementsModule],
  controllers: [RegistrationsController],
  providers: [
    RegistrationsService,
    RegistrationMapper,
    { provide: RegistrationRepository, useClass: PrismaRegistrationRepository },
  ],
})
export class RegistrationsModule {}
