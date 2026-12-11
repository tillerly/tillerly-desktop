import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../config/app-config';
import type { AppConfig } from '../../config/config.interface';
import { SecretTokenUtils } from '../../common/utils/secret-token.utils';
import type { PairedRunnerRef } from '../../runners/runners.interface';
import { RunFollowersService } from '../remote-runner/run-followers.service';
import type { IssuedRunToken, RunContext } from '../runs.interface';

// Each run gets a random token for the workflow MCP server, valid only while the run is alive, and
// only with the token of the Runner that holds its run — its owner's person's (D94, D175) —, which
// relays its session's calls: a token sent by another Runner is unknown. Held in memory by its hash,
// and its hash in its run's row (RunStart.runTokenHash): a restart forgets them all, and the hello of
// the Runner brings back those of the runs it still holds whose hash matches (register).
@Injectable()
export class RunTokensService {
  private readonly tokens = new Map<string, RunContext>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly secrets: SecretTokenUtils,
    private readonly followers: RunFollowersService,
  ) {}

  issue(context: RunContext): IssuedRunToken {
    const token = this.secrets.newSecret();
    const hash = this.hashOf(token);
    this.tokens.set(hash, context);
    return { token, hash };
  }

  // The hash a run's row keeps of its token, in hex as a Runner's.
  hashOf(token: string): string {
    return this.secrets.hashOf(token, this.config.tokenKey, 'hex');
  }

  // A token an earlier process of the service issued, for a run the Runner reports it still holds,
  // its hash checked against the run's row before.
  register(token: string, context: RunContext): void {
    this.tokens.set(this.hashOf(token), context);
  }

  // The run of a token sent by this Runner; null for a token of no run it holds.
  resolve(token: string, runner: PairedRunnerRef): RunContext | null {
    const context = this.tokens.get(this.hashOf(token)) ?? null;
    return context !== null && this.followers.holds(runner.userId, context.runId) ? context : null;
  }

  revoke(token: string): void {
    this.tokens.delete(this.hashOf(token));
  }
}
