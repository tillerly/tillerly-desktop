import { Injectable } from '@nestjs/common';

@Injectable()
export class SiteUrlUtils {
  // A site's URL as it is compared and keyed: without its trailing slashes, in any case; empty
  // for no site.
  keyOf(url: string | null): string {
    return (url ?? '').trim().replace(/\/+$/, '').toLowerCase();
  }
}
