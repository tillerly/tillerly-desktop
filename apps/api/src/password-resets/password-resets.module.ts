import { Module } from '@nestjs/common';
import { MailerModule } from '../mailer/mailer.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { UsersModule } from '../users/users.module';
import { PasswordResetMapper } from './password-reset.mapper';
import { PasswordResetRepository } from './password-reset.repository';
import { PasswordResetsController } from './password-resets.controller';
import { PasswordResetsService } from './password-resets.service';
import { PrismaPasswordResetRepository } from './prisma/prisma-password-reset.repository';

// A password forgotten: the one module that writes password_resets.
@Module({
  imports: [UsersModule, SignInsModule, MailerModule],
  controllers: [PasswordResetsController],
  providers: [
    PasswordResetsService,
    PasswordResetMapper,
    { provide: PasswordResetRepository, useClass: PrismaPasswordResetRepository },
  ],
})
export class PasswordResetsModule {}
