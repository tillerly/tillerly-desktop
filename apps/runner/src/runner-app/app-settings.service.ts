import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { JsonFileService } from '../common/json-file.service';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { API_FOLDER, ENDPOINT_FILE } from '../service/api/api-service.constants';
import { releaseSchema } from './dashboard/dashboard.validators';
import { APP_OPTIONS, APP_SETTINGS_FILE, RELEASE_FILE } from './runner-app.constants';
import type { ControlPlaneFacts, ControlPlaneRule } from './runner-app.interface';
import type { AppOptions, ControlPlaneSource } from './runner-app.types';
import { appSettingsSchema } from './runner-app.validators';

// The control plane Tillerly Desktop signs in to and pairs its Runner with (D180, D184), the first
// source that holds: --url — development, the fake control plane, the
// tests —; this machine's API — the application installed always, and, not installed, when an API's
// service kept its URL in the data folder (<dataDir>/api/endpoint.json: the end-to-end tests' local
// stack) —, whose URL is known once it answers (LocalApiService); the release's (bundle/app/release.json,
// "your organization", the hosted one's); an app.json an earlier version wrote, read and never
// written again. A later start's --url is used from then on, never saved.
@Injectable()
export class AppSettingsService implements OnModuleInit {
  readonly controlPlane = new BehaviorSubject<string | null>(null);
  private source: ControlPlaneSource = 'none';

  private readonly sources: readonly ControlPlaneRule[] = [
    { holds: (facts) => facts.given !== null, source: 'given', url: (facts) => facts.given },
    {
      holds: (facts) => facts.packaged || facts.endpointKept,
      source: 'this_machine',
      url: () => null,
    },
    { holds: (facts) => facts.release !== null, source: 'release', url: (facts) => facts.release },
    { holds: (facts) => facts.saved !== null, source: 'saved', url: (facts) => facts.saved },
  ];

  // What this machine's API answering does to the control plane: it becomes its URL only while the
  // control plane is this machine's — a later --url keeps its own.
  private readonly reachings: Readonly<Record<`${boolean}`, (url: string) => void>> = {
    true: (url) => this.controlPlane.next(url),
    false: () => undefined,
  };

  constructor(
    private readonly files: JsonFileService,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    @Inject(RELEASE_FILE) private readonly release: string,
  ) {}

  onModuleInit(): void {
    const facts = this.factsOf();
    const rule = this.sources.find((row) => row.holds(facts));
    this.source = rule?.source ?? 'none';
    this.controlPlane.next(rule?.url(facts) ?? null);
  }

  private factsOf(): ControlPlaneFacts {
    return {
      given: this.options.url,
      packaged: this.options.packaged,
      endpointKept: existsSync(join(this.config.dataDir, API_FOLDER, ENDPOINT_FILE)),
      release: this.files.read(this.release, releaseSchema)?.controlPlane ?? null,
      saved:
        this.files.read(join(this.config.dataDir, APP_SETTINGS_FILE), appSettingsSchema)
          ?.controlPlane ?? null,
    };
  }

  // Whether the control plane is this machine's API: the application then starts it, signs in
  // with no password and shows its start (LocalApiService).
  thisMachine(): boolean {
    return this.source === 'this_machine';
  }

  // This machine's API answering at its URL.
  reached(url: string): void {
    this.reachings[`${this.thisMachine()}`](url);
  }

  // The control plane a later start named (--url), from now on and until the application quits.
  use(controlPlane: string): void {
    this.source = 'given';
    this.controlPlane.next(controlPlane);
  }
}
