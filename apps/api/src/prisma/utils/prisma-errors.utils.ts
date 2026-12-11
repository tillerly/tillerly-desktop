import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { RAISED_BY_TRIGGER } from '../prisma.constants';
import {
  commitConflictSchema,
  databaseRefusalSchema,
  rawStatementConflictSchema,
  uniqueViolationSchema,
} from '../prisma.validators';

// The one reader of Prisma's error codes: a repository asks it which constraint refused a write.
@Injectable()
export class PrismaErrorsUtils {
  // A unique constraint refused the write: the row it would have duplicated already exists.
  isUniqueViolation(error: unknown): boolean {
    return this.isKnown(error, 'P2002');
  }

  // This unique index refused the write, partial ones included: a repository whose write two indexes
  // may refuse tells them apart by name.
  isUniqueViolationOf(error: unknown, index: string): boolean {
    return (
      this.isUniqueViolation(error) &&
      uniqueViolationSchema.safeParse(error).data?.meta.driverAdapterError.cause.constraint
        .index === index
    );
  }

  // An update or a delete found no row its unique where names: the write that holds a row (a plan
  // still its owner's) matched none, and its transaction rolled back.
  isRecordNotFound(error: unknown): boolean {
    return this.isKnown(error, 'P2025');
  }

  // A foreign key refused the write: a row still points at the one it would have deleted.
  isForeignKeyViolation(error: unknown): boolean {
    return this.isKnown(error, 'P2003');
  }

  // A trigger refused the write with this message (RAISE EXCEPTION '<message>'), as the triggers that
  // keep an invariant several rows hold do: the last admin of an organization, for one.
  isTriggerRefusal(error: unknown, message: string): boolean {
    const cause = databaseRefusalSchema.safeParse(error).data?.meta.driverAdapterError.cause;
    return (
      this.isKnown(error, 'P2039') && cause?.code === RAISED_BY_TRIGGER && cause.message === message
    );
  }

  // PostgreSQL refused a Serializable transaction for a conflict with another one run at the same
  // time — a serialization failure or a deadlock, during its statements (P2034), during a raw one
  // (P2010, the adapter's TransactionWriteConflict) or at its COMMIT —: run again, it may pass
  // (PrismaTransactions).
  isTransactionConflict(error: unknown): boolean {
    return (
      this.isKnown(error, 'P2034') ||
      (this.isKnown(error, 'P2010') && rawStatementConflictSchema.safeParse(error).success) ||
      commitConflictSchema.safeParse(error).success
    );
  }

  private isKnown(error: unknown, code: string): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
  }
}
