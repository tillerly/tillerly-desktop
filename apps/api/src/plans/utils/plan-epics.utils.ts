import { Injectable } from '@nestjs/common';
import { TRAILING_SLASHES } from '../../common/common.constants';
import { ErrorUtils } from '../../common/utils/error.utils';
import type { EpicSearch, SitedRepository } from '../plans.interface';
import type { TrackerEpic } from '../../connectors/trackers/trackers.types';
import type { PlanEpicsView } from '../plans.types';

// Where a plan's epic is chosen from: the open epics of the projects its repositories' Tickets
// connectors name, one search per site of a tracker. A repository with no Tickets connector, whose
// site is not known, or whose Tickets name no project, adds none.
@Injectable()
export class PlanEpicsUtils {
  constructor(private readonly errors: ErrorUtils) {}

  // One search per tracker and site, with each project named once, in the repositories' order.
  searchesOf(repositories: readonly SitedRepository[]): EpicSearch[] {
    const searches = new Map<string, EpicSearch>();
    for (const { tickets, siteUrl } of repositories) {
      const tracker = tickets?.tracker;
      const projectKey = tickets?.projectKey;
      if (!tracker || !siteUrl || !projectKey) {
        continue;
      }
      const site = siteUrl.replace(TRAILING_SLASHES, '');
      const id = `${tracker} ${site}`;
      const search = searches.get(id) ?? { tracker, siteUrl: site, projectKeys: [] };
      searches.set(id, {
        tracker: search.tracker,
        siteUrl: search.siteUrl,
        projectKeys: Array.from(new Set(search.projectKeys.concat(projectKey))),
      });
    }
    return Array.from(searches.values());
  }

  // The epics of each site that answered, in the order of the searches, each key once; the sites
  // that failed, with why.
  outcomesOf(
    searches: readonly EpicSearch[],
    settled: readonly PromiseSettledResult<TrackerEpic[]>[],
  ): PlanEpicsView {
    return searches.reduce<PlanEpicsView>(
      (view, { tracker, siteUrl }, index) => {
        const result = settled[index];
        return result?.status === 'fulfilled'
          ? {
              ...view,
              epics: [
                ...view.epics,
                ...result.value.filter((epic) => !view.epics.some((seen) => seen.key === epic.key)),
              ],
            }
          : {
              ...view,
              failures: [
                ...view.failures,
                { tracker, siteUrl, message: this.errors.messageOf(result?.reason) },
              ],
            };
      },
      { epics: [], failures: [] },
    );
  }
}
