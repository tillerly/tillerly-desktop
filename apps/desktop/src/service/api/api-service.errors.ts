import { RejectedError } from '../../common/domain-error';
import type { StartFailureKind } from './api-service.types';

// The API's service is the application's: development runs its API with npm run dev, and has
// no PostgreSQL nor API bundled to run.
export class ApiServiceOutsideApplication extends RejectedError {
  readonly code = 'API_SERVICE_OUTSIDE_APPLICATION';
  constructor() {
    super(
      "The API's service is Tillerly Desktop's: run it from the application installed. In development, npm run dev runs the API.",
    );
  }
}

// A start of the API's service that failed: what failed and the first line of why, written into
// start-failure.json.
export class ApiStartFailed extends RejectedError {
  readonly code = 'API_START_FAILED';
  constructor(
    readonly failed: StartFailureKind,
    readonly firstLine: string,
  ) {
    super(firstLine);
  }
}
