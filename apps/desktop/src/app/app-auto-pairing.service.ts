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

// The pairing started by the application itself (D180, AppView.pairsItself): once the person is signed
// in on a machine not paired, the Runner is started to be paired, once per start of the application.
// With another control plane than this machine's API, never after a revocation (Pair again in This
// machine) nor after the person kept their sessions on their other machine (Try again).
@Injectable()
export class AppAutoPairingService implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription: Subscription | null = null;

  constructor(
    private readonly views: AppViewService,
    private readonly tokens: SignInTokenService,
    private readonly pairing: AppPairingService,
    private readonly ipc: AppIpcService,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = combineLatest([this.views.view, this.tokens.signedIn])
      .pipe(
        filter(([view, signedIn]) => signedIn && view.pairsItself),
        take(1),
      )
      .subscribe(() => this.ipc.background(this.pairing.pair()));
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }
}
