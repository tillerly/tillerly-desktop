import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PasswordLinkMapper, openPasswordLinkSelect } from '../password-link.mapper';
import { PasswordLinkRepository } from '../password-link.repository';
import type { NewPasswordLink, OpenPasswordLink } from '../password-links.interface';

// The password links in PostgreSQL (D115), one row per person: a new link replacing the open one, an
// open link found by its token's hash, used — deleted while still open —, and a person's deleted.
@Injectable()
export class PrismaPasswordLinkRepository extends PasswordLinkRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: PasswordLinkMapper,
  ) {
    super();
  }

  // One statement on the person's unique row: two links made at once leave one, the later.
  async replace(link: NewPasswordLink): Promise<void> {
    const data = this.mapper.toWriteData(link);
    await this.prisma.passwordLink.upsert({
      where: { userId: link.userId },
      create: data,
      update: data,
    });
  }

  async findOpen(tokenHash: string, at: Date): Promise<OpenPasswordLink | null> {
    const row = await this.prisma.passwordLink.findFirst({
      where: { tokenHash, ...this.mapper.openAt(at) },
      select: openPasswordLinkSelect,
    });
    return row && this.mapper.toOpen(row);
  }

  async use(tokenHash: string, at: Date): Promise<number> {
    const { count } = await this.transactions
      .client()
      .passwordLink.deleteMany({ where: { tokenHash, ...this.mapper.openAt(at) } });
    return count;
  }

  async deleteOf(userId: string): Promise<void> {
    await this.transactions.client().passwordLink.deleteMany({ where: { userId } });
  }
}
