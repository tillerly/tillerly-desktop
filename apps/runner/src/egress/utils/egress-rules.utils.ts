import { Injectable } from '@nestjs/common';
import { BlockList } from 'node:net';
import type { DestinationRefusal } from '../../protocol/sandbox/sandbox.types';
import {
  ASKED_REFUSALS,
  LINK_LOCAL_RANGES,
  LOOPBACK_RANGES,
  REGISTRY_HOSTS,
  REGISTRY_PORT,
} from '../egress.constants';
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
// (D202) — both before it is resolved; then an address of the loopback or a link-local one, on the
// address the host resolved to, the one connected to. A destination of the Policy lifts the loopback's
// refusal for its host and port, never on a port of this machine no rule opens (the local API's), and
// never a link-local address's (D153). The first rule that holds is the refusal; null: none.
@Injectable()
export class EgressRulesUtils {
  private readonly addressRules: readonly AddressRule[] = [
    { refusal: 'loopback', ranges: this.listOf(LOOPBACK_RANGES), lifted: true },
    { refusal: 'link_local', ranges: this.listOf(LINK_LOCAL_RANGES), lifted: false },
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
    return (
      this.addressRules.find((rule) => rule.ranges.check(address, type) && !(rule.lifted && lifted))
        ?.refusal ?? null
    );
  }

  // The network's closure (D202): a host is reached as a registry of the list on its port, or as a
  // destination of the Policy on the port it names; any other is refused, and asked of the member.
  refusalOfReach({ host, port, allowed }: ReachFacts): DestinationRefusal | null {
    const registry =
      port === REGISTRY_PORT && REGISTRY_HOSTS.some((pattern) => this.names(pattern, host));
    const destination = allowed.some((rule) => rule.port === port && this.names(rule.host, host));
    return registry || destination ? null : 'not_allowed';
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
