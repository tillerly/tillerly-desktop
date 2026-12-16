import { Inject, Injectable } from '@nestjs/common';
import { hostname } from 'node:os';
import { Subject } from 'rxjs';
import { assertFound } from '../../common/assert';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { AppSettingsService } from '../app-settings.service';
import { ControlPlaneNotNamed } from '../runner-app.errors';
import { SignInTokenService } from '../sign-in/sign-in-token.service';
import { AppNetwork } from './app-network.port';
import { DESKTOP_CLIENT_PREFIX } from '@tillerly/contracts/sign-ins/sign-ins.constants';
import { BODILESS_METHODS, DASHBOARD_ORIGIN } from './dashboard.constants';
import type { ForwardedAnswer, ForwardedRequest, ForwardedRoute } from './dashboard.interface';
import type { SignInEvent } from './dashboard.types';
import { ForwardedHeadersUtils } from './utils/forwarded-headers.utils';
import { SignInEventsUtils } from './utils/sign-in-events.utils';

// The dashboard's /api, forwarded by the main process to the control plane (D175, D180):
// every request says Tillerly-Client: desktop/<version>, the five that begin a sign-in the machine's
// name, the others the sign-in's bearer once there is one; the answer's Tillerly-Sign-In-Token is kept
// in the keychain and never reaches the page; a 401 forgets the token — the dashboard's own
// NOT_SIGNED_IN takes the page to its sign-in —, and so does a sign-out answered.
@Injectable()
export class ControlPlaneForwarder {
  private readonly deviceName = hostname();
  // Each answer given, by its route and its status: what the dashboard's window changed is known here
  // first (the pause, D204).
  readonly answered = new Subject<ForwardedAnswer>();

  // What each event of the sign-in does to the token kept.
  private readonly reactions: Readonly<Record<SignInEvent, (token: string) => Promise<void>>> = {
    issued: (token) => this.tokens.keep(token),
    ended: () => this.tokens.forget(),
    signed_out: () => this.tokens.forget(),
    none: () => Promise.resolve(),
  };

  constructor(
    private readonly network: AppNetwork,
    private readonly tokens: SignInTokenService,
    private readonly settings: AppSettingsService,
    private readonly headers: ForwardedHeadersUtils,
    private readonly events: SignInEventsUtils,
    private readonly optional: OptionalUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  async forward(request: ForwardedRequest): Promise<Response> {
    const controlPlane = assertFound(
      this.settings.controlPlane.value,
      () => new ControlPlaneNotNamed(),
    );
    const route: ForwardedRoute = {
      method: request.method,
      path: new URL(request.path, DASHBOARD_ORIGIN).pathname,
    };
    const answer = await this.network.send(
      new Request(`${controlPlane}${request.path}`, {
        method: request.method,
        headers: this.headers.outgoing(request.headers, {
          client: `${DESKTOP_CLIENT_PREFIX}${this.config.version}`,
          deviceName:
            this.optional.itemsWhen(this.events.beginsSignIn(route), [this.deviceName]).at(0) ??
            null,
          token: this.tokens.token(),
        }),
        body:
          this.optional.itemsWhen(!BODILESS_METHODS.has(request.method), [request.body]).at(0) ??
          null,
        credentials: 'omit',
        redirect: 'manual',
      }),
    );
    const token = this.headers.tokenOf(answer.headers);
    await this.reactions[this.events.eventOf({ route, status: answer.status, token })](token ?? '');
    this.answered.next({ route, status: answer.status });
    return new Response(answer.body, {
      status: answer.status,
      statusText: answer.statusText,
      headers: this.headers.answered(answer.headers),
    });
  }
}
