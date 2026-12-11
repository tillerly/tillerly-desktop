import { Injectable } from '@nestjs/common';
import { RepositoriesFolder } from './repositories-folder.port';
import { ControlPlane } from '../control-plane/control-plane.port';

// The repositories folder of the local edition: the one set on the Projects page, which the Runner
// asks the API for when a job starts (GET /api/runner/configuration). One place: the setting.
@Injectable()
export class ApiRepositoriesFolder extends RepositoriesFolder {
  constructor(private readonly api: ControlPlane) {
    super();
  }

  async path(): Promise<string | null> {
    return (await this.api.configuration()).repositoriesFolder;
  }
}
