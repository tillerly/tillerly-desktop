import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { OUTSIDE_LINK_SCHEME, OUTSIDE_PAGES } from '../runner-app.constants';

// The page of the dashboard's window a link names (D180): a link from outside —
// tillerly://join#… and tillerly://password#… alone, their fragment kept, never a query: a link opens a
// page, never acts —, and a notification's link (D158), the control plane's URL of the page, of which
// the window takes the path.
@Injectable()
export class DashboardLinksUtils {
  // What an outside link's own path may be: none, or a slash (tillerly://join#…, tillerly://join/#…).
  private readonly bare: ReadonlySet<string> = new Set(['', '/']);

  constructor(private readonly optional: OptionalUtils) {}

  // The path of the page an outside link opens, or none for a link of another scheme or page.
  outsidePathOf(link: string): string | null {
    return (
      this.optional
        .listOf(this.parsed(link))
        .filter((url) => url.protocol === `${OUTSIDE_LINK_SCHEME}:` && this.bare.has(url.pathname))
        .flatMap((url) =>
          this.optional
            .listOf(OUTSIDE_PAGES[url.host.toLowerCase()])
            .map((page) => `${page}${url.hash}`),
        )
        .at(0) ?? null
    );
  }

  // The path, query and fragment of a page of the control plane: the window opens it on its own origin.
  pathOf(link: string): string {
    return (
      this.optional
        .listOf(this.parsed(link))
        .map((url) => `${url.pathname}${url.search}${url.hash}`)
        .at(0) ?? '/'
    );
  }

  private parsed(link: string): URL | null {
    return URL.canParse(link) ? new URL(link) : null;
  }
}
