import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { combineLatest, filter, type Subscription, take } from 'rxjs';
import { AppIpcService } from './app-ipc.service';
import { AppPairingService } from './app-pairing.service';
import { AppViewService } from './app-view.service';
import { SignInTokenService } from './sign-in/sign-in-token.service';
import { AppViewUtils } from './utils/app-view.utils';

// The pairing started by the application itself (D180): once the person is signed in on a machine
// never paired — not paired, and its service never installed —, the Runner is started to be paired,
// once per start of the application. Never after a revocation (the service was installed: Pair again
// in This machine) nor after the person kept their sessions on their other machine (Try again).
@Injectable()
export class AppAutoPairingService implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription: Subscription | null = null;

  constructor(
    private readonly views: AppViewService,
    private readonly tokens: SignInTokenService,
    private readonly pairing: AppPairingService,
    private readonly ipc: AppIpcService,
    private readonly rules: AppViewUtils,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = combineLatest([this.views.view, this.tokens.signedIn])
      .pipe(
        filter(([view, signedIn]) => signedIn && this.rules.neverPaired(view)),
        take(1),
      )
      .subscribe(() => this.ipc.background(this.pairing.pair()));
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }
}
