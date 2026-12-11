import type { TenantSeed } from './world.interface';

// One domain's state in each tenant, built from the example the first time a tenant is read and again
// after a reset: the memory the writes change while the process lives (D172).
export class TenantStore<State> {
  private readonly states = new Map<string, State>();

  constructor(
    private readonly seedOf: (tenantId: string) => TenantSeed,
    private readonly build: (seed: TenantSeed) => State,
  ) {}

  of(tenantId: string): State {
    const kept = this.states.get(tenantId);
    if (kept !== undefined) return kept;
    const built = this.build(this.seedOf(tenantId));
    this.states.set(tenantId, built);
    return built;
  }

  reset(): void {
    this.states.clear();
  }
}
