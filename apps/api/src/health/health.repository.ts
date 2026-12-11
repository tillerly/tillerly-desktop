import type { ServiceHealthView } from './health.types';

// Whether the database answers (D125).
export abstract class HealthRepository {
  abstract databaseHealth(): Promise<ServiceHealthView>;
}
