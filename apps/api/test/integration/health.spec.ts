import 'reflect-metadata';
import { Module, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { createServer, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { HealthController } from '../../src/health/health.controller';
import { HealthRepository } from '../../src/health/health.repository';
import { PrismaHealthRepository } from '../../src/health/prisma/prisma-health.repository';
import { PrismaService } from '../../src/prisma/prisma.service';
import { migratedDatabase, type TestDatabase } from './database';

// GET /api/health over HTTP (D125): what a check from outside reads — the status and its body — with
// the database answering, refusing, and silent.

let db: TestDatabase;
// A server that takes a connection and never answers it: a database that hangs.
let silent: Server;
const silentSockets: Socket[] = [];
const unreachable: PrismaService[] = [];
const probes: INestApplication[] = [];

const probeOver = async (prisma: PrismaService): Promise<string> => {
  @Module({
    controllers: [HealthController],
    providers: [{ provide: HealthRepository, useValue: new PrismaHealthRepository(prisma) }],
  })
  class HealthProbeModule {}

  const app = await NestFactory.create(HealthProbeModule, { logger: false, abortOnError: false });
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  probes.push(app);
  return `http://127.0.0.1:${port}`;
};

// A database's client at an address, built as the service builds its own.
const databaseAt = (databaseUrl: string): PrismaService => {
  const prisma = new PrismaService({ ...db.config, databaseUrl, databasePoolSize: 1 });
  unreachable.push(prisma);
  return prisma;
};

beforeAll(async () => {
  db = await migratedDatabase();
  silent = createServer((socket) => {
    silentSockets.push(socket);
  });
  await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
}, 60_000);

afterAll(async () => {
  for (const app of probes) {
    await app.close();
  }
  for (const socket of silentSockets) {
    socket.destroy();
  }
  for (const prisma of unreachable) {
    await prisma.$disconnect();
  }
  await new Promise((resolve) => silent.close(resolve));
  await db.close();
});

const healthOf = async (base: string) => {
  const response = await fetch(`${base}/health`);
  return { status: response.status, body: await response.json() };
};

describe('GET /api/health over HTTP (D125)', () => {
  test('Given the database answering, when the health is asked, then 200 {"status":"ok"} and nothing else', async () => {
    const base = await probeOver(db.prisma);

    expect(await healthOf(base)).toEqual({ status: 200, body: { status: 'ok' } });
  });

  test('Given no database at its address, when the health is asked, then 503 {"status":"unavailable"}', async () => {
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve));
    const base = await probeOver(databaseAt(`postgresql://nobody:none@127.0.0.1:${port}/none`));

    expect(await healthOf(base)).toEqual({ status: 503, body: { status: 'unavailable' } });
  });

  test('Given a database that never answers, when the health is asked, then 503 {"status":"unavailable"} once its timeout is past', async () => {
    const { port } = silent.address() as AddressInfo;
    const base = await probeOver(databaseAt(`postgresql://nobody:none@127.0.0.1:${port}/none`));

    expect(await healthOf(base)).toEqual({ status: 503, body: { status: 'unavailable' } });
  }, 10_000);
});
