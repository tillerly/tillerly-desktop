import { z } from 'zod';
import type { PrismaService } from '../../src/prisma/prisma.service';

// Every row of the database, as JSON, by table: what a refused door must leave as it was. The
// whole database rather than the other's rows alone: a door refused for another's id has nothing of
// anyone to write, so a row changed anywhere is a finding — and no rule of which row is whose stands
// between the test and what it proves.
export type Snapshot = Map<string, string[]>;

// One row a door changed: added, removed or rewritten.
export interface ChangedRow {
  table: string;
  row: string;
}

// What a signed-in request may write, whoever sends it: its sign-in's use, renewing it at most once a
// minute (D115).
const RENEWED_BY_ANY_REQUEST: Readonly<Record<string, readonly string[]>> = {
  sign_ins: ['last_used_at', 'expires_at'],
};

// The migrations' own table, which no door writes.
const NOT_DATA = new Set(['_prisma_migrations']);

// What the two raw queries answer: the tables, and each row as JSON text.
const tablesSchema = z.array(z.object({ tablename: z.string() }));
const rowsSchema = z.array(z.object({ row: z.string() }));

export const snapshotOf = async (prisma: PrismaService): Promise<Snapshot> => {
  const tables = tablesSchema.parse(
    await prisma.$queryRawUnsafe(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    ),
  );
  const snapshot: Snapshot = new Map();
  for (const { tablename } of tables.filter(({ tablename }) => !NOT_DATA.has(tablename))) {
    const renewed = RENEWED_BY_ANY_REQUEST[tablename] ?? [];
    const rows = rowsSchema.parse(
      await prisma.$queryRawUnsafe(
        `SELECT (to_jsonb(t) - $1::text[])::text AS row FROM "${tablename}" t`,
        renewed,
      ),
    );
    snapshot.set(tablename, rows.map(({ row }) => row).sort());
  }
  return snapshot;
};

const QUIET_MS = 50;
const QUIET_TRIES = 40;

// A snapshot once the database is quiet — two snapshots QUIET_MS apart equal: a door may set work
// going behind its answer (the dispatcher writes a queued session's waiting reason), and a case's
// before must not take in what the previous case's own call set going.
export const settledSnapshotOf = async (prisma: PrismaService): Promise<Snapshot> => {
  let last = await snapshotOf(prisma);
  for (let tries = 0; tries < QUIET_TRIES; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
    const next = await snapshotOf(prisma);
    if (changesBetween(last, next).length === 0) {
      return next;
    }
    last = next;
  }
  throw new Error(`The database did not settle in ${QUIET_MS * QUIET_TRIES} ms`);
};

// The rows that differ between two snapshots, each once.
export const changesBetween = (before: Snapshot, after: Snapshot): ChangedRow[] =>
  [...after.keys()].flatMap((table) => {
    const was = new Set(before.get(table) ?? []);
    const is = new Set(after.get(table) ?? []);
    return [
      ...[...was].filter((row) => !is.has(row)),
      ...[...is].filter((row) => !was.has(row)),
    ].map((row) => ({ table, row }));
  });
