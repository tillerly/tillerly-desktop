import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { DASHBOARD_HOME, OUTSIDE_LINK_SCHEME, OUTSIDE_PAGES } from '../runner-app.constants';

// The page of the dashboard's window a link names (D180): a link from outside —
// tillerly://join#… and tillerly://password#… alone, their fragment kept, never a query: a link opens a
// page, never acts —, and a notification's link (D158), the control plane's URL of the page, of which
// the window takes the path. And where Open Tillerly takes the window: its root, from a page a link opened.
@Injectable()
export class DashboardLinksUtils {
  // What an outside link's own path may be: none, or a slash (tillerly://join#…, tillerly://join/#…).
  private readonly bare: ReadonlySet<string> = new Set(['', '/']);
  // The pages a link from outside opens, by their paths.
  private readonly outside: ReadonlySet<string> = new Set(Object.values(OUTSIDE_PAGES));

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
    const url = this.parsed(link);
    if (url === null) {
      return DASHBOARD_HOME;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  }

  // Where Open Tillerly and the Dock's icon take the dashboard's window, by the path it shows: its root
  // from a page a link from outside opened — which offers no way into the dashboard —, else nowhere, the
  // window as it is.
  openedFrom(shown: string | null): string | null {
    if (shown === null || !this.outside.has(shown)) {
      return null;
    }
    return DASHBOARD_HOME;
  }

  private parsed(link: string): URL | null {
    return URL.canParse(link) ? new URL(link) : null;
  }
}
