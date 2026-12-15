import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import { DASHBOARD_POLICY, DEVELOPMENT_SCRIPT_SRC } from '../dashboard.constants';

// The dashboard's Content Security Policy, written once for its pages: its own files and its own
// origin alone. In development Vite's pages also run React refresh's inline preamble and open
// their HMR's WebSocket to Vite's server.
@Injectable()
export class ContentPolicyUtils {
  constructor(private readonly optional: OptionalUtils) {}

  of(developmentServer: string | null): string {
    const widened: Readonly<Record<string, string>> =
      this.optional
        .listOf(developmentServer)
        .map((server) => ({
          'script-src': DEVELOPMENT_SCRIPT_SRC,
          'connect-src': `${DASHBOARD_POLICY['connect-src']} ${server.replace(/^http/, 'ws')}`,
        }))
        .at(0) ?? {};
    return Object.entries(DASHBOARD_POLICY)
      .map(([name, value]) => `${name} ${widened[name] ?? value}`)
      .join('; ');
  }
}
