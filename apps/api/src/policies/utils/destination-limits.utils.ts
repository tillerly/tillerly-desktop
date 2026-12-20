import { Injectable } from '@nestjs/common';
import { BlockList, isIP } from 'node:net';
import type { PolicyDestination } from '@tillerly/runner/protocol/policies/policies.types';
import {
  CLOUD_METADATA_NAMES,
  CLOUD_METADATA_RANGES,
  CODE_HOST_NAMES,
  CODE_HOST_RANGES,
} from '@tillerly/runner/protocol/sandbox/never-reached.constants';
import type { DomainError } from '../../common/domain-error';
import { LOOPBACK_HOSTS, LOOPBACK_RANGES, WHOLE_DOMAIN } from '../policies.constants';
import {
  DestinationNeverReached,
  DestinationOfCloudMetadata,
  DestinationOfCodeHost,
  DestinationWholeDomain,
} from '../policies.errors';
import type { DestinationLimitRow } from '../policies-internal.interface';

// The code's fixed limits on a destination rule (D153), the protocol's (never-reached.constants), which
// the Runner's proxy holds again by name and by address: never this machine's API's port on the
// loopback, never a whole top-level domain, never a code host — by its name, a `*.` covering one, or
// an address of its published ranges —, never where a cloud serves its metadata. A host is read as the
// address it is before it is compared: `2852039166` and `0xa9.0xfe.0xa9.0xfe` are 169.254.169.254,
// `0x7f.1` is 127.0.0.1, as every client reads them. The first row that holds is the refusal.
@Injectable()
export class DestinationLimitsUtils {
  private readonly loopback = this.listOf(LOOPBACK_RANGES);
  private readonly codeHosts = this.listOf(CODE_HOST_RANGES);
  private readonly metadata = this.listOf(CLOUD_METADATA_RANGES);

  private readonly rows: readonly DestinationLimitRow[] = [
    {
      holds: (host, port, apiPort) => port === apiPort && this.isLoopback(host),
      refusalOf: (_written, apiPort) => new DestinationNeverReached(apiPort),
    },
    {
      holds: (host) => WHOLE_DOMAIN.test(host),
      refusalOf: (written) => new DestinationWholeDomain(written),
    },
    {
      holds: (host) => this.names(CODE_HOST_NAMES, host) || this.within(this.codeHosts, host),
      refusalOf: (written) => new DestinationOfCodeHost(written),
    },
    {
      holds: (host) => this.names(CLOUD_METADATA_NAMES, host) || this.within(this.metadata, host),
      refusalOf: (written) => new DestinationOfCloudMetadata(written),
    },
  ];

  refusalOf({ host, port }: PolicyDestination, apiPort: number): DomainError | null {
    const read = this.addressOf(host);
    return (
      this.rows.find((row) => row.holds(read, port, apiPort))?.refusalOf(host, apiPort) ?? null
    );
  }

  // A host as a client reads it: an IPv4 written as a number, in hexadecimal or in fewer parts, as its
  // address; a name as it is; a pattern (`*.host`) as it is.
  private addressOf(host: string): string {
    return host.startsWith('*.') || !URL.canParse(`http://${host}`)
      ? host
      : new URL(`http://${host}`).hostname;
  }

  private isLoopback(host: string): boolean {
    return LOOPBACK_HOSTS.includes(host) || this.within(this.loopback, host);
  }

  // Whether a host or a pattern names one of the names: the name itself, or a `*.` below which it is.
  private names(names: readonly string[], host: string): boolean {
    return names.some(
      (name) => name === host || (host.startsWith('*.') && name.endsWith(host.slice(1))),
    );
  }

  private within(list: BlockList, host: string): boolean {
    const family = isIP(host);
    return family !== 0 && list.check(host, family === 6 ? 'ipv6' : 'ipv4');
  }

  // Ranges as the protocol writes them, `address/prefix`.
  private listOf(ranges: readonly string[]): BlockList {
    const list = new BlockList();
    ranges.forEach((range) => {
      const [address, prefix] = range.split('/');
      list.addSubnet(address, Number(prefix), isIP(address) === 6 ? 'ipv6' : 'ipv4');
    });
    return list;
  }
}
