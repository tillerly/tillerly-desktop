import { Module } from '@nestjs/common';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { MailerModule } from '../mailer/mailer.module';
import { OneTimeCodesModule } from '../one-time-codes/one-time-codes.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { TenantsModule } from '../tenants/tenants.module';
import { UsersModule } from '../users/users.module';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

// The registrations (D174): their codes are the one-time codes' (D189). The connectors are global
// (ConnectorsModule.forPlugins).
@Module({
  imports: [
    OneTimeCodesModule,
    UsersModule,
    TenantsModule,
    SignInsModule,
    MailerModule,
    EntitlementsModule,
  ],
  controllers: [RegistrationsController],
  providers: [RegistrationsService],
})
export class RegistrationsModule {}
