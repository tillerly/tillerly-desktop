import { describe, expect, test } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';

// The shapes Prisma 7 and its PostgreSQL adapter throw, as the integration specs meet them; here the
// ones a database refuses only by chance: a conflict at a transaction's COMMIT.
const errors = new PrismaErrorsUtils();

const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('refused', { code, clientVersion: '7.10.0', meta });

// The adapter's own error, which Prisma throws as it is when the COMMIT fails.
const adapterError = (kind: string) =>
  Object.assign(new Error(kind), { name: 'DriverAdapterError', cause: { kind } });

describe('PrismaErrorsUtils.isTransactionConflict', () => {
  test('Given a conflict during a statement (P2034), when it is read, then it is a conflict', () => {
    expect(errors.isTransactionConflict(known('P2034'))).toBe(true);
  });

  test('Given a serialization failure at the COMMIT, thrown as the adapter error, when it is read, then it is a conflict', () => {
    expect(errors.isTransactionConflict(adapterError('TransactionWriteConflict'))).toBe(true);
  });

  test('Given a serialization failure during a raw statement (P2010, TransactionWriteConflict), when it is read, then it is a conflict', () => {
    expect(
      errors.isTransactionConflict(
        known('P2010', {
          driverAdapterError: {
            name: 'DriverAdapterError',
            cause: { originalCode: '40001', kind: 'TransactionWriteConflict' },
          },
        }),
      ),
    ).toBe(true);
  });

  test('Given a raw statement that failed otherwise (P2010), when it is read, then it is no conflict', () => {
    expect(
      errors.isTransactionConflict(
        known('P2010', {
          driverAdapterError: { cause: { originalCode: '42P01', kind: 'TableDoesNotExist' } },
        }),
      ),
    ).toBe(false);
    expect(errors.isTransactionConflict(known('P2010'))).toBe(false);
  });

  test('Given another adapter error at the COMMIT, or another known error, when it is read, then it is no conflict', () => {
    expect(errors.isTransactionConflict(adapterError('UniqueConstraintViolation'))).toBe(false);
    expect(errors.isTransactionConflict(known('P2002'))).toBe(false);
    expect(errors.isTransactionConflict(new Error('TransactionWriteConflict'))).toBe(false);
  });
});

describe('PrismaErrorsUtils.isUniqueViolationOf', () => {
  const violationOf = (index: string) =>
    known('P2002', { driverAdapterError: { cause: { constraint: { index } } } });

  test('Given a unique violation of this index, when it is read, then it is', () => {
    expect(
      errors.isUniqueViolationOf(
        violationOf('runs_one_active_per_slot_key'),
        'runs_one_active_per_slot_key',
      ),
    ).toBe(true);
  });

  test('Given a unique violation of another index, or one naming none, when it is read, then it is not', () => {
    expect(
      errors.isUniqueViolationOf(violationOf('runs_pkey'), 'runs_one_active_per_slot_key'),
    ).toBe(false);
    expect(errors.isUniqueViolationOf(known('P2002'), 'runs_one_active_per_slot_key')).toBe(false);
  });
});

describe('PrismaErrorsUtils.isTriggerRefusal', () => {
  const raised = (code: string, message: string) =>
    known('P2039', { driverAdapterError: { cause: { kind: 'postgres', code, message } } });

  test("Given a trigger's RAISE EXCEPTION with this message, when it is read, then it is its refusal", () => {
    expect(
      errors.isTriggerRefusal(
        raised('P0001', 'ORGANIZATION_WITHOUT_ADMIN'),
        'ORGANIZATION_WITHOUT_ADMIN',
      ),
    ).toBe(true);
  });

  test('Given another message, or another SQLSTATE with this message, when it is read, then it is not', () => {
    expect(errors.isTriggerRefusal(raised('P0001', 'OTHER'), 'ORGANIZATION_WITHOUT_ADMIN')).toBe(
      false,
    );
    expect(
      errors.isTriggerRefusal(
        raised('23514', 'ORGANIZATION_WITHOUT_ADMIN'),
        'ORGANIZATION_WITHOUT_ADMIN',
      ),
    ).toBe(false);
  });
});
