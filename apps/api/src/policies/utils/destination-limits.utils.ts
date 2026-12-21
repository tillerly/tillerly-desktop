import { Injectable } from '@nestjs/common';
import { BlockList, isIP } from 'node:net';
import type { PolicyDestination } from '@tillerly/runner/protocol/policies/policies.types';
import {
  CLOUD_METADATA_NAMES,
  CLOUD_METADATA_RANGES,
  CODE_HOST_NAMES,
  CODE_HOST_RANGES,
} from '@tillerly/runner/protocol/sandbox/never-reached.constants';
import {
  REGISTRY_HOSTS,
  REGISTRY_PORT,
} from '@tillerly/runner/protocol/sandbox/registries.constants';
import type { DomainError } from '../../common/domain-error';
import { WHOLE_DOMAIN } from '../policies.constants';
import {
  DestinationAlreadyReachable,
  DestinationNeverReached,
  DestinationOfCloudMetadata,
  DestinationOfCodeHost,
  DestinationWholeDomain,
} from '../policies.errors';
import type { DestinationLimitRow } from '../policies-internal.interface';

// The code's fixed limits on a destination rule (D153), the protocol's (never-reached.constants), which
// the Runner's proxy holds again by name and by address — a rule it would never honour is refused when
// it is written (D226): never the API's port, on any host — a name may lead to this machine, where the
// proxy refuses it, and the API resolves nothing —, never a
// registry every session reaches already (registries.constants), never a whole top-level domain, never
// a code host — by its name, a name below one, a `*.` covering one, or an address of its published
// ranges —, never where a cloud serves its metadata — every link-local address among it. A name the person
// owns that resolves to this machine is no limit: a rule may open the loopback, the API's port aside. A host is read as the
// address it is before it is compared: `2852039166` and `0xa9.0xfe.0xa9.0xfe` are 169.254.169.254,
// `0x7f.1` is 127.0.0.1, as every client reads them. The first row that holds is the refusal.
@Injectable()
export class DestinationLimitsUtils {
  private readonly codeHosts = this.listOf(CODE_HOST_RANGES);
  private readonly metadata = this.listOf(CLOUD_METADATA_RANGES);

  private readonly rows: readonly DestinationLimitRow[] = [
    {
      holds: (_host, port, apiPort) => port === apiPort,
      refusalOf: (_written, apiPort) => new DestinationNeverReached(apiPort),
    },
    {
      holds: (host) => WHOLE_DOMAIN.test(host),
      refusalOf: (written) => new DestinationWholeDomain(written),
    },
    {
      holds: (host, port) => port === REGISTRY_PORT && this.isRegistry(host),
      refusalOf: (written) => new DestinationAlreadyReachable(written),
    },
    {
      holds: (host) =>
        this.names(CODE_HOST_NAMES, host) ||
        this.below(CODE_HOST_NAMES, host) ||
        this.within(this.codeHosts, host),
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

  // Whether a host is a registry of the list, as the proxy reads it: a registry's name, a name below a
  // `*.` of the list, or that `*.` itself — never a pattern that covers more than a registry.
  private isRegistry(host: string): boolean {
    return REGISTRY_HOSTS.some(
      (registry) =>
        registry === host ||
        (registry.startsWith('*.') && !host.startsWith('*.') && host.endsWith(registry.slice(1))),
    );
  }

  // Whether a host is a name below one of the names (`gist.github.com` below `github.com`): the code
  // host serves it, from the addresses the proxy refuses.
  private below(names: readonly string[], host: string): boolean {
    return names.some((name) => host.endsWith(`.${name}`));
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
