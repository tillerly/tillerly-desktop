import { Inject, Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { APP_OPTIONS } from '../runner-app.constants';
import { DashboardServerNotNamed } from '../runner-app.errors';
import type { AppOptions } from '../runner-app.types';
import { AppNetwork } from './app-network.port';
import { DashboardSource } from './dashboard-source.port';

// The dashboard in development: every path but /api asked of the dashboard's Vite server
// (TILLERLY_DASHBOARD_SERVER, npm run dev's), which answers its index.html for a path of its router and
// keeps its HMR. Only a development start names one.
@Injectable()
export class ViteDashboardSource extends DashboardSource {
  constructor(
    private readonly network: AppNetwork,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
  ) {
    super();
  }

  page(url: URL): Promise<Response> {
    const server = assertFound(this.options.dashboardServer, () => new DashboardServerNotNamed());
    return this.network.send(new Request(`${server}${url.pathname}${url.search}`));
  }
}
