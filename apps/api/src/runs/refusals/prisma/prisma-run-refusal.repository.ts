import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import type { RunRefusals, RunRefusalsQuery } from '../refusals.interface';
import { deniedToolRowsSchema, refusedHostRowsSchema } from '../refusals.validators';
import { RunRefusalMapper } from '../run-refusal.mapper';
import { RunRefusalRepository } from '../run-refusal.repository';

// What a member's sessions of one agent were refused, grouped by PostgreSQL in two statements: the
// tools by their name and the harness that named them (a name is the harness's words), the hosts by
// host and port; each with how many sessions, the last time, and the newest session.
@Injectable()
export class PrismaRunRefusalRepository extends RunRefusalRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: RunRefusalMapper,
  ) {
    super();
  }

  async of(
    { tenantId, memberId }: OwnerRef,
    { agent, since, refusals, exceptPort, limit }: RunRefusalsQuery,
  ): Promise<RunRefusals> {
    const [tools, hosts]: [unknown, unknown] = await Promise.all([
      this.prisma.$queryRaw`
        SELECT d.tool, r.harness_key,
          count(DISTINCT r.id)::int AS runs,
          max(r.finished_at) AS last_at,
          (array_agg(r.id ORDER BY r.finished_at DESC, r.id DESC))[1] AS last_run_id
        FROM run_permission_denials d
        JOIN runs r ON r.id = d.run_id
        JOIN actors a ON a.id = r.actor_id
        WHERE r.tenant_id = ${tenantId}
          AND r.member_id = ${memberId}
          AND a.type::text = ${agent}
          AND r.harness_key IS NOT NULL
          AND r.finished_at >= ${since}
        GROUP BY d.tool, r.harness_key
        ORDER BY last_at DESC, d.tool
        LIMIT ${limit}`,
      this.prisma.$queryRaw`
        SELECT h.host, h.port,
          count(DISTINCT r.id)::int AS runs,
          max(h.last_at) AS last_at,
          (array_agg(r.id ORDER BY h.last_at DESC, r.id DESC))[1] AS last_run_id
        FROM runs_hosts h
        JOIN runs r ON r.id = h.run_id
        JOIN actors a ON a.id = r.actor_id
        WHERE r.tenant_id = ${tenantId}
          AND r.member_id = ${memberId}
          AND a.type::text = ${agent}
          AND r.finished_at >= ${since}
          AND h.refused::text = ANY(${Array.from(refusals)}::text[])
          AND h.port <> ${exceptPort}
        GROUP BY h.host, h.port
        ORDER BY last_at DESC, h.host, h.port
        LIMIT ${limit}`,
    ]);
    return {
      tools: deniedToolRowsSchema.parse(tools).map((row) => this.mapper.toDeniedTool(row)),
      hosts: refusedHostRowsSchema.parse(hosts).map((row) => this.mapper.toRefusedHost(row)),
    };
  }
}
