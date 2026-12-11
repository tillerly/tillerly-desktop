import { Module } from '@nestjs/common';
import { CredentialMapper } from './credential.mapper';
import { CredentialRepository } from './credential.repository';
import { CredentialsService } from './credentials.service';
import { PrismaCredentialRepository } from './prisma/prisma-credential.repository';
import { CredentialExpiryUtils } from './utils/credential-expiry.utils';
import { CredentialProblemUtils } from './utils/credential-problem.utils';
import { CredentialSecretUtils } from './utils/credential-secret.utils';

// The credentials of the connectors and of the harnesses, each a member's (D30): the one place a
// secret is sealed, opened and summarized.
@Module({
  providers: [
    CredentialsService,
    CredentialMapper,
    CredentialExpiryUtils,
    CredentialSecretUtils,
    CredentialProblemUtils,
    { provide: CredentialRepository, useClass: PrismaCredentialRepository },
  ],
  exports: [CredentialsService, CredentialMapper, CredentialExpiryUtils, CredentialProblemUtils],
})
export class CredentialsModule {}
