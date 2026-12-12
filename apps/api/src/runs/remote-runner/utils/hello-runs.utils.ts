import { Injectable } from '@nestjs/common';
import type { HelloRuns, HelloRunsFacts } from '../remote-runner.interface';

// A Runner's hello's runs sorted into lost, taken up, to stop and unknown, for the API's side of
// the link (RemoteRunner).
@Injectable()
export class HelloRunsUtils {
  // What a Runner's hello means for each run, by what this process knows of it: a run followed here
  // that the Runner does not report is lost; one it reports is taken up again; one this process ended
  // while the Runner was away is to be stopped; any other run is unknown here (an earlier process of
  // the API handed it over).
  sort({ reported, followed, released }: HelloRunsFacts): HelloRuns {
    const reportedIds = new Set(reported.map(({ runId }) => runId));
    return {
      lost: [...followed].filter((runId) => !reportedIds.has(runId)),
      takenUp: reported.filter(({ runId }) => followed.has(runId)).map(({ runId }) => runId),
      stopped: reported.filter(({ runId }) => released.has(runId)).map(({ runId }) => runId),
      unknown: reported.filter(({ runId }) => !followed.has(runId) && !released.has(runId)),
    };
  }
}
