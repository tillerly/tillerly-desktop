import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import type { Prisma } from '../../generated/prisma/client';
import type {
  LocalPerson,
  NewSuperAdmin,
  NewUser,
  UserCredentials,
  UserInput,
} from '../users.interface';
import type { UserKind, UserProfile } from '../users.types';
import { UserMapper, userCredentialsSelect, userProfileSelect } from '../user.mapper';
import { UserRepository } from '../user.repository';

// The users in PostgreSQL: the development seed's person, a person who joins or registers, the
// person of a person's machine (D185), a super admin (D116); a user's kind, profile, email and
// credentials, and a password's hash set. An email taken answers null, never a row that exists.
@Injectable()
export class PrismaUserRepository extends UserRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: UserMapper,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  // In the transaction open in the call: the development seed's person is made with their own
  // tenant.
  async ensure(user: UserInput): Promise<void> {
    await this.transactions.client().user.upsert({
      where: { id: user.id },
      create: this.mapper.toCreateData(user),
      update: {},
    });
  }

  async create(user: NewUser): Promise<string | null> {
    return this.created(this.mapper.toNewUserData(user));
  }

  async createLocalPerson(person: LocalPerson): Promise<string | null> {
    return this.created(this.mapper.toLocalPersonData(person));
  }

  async kindOf(userId: string): Promise<UserKind> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { platformRole: true },
    });
    return this.mapper.toKind(row);
  }

  async kindOfEmail(email: string): Promise<UserKind> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: { platformRole: true },
    });
    return this.mapper.toKind(row);
  }

  async createSuperAdmin(superAdmin: NewSuperAdmin): Promise<UserProfile | null> {
    return this.prisma.user
      .create({ data: this.mapper.toSuperAdminData(superAdmin), select: userProfileSelect })
      .then((row) => this.mapper.toProfile(row))
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  async findSuperAdmin(userId: string): Promise<UserProfile | null> {
    const row = await this.prisma.user.findFirst({
      where: { id: userId, platformRole: 'super_admin' },
      select: userProfileSelect,
    });
    return row && this.mapper.toProfile(row);
  }

  async idOf(email: string): Promise<string | null> {
    const row = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    return row?.id ?? null;
  }

  async personIdOf(email: string): Promise<string | null> {
    const row = await this.prisma.user.findFirst({
      where: { email, platformRole: null },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  async credentialsOf(email: string): Promise<UserCredentials | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: userCredentialsSelect,
    });
    return row && this.mapper.toCredentials(row);
  }

  async setPasswordHash(userId: string, passwordHash: string): Promise<number> {
    const { count } = await this.transactions.client().user.updateMany({
      where: { id: userId },
      data: { passwordHash },
    });
    return count;
  }

  async emailOf(userId: string): Promise<string | null> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return row?.email ?? null;
  }

  async profileOf(userId: string): Promise<UserProfile | null> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: userProfileSelect,
    });
    return row && this.mapper.toProfile(row);
  }

  // A part of its own, so that an email taken — users' unique email — undoes this insert only, and the
  // caller's unit of work reads the null.
  private async created(data: Prisma.UserCreateInput): Promise<string | null> {
    return this.transactions
      .run(() => this.transactions.client().user.create({ data, select: { id: true } }))
      .then((row) => row.id)
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }
}
