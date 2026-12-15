import { Module } from '@nestjs/common';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { PeopleModule } from '../people/people.module';
import { UsersModule } from '../users/users.module';
import { LocalSignInsController } from './local/local-sign-ins.controller';
import { LocalSignInsService } from './local/local-sign-ins.service';
import { LocalInstanceGuard } from './local/local-instance.guard';
import { LocalPersonUtils } from './local/utils/local-person.utils';
import { LocalSecretUtils } from './local/utils/local-secret.utils';
import { PasswordController } from './password.controller';
import { PrismaSignInRepository } from './prisma/prisma-sign-in.repository';
import { SignInMapper } from './sign-in.mapper';
import { SignInRepository } from './sign-in.repository';
import { SignInsController } from './sign-ins.controller';
import { SignInsService } from './sign-ins.service';
import { SignInAnswerUtils } from './utils/sign-in-answer.utils';
import { SignInCookieUtils } from './utils/sign-in-cookie.utils';
import { SignInCredentialUtils } from './utils/sign-in-credential.utils';
import { SignInUseUtils } from './utils/sign-in-use.utils';

// A person's sign-ins (D115, D175): the table sign_ins, signing in and out — in a browser or from
// Tillerly Desktop —, and who a request's cookie or bearer is signed in as, which the identity port asks (tenancy/password-identity.adapter.ts), and a person's
// change of password, and the sign-in with no password on a person's machine (local/, D185),
// whose first call makes the person, their tenant and `local` (PeopleModule, D199). The invitations begin one when a
// person joins; the password links and deactivation end them all.
@Module({
  imports: [UsersModule, PeopleModule, EntitlementsModule],
  controllers: [SignInsController, PasswordController, LocalSignInsController],
  providers: [
    SignInsService,
    LocalSignInsService,
    LocalInstanceGuard,
    LocalSecretUtils,
    LocalPersonUtils,
    SignInMapper,
    SignInCookieUtils,
    SignInCredentialUtils,
    SignInAnswerUtils,
    SignInUseUtils,
    { provide: SignInRepository, useClass: PrismaSignInRepository },
  ],
  exports: [SignInsService, SignInAnswerUtils],
})
export class SignInsModule {}
