import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ErrorUtils } from '../../common/utils/error.utils';
import { Desktop } from '../desktop/desktop.port';
import { APP_OPTIONS } from '../runner-app.constants';
import type { AppOptions } from '../runner-app.types';
import { ControlPlaneForwarder } from './control-plane-forwarder.service';
import {
  API_PREFIX,
  DASHBOARD_HOST,
  NOT_FOUND_STATUS,
  PAGE_REFUSED_PATHS,
  POLICY_HEADER,
} from './dashboard.constants';
import type { DashboardRouteRule } from './dashboard.interface';
import type { DashboardPart } from './dashboard.types';
import { DashboardSource } from './dashboard-source.port';
import { ContentPolicyUtils } from './utils/content-policy.utils';
import { ForwardedHeadersUtils } from './utils/forwarded-headers.utils';

// tillerly-app://dashboard/ (D180): the handler of the application's scheme. /api/* goes to the
// control plane through the main process (ControlPlaneForwarder); any other path is the dashboard's —
// a file of its bundle, else its index.html; Vite's server in development —, served with its Content
// Security Policy; another host of the scheme is nobody's. No IPC carries the API: the dashboard keeps
// its one relative fetch.
@Injectable()
export class DashboardProtocolService implements OnApplicationBootstrap {
  private readonly logger = new Logger('RunnerApp');

  // Where a request goes, the first rule that holds; else it is a page of the dashboard. The local
  // sign-in is the main process's alone: the page's is nobody's.
  private readonly routes: readonly DashboardRouteRule[] = [
    { holds: (url) => url.host !== DASHBOARD_HOST, part: 'elsewhere' },
    {
      holds: (url) => PAGE_REFUSED_PATHS.includes(this.headers.routePathOf(url.pathname)),
      part: 'elsewhere',
    },
    { holds: (url) => url.pathname.startsWith(API_PREFIX), part: 'api' },
  ];

  private readonly parts: Readonly<
    Record<DashboardPart, (request: Request, url: URL) => Promise<Response>>
  > = {
    api: (request, url) => this.forwarded(request, url),
    page: (_request, url) => this.page(url),
    elsewhere: () => Promise.resolve(new Response(null, { status: NOT_FOUND_STATUS })),
  };

  constructor(
    private readonly desktop: Desktop,
    private readonly forwarder: ControlPlaneForwarder,
    private readonly source: DashboardSource,
    private readonly policy: ContentPolicyUtils,
    private readonly headers: ForwardedHeadersUtils,
    private readonly errors: ErrorUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
  ) {}

  onApplicationBootstrap(): void {
    this.desktop.serveDashboard((request) => this.answer(request));
  }

  // An answer to every request of the scheme: one that failed — the control plane out of reach, the
  // development server stopped — is the network's failure the page's fetch reads, logged here.
  async answer(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const part = this.routes.find((rule) => rule.holds(url))?.part ?? 'page';
    try {
      return await this.parts[part](request, url);
    } catch (error) {
      this.logger.warn(`${request.method} ${url.pathname}: ${this.errors.messageOf(error)}`);
      return Response.error();
    }
  }

  private async forwarded(request: Request, url: URL): Promise<Response> {
    return this.forwarder.forward({
      method: request.method,
      path: `${url.pathname}${url.search}`,
      headers: request.headers,
      body: await request.arrayBuffer(),
    });
  }

  private async page(url: URL): Promise<Response> {
    const page = await this.source.page(url);
    const headers = this.headers.answered(page.headers);
    headers.set(POLICY_HEADER, this.policy.of(this.options.dashboardServer));
    return new Response(page.body, { status: page.status, headers });
  }
}
