import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { developer, migratedDatabase, type TestDatabase } from './database';

// Every connection of the API is in UTC, whatever its server's zone (D214): on a database whose zone is
// far from UTC — as Tillerly's own cluster takes the machine's —, the session says UTC, and an instant
// written is read back the same as a column and through a relation, which the driver reads as JSON.
let db: TestDatabase;
let prisma: PrismaService;

// A zone fourteen hours from UTC, with no summer time: an instant read in it is never right by chance.
const FAR_ZONE = 'Pacific/Kiritimati';

beforeAll(async () => {
  db = await migratedDatabase();
  const name = new URL(db.config.databaseUrl).pathname.slice(1);
  await db.prisma.$executeRawUnsafe(`ALTER DATABASE "${name}" SET timezone TO '${FAR_ZONE}'`);
  // New connections, which take the database's zone unless the API sets its own.
  prisma = new PrismaService(db.config);
  await prisma.onModuleInit();
}, 60_000);

afterAll(async () => {
  await prisma.$disconnect();
  await db.close();
});

describe('The API’s connections are in UTC (D214)', () => {
  test('Given a database whose zone is fourteen hours from UTC, when the API asks its session’s zone, then it is UTC', async () => {
    const [shown] = await prisma.$queryRawUnsafe<{ TimeZone: string }[]>('SHOW TimeZone');

    expect(shown.TimeZone).toBe('UTC');
  });

  test('Given an instant written on that database, when it is read as a column and through a relation, then both are the instant written', async () => {
    const at = new Date('2026-06-01T12:34:56.789Z');
    const { id } = await prisma.connector.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        key: 'time-zone',
        name: 'Time zone',
        description: '',
        kind: 'api',
        authMode: 'credential',
        authScheme: 'bearer',
      },
      select: { id: true },
    });
    await prisma.credential.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        connectorId: id,
        label: 'Time zone',
        secret: 'sealed',
        hint: '••••',
        expiresAt: at,
      },
    });

    const column = await prisma.credential.findFirstOrThrow({
      where: { connectorId: id },
      select: { expiresAt: true },
    });
    const relation = await prisma.connector.findUniqueOrThrow({
      where: { id },
      select: { credential: { select: { expiresAt: true } } },
    });
    const [stored] = await db.prisma.$queryRawUnsafe<{ utc: string }[]>(
      `SELECT to_char(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS') AS utc FROM credentials WHERE connector_id = '${id}'`,
    );

    expect({
      column: column.expiresAt?.toISOString(),
      relation: relation.credential?.expiresAt?.toISOString(),
      stored: `${stored.utc}Z`,
    }).toStrictEqual({
      column: at.toISOString(),
      relation: at.toISOString(),
      stored: at.toISOString(),
    });
  });
});
