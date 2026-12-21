import { Injectable } from '@nestjs/common';
import { BlockList, isIP } from 'node:net';
import type { DestinationRefusal } from '../../protocol/sandbox/sandbox.types';
import {
  ASKED_REFUSALS,
  LINK_LOCAL_RANGES,
  LOOPBACK_RANGES,
  NEVER_REACHED_RANGES,
} from '../egress.constants';
import { REGISTRY_HOSTS, REGISTRY_PORT } from '../../protocol/sandbox/registries.constants';
import type {
  AddressRange,
  AddressRule,
  AskedDestination,
  DestinationAllowance,
  HostFacts,
  ReachFacts,
  ResolvedAddress,
} from '../egress.interface';

// What the Runner's proxy refuses (D133): a host a confined session never reaches, by its name; then a
// host that is neither a registry every session reaches nor a destination of the member's Policy
// (D202) — both before it is resolved; then, on the address the host resolved to, the one connected
// to, an address of the loopback, a link-local one, or one of a host never reached — a code host's
// published ranges, a cloud's metadata, the addresses the session's names never reached resolved to.
// A destination of the Policy lifts the loopback's refusal for its host and port, never on a port of
// this machine no rule opens (the local API's), never another (D153); a registry on its port passes a
// host's never reached, which some share. The first rule that holds is the refusal; null: none.
@Injectable()
export class EgressRulesUtils {
  private readonly addressRules: readonly AddressRule[] = [
    {
      refusal: 'loopback',
      ranges: this.listOf(LOOPBACK_RANGES),
      lifted: true,
      registryPasses: false,
    },
    {
      refusal: 'link_local',
      ranges: this.listOf(LINK_LOCAL_RANGES),
      lifted: false,
      registryPasses: false,
    },
    {
      refusal: 'unreachable_host',
      ranges: this.listOf(NEVER_REACHED_RANGES.map((range) => this.rangeOf(range))),
      lifted: false,
      registryPasses: true,
    },
  ];

  // A name of the hosts no session reaches, as a sandbox names them: the host itself, `*.host` for
  // every name below it, `*` for every one.
  refusalOfHost({ host, unreachableHosts }: HostFacts): DestinationRefusal | null {
    return unreachableHosts.some((pattern) => this.names(pattern, host))
      ? 'unreachable_host'
      : null;
  }

  // An IPv4 address mapped in IPv6 (`::ffff:127.0.0.1`) is checked as the IPv4 one it is.
  refusalOfAddress(
    { address, family }: ResolvedAddress,
    allowance: DestinationAllowance,
  ): DestinationRefusal | null {
    const type = family === 6 ? 'ipv6' : 'ipv4';
    const lifted = this.allows(allowance);
    const registry = this.isRegistry(allowance.host, allowance.port);
    const rules = this.addressRules.concat({
      refusal: 'unreachable_host',
      ranges: allowance.unreachable,
      lifted: false,
      registryPasses: true,
    });
    return (
      rules.find(
        (rule) =>
          rule.ranges.check(address, type) &&
          !(rule.lifted && lifted) &&
          !(rule.registryPasses && registry),
      )?.refusal ?? null
    );
  }

  // The network's closure (D202): a host is reached as a registry of the list on its port, or as a
  // destination of the Policy on the port it names; any other is refused, and asked of the member.
  refusalOfReach({ host, port, allowed }: ReachFacts): DestinationRefusal | null {
    const destination = allowed.some((rule) => rule.port === port && this.names(rule.host, host));
    return this.isRegistry(host, port) || destination ? null : 'not_allowed';
  }

  // The addresses of a session's names never reached, as a list its proxy checks.
  unreachableListOf(addresses: readonly ResolvedAddress[]): BlockList {
    const list = new BlockList();
    addresses.forEach(({ address, family }) =>
      list.addAddress(address, family === 6 ? 'ipv6' : 'ipv4'),
    );
    return list;
  }

  // Whether a refusal by address is asked of the session's member (D154): one a rule could lift,
  // on a port no rule closes, of a session that asks.
  asks(refusal: DestinationRefusal, { port, closedPorts, asks }: AskedDestination): boolean {
    return asks && ASKED_REFUSALS[refusal] && !closedPorts.includes(port);
  }

  // A destination of the Policy names the host and the port asked for, a port no rule opens aside.
  private allows({ host, port, allowed, closedPorts }: DestinationAllowance): boolean {
    return (
      !closedPorts.includes(port) &&
      allowed.some((destination) => destination.port === port && this.names(destination.host, host))
    );
  }

  private isRegistry(host: string, port: number): boolean {
    return port === REGISTRY_PORT && REGISTRY_HOSTS.some((pattern) => this.names(pattern, host));
  }

  // A range as the protocol writes it, `address/prefix`.
  private rangeOf(range: string): AddressRange {
    const [address, prefix] = range.split('/');
    return { address, prefix: Number(prefix), family: isIP(address) === 6 ? 'ipv6' : 'ipv4' };
  }

  private names(pattern: string, host: string): boolean {
    return (
      pattern === '*' ||
      pattern === host ||
      (pattern.startsWith('*.') && host.endsWith(pattern.slice(1)))
    );
  }

  private listOf(ranges: readonly AddressRange[]): BlockList {
    const list = new BlockList();
    ranges.forEach((range) => list.addSubnet(range.address, range.prefix, range.family));
    return list;
  }
}
