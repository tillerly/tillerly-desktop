import { Module } from '@nestjs/common';
import { MailerModule } from '../mailer/mailer.module';
import { OneTimeCodesModule } from '../one-time-codes/one-time-codes.module';
import { PeopleModule } from '../people/people.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { UsersModule } from '../users/users.module';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

// The registrations (D174): their codes are the one-time codes' (D189), the person they make
// PeopleModule's (D199). The connectors are global
// (ConnectorsModule.forPlugins).
@Module({
  imports: [OneTimeCodesModule, UsersModule, PeopleModule, SignInsModule, MailerModule],
  controllers: [RegistrationsController],
  providers: [RegistrationsService],
})
export class RegistrationsModule {}
