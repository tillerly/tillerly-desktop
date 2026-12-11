import { Injectable } from '@nestjs/common';
import type { RepositoryNameInput } from '../projects.interface';

// The name of a repository in a ticket's summary. A repository named after the code host's owner of
// it ("acme/acme-payments") is called without that owner ("payments"): the prefix repeats what every
// repository of the owner shares. Any other name is kept as it is.
@Injectable()
export class RepositoryNameUtils {
  shortNameOf({ name, codeHostRepo }: RepositoryNameInput): string {
    const owner = codeHostRepo?.split('/')[0]?.trim().toLowerCase() ?? '';
    const prefix = `${owner}-`;
    return owner && name.toLowerCase().startsWith(prefix) && name.length > prefix.length
      ? name.slice(prefix.length)
      : name;
  }
}
