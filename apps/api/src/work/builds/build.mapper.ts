import { Injectable } from '@nestjs/common';
import type { NewDomainEvent } from '../../domain-events/domain-events.interface';
import type { CiBuild } from '../../connectors/ci/ci.interface';
import type { Prisma } from '../../generated/prisma/client';
import type { BuildFollowedTicketRow, BuildTenantRow } from './prisma/prisma-build.types';
import type { BuildFollowedTicket } from './builds.interface';
import type { FoldedBuildState } from './builds.types';
import { OwnerUtils } from '../../tenancy/utils/owner.utils';
import type { TenantRef } from '../../tenancy/tenancy.interface';

// The build sync's shapes: a ticket it follows read from its row, a CI build as it is written, the
// BuildChanged fact a build's new state appends, and the tenant of a row.
//
// The tickets the build sync follows: the where of the repository keeps those with a head commit
// and a remote, so both are there.
export const buildFollowedTicketSelect = {
  id: true,
  tenantId: true,
  ownerId: true,
  projectId: true,
  key: true,
  headCommit: true,
  project: { select: { remoteUrl: true } },
} satisfies Prisma.TicketSelect;

@Injectable()
export class BuildMapper {
  constructor(private readonly owners: OwnerUtils) {}

  toFollowed(row: BuildFollowedTicketRow): BuildFollowedTicket {
    return {
      id: row.id,
      owner: this.owners.ownerOf(row),
      projectId: row.projectId,
      key: row.key,
      headCommit: row.headCommit ?? '',
      remoteUrl: row.project.remoteUrl ?? '',
    };
  }

  toData(ticketId: string, provider: string, build: CiBuild): Prisma.BuildUncheckedCreateInput {
    return {
      ticketId,
      provider,
      externalId: build.externalId,
      pipeline: build.pipeline,
      number: build.number,
      commit: build.commit,
      state: build.state,
      webUrl: build.webUrl,
      startedAt: build.startedAt,
      finishedAt: build.finishedAt,
    };
  }

  toBuildChanged(ticket: BuildFollowedTicket, state: FoldedBuildState): NewDomainEvent {
    return {
      subjectKey: ticket.key,
      tenantId: ticket.owner.tenantId,
      event: {
        name: 'BuildChanged',
        payload: {
          ticketId: ticket.id,
          projectId: ticket.projectId,
          commit: ticket.headCommit,
          state,
        },
      },
    };
  }
  toTenant({ tenantId }: BuildTenantRow): TenantRef {
    return { tenantId };
  }
}
