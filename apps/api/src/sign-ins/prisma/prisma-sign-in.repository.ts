import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { SignInMapper, liveSignInSelect } from '../sign-in.mapper';
import { SignInRepository } from '../sign-in.repository';
import type { LiveSignIn, NewSignIn } from '../sign-ins.interface';
import type { SignInKind } from '../sign-ins.types';

// The sign-ins in PostgreSQL (D115, D175), each by its token's HMAC: one begun, a live one of its
// kind found, its use written once a minute (D122), one ended at its sign-out, a person's ended ones
// deleted, and every one of a person, or all but one, ended in the transaction open.
@Injectable()
export class PrismaSignInRepository extends SignInRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: SignInMapper,
  ) {
    super();
  }

  async create(signIn: NewSignIn): Promise<void> {
    await this.prisma.signIn.create({ data: this.mapper.toCreateData(signIn) });
  }

  async findLive(kind: SignInKind, tokenHash: string, at: Date): Promise<LiveSignIn | null> {
    const row = await this.prisma.signIn.findFirst({
      where: { AND: [{ tokenHash }, this.mapper.liveAt(kind, at)] },
      select: liveSignInSelect,
    });
    return row && this.mapper.toLive(row);
  }

  async touch(id: string, at: Date): Promise<void> {
    await this.prisma.signIn.updateMany({
      where: { AND: [{ id }, this.mapper.staleAt(at)] },
      data: { lastUsedAt: at },
    });
  }

  async end(tokenHash: string): Promise<void> {
    await this.prisma.signIn.deleteMany({ where: { tokenHash } });
  }

  async deleteEnded(userId: string, at: Date): Promise<void> {
    await this.prisma.signIn.deleteMany({
      where: { AND: [{ userId }, this.mapper.endedAt(at)] },
    });
  }

  async endAllOf(userId: string): Promise<void> {
    await this.transactions.client().signIn.deleteMany({ where: { userId } });
  }

  async endOthersOf(userId: string, keptTokenHash: string): Promise<void> {
    await this.transactions
      .client()
      .signIn.deleteMany({ where: { userId, tokenHash: { not: keptTokenHash } } });
  }
}
