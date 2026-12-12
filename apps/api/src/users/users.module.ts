import { Module } from '@nestjs/common';
import { availableParallelism } from 'node:os';
import { ConcurrencyGate } from '../common/concurrency-gate';
import { PrismaUserRepository } from './prisma/prisma-user.repository';
import { UserMapper } from './user.mapper';
import { UserRepository } from './user.repository';
import { UsersService } from './users.service';
import { PasswordUtils } from './utils/password.utils';
import { PASSWORD_HASHES } from './users.constants';

// The users (D115, D116): a person or a super admin, their email and their password — every scrypt
// through one gate of the process (`PASSWORD_HASHES`) —, read by the sign-ins, the invitations, the
// registrations, the password links and the platform.
@Module({
  providers: [
    UsersService,
    UserMapper,
    PasswordUtils,
    // One gate for the process: as many scrypts at once as the machine has CPUs (D122).
    { provide: PASSWORD_HASHES, useFactory: () => new ConcurrencyGate(availableParallelism()) },
    { provide: UserRepository, useClass: PrismaUserRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
