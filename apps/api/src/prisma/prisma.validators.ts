import { z } from 'zod';

// What Prisma's PostgreSQL adapter keeps of an error the database raised with no code of Prisma's own
// (P2039): a trigger's RAISE EXCEPTION '<message>', SQLSTATE P0001, its message in the metadata.
export const databaseRefusalSchema = z.object({
  meta: z.object({
    driverAdapterError: z.object({
      cause: z.object({ kind: z.literal('postgres'), code: z.string(), message: z.string() }),
    }),
  }),
});

// The constraint a unique violation (P2002) names: a unique index, a partial one included.
export const uniqueViolationSchema = z.object({
  meta: z.object({
    driverAdapterError: z.object({
      cause: z.object({ constraint: z.object({ index: z.string() }) }),
    }),
  }),
});

// A conflict PostgreSQL reports at a transaction's COMMIT (a serialization failure, SQLSTATE 40001):
// the adapter's own error, thrown as it is rather than as a known request error.
export const commitConflictSchema = z.object({
  name: z.literal('DriverAdapterError'),
  cause: z.object({ kind: z.literal('TransactionWriteConflict') }),
});

// A conflict PostgreSQL reports during a raw statement ($queryRaw) of a Serializable transaction — a
// row it locks (FOR SHARE) updated by a transaction that committed after it began: Prisma's P2010,
// the adapter's kind kept in its metadata.
export const rawStatementConflictSchema = z.object({
  meta: z.object({
    driverAdapterError: z.object({
      cause: z.object({ kind: z.literal('TransactionWriteConflict') }),
    }),
  }),
});
