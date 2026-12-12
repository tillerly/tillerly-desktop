import { Module } from '@nestjs/common';
import { MailerModule } from '../mailer/mailer.module';
import { OneTimeCodesModule } from '../one-time-codes/one-time-codes.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { UsersModule } from '../users/users.module';
import { PasswordResetsController } from './password-resets.controller';
import { PasswordResetsService } from './password-resets.service';

// A password forgotten: its codes are the one-time codes' (D189).
@Module({
  imports: [OneTimeCodesModule, UsersModule, SignInsModule, MailerModule],
  controllers: [PasswordResetsController],
  providers: [PasswordResetsService],
})
export class PasswordResetsModule {}
