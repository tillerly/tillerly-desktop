import { Injectable } from '@nestjs/common';
import { TRAILING_SLASHES } from '../common.constants';

// A tracker's site's URL as it is compared and keyed, so that a site and its connector are found
// whatever the case and the trailing slashes (in `common/`: no vendor's, D130).
@Injectable()
export class SiteUrlUtils {
  // A site's URL as it is compared and keyed: without its trailing slashes, in any case; empty
  // for no site.
  keyOf(url: string | null): string {
    return (url ?? '').trim().replace(TRAILING_SLASHES, '').toLowerCase();
  }
}
