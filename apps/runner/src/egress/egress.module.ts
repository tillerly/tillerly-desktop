import { Module } from '@nestjs/common';
import { EgressProxyServer } from './egress-proxy.server';
import { EgressService } from './egress.service';
import { NetUpstream } from './net/net-upstream.adapter';
import { Upstream } from './upstream.port';
import { DestinationsUtils } from './utils/destinations.utils';
import { EgressRulesUtils } from './utils/egress-rules.utils';
import { ProxyTargetUtils } from './utils/proxy-target.utils';
import { ServerNameUtils } from './utils/server-name.utils';

// The egress of the confined sessions (D133): a proxy of the Runner for each, what it refuses, and the
// destinations it counts.
@Module({
  providers: [
    EgressService,
    EgressProxyServer,
    DestinationsUtils,
    EgressRulesUtils,
    ProxyTargetUtils,
    ServerNameUtils,
    { provide: Upstream, useClass: NetUpstream },
  ],
  exports: [EgressService],
})
export class EgressModule {}
