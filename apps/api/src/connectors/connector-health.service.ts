import { Injectable } from '@nestjs/common';
import { DateFormatUtils } from '../common/utils/date-format.utils';
import { HarnessesService } from '../harnesses/harnesses.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { ConnectorRepository } from './connector.repository';
import type { ConnectorRecord, HarnessServerReport } from './connectors.interface';
import { ConnectorNamesUtils } from './utils/connector-names.utils';

// The health of a member's MCP connectors, as the harness reports their servers at the start of a
// run (HarnessServersReported): the credential's status is never touched.
@Injectable()
export class ConnectorHealthService {
  constructor(
    private readonly connectors: ConnectorRepository,
    private readonly harnesses: HarnessesService,
    private readonly names: ConnectorNamesUtils,
    private readonly dates: DateFormatUtils,
  ) {}

  // The MCP servers the harness reported at the start of a run tell whether each connector works:
  // found by the tool names of the harness the member's agents run on.
  async recordHarnessServers(servers: HarnessServerReport[], owner: OwnerRef): Promise<void> {
    const [connectors, harnessKey] = await Promise.all([
      this.connectors.findMcp(owner),
      this.harnesses.selectedKey(owner),
    ]);
    const now = new Date();
    const at = this.dates.minuteOf(now);
    const reported = connectors.flatMap((connector) => {
      const server = this.reportedServerOf(connector, servers, harnessKey);
      return server ? [{ connector, server }] : [];
    });
    for (const { connector, server } of reported) {
      const ok = server.status === 'connected';
      const message = ok
        ? `Connected in the run of ${at} UTC`
        : `The harness reported "${server.status}" in the run of ${at} UTC`;
      await this.connectors.recordStatus(
        owner,
        connector.id,
        { status: ok ? 'ok' : 'error', message },
        now,
      );
    }
  }

  private reportedServerOf(
    connector: ConnectorRecord,
    servers: HarnessServerReport[],
    harnessKey: string,
  ): HarnessServerReport | undefined {
    const name = connector.authMode === 'harness' ? connector.harnessServerName : connector.key;
    const prefixOf = (serverName: string) => this.names.toolPrefixOf(harnessKey, serverName);
    return name
      ? servers.find((candidate) => prefixOf(candidate.name) === prefixOf(name))
      : undefined;
  }
}
