import { DOOR_PARAMETER, PATH_SEGMENT } from './http.constants';
import type { FakeRoute, MatchedRoute } from './http.interface';
import type { CompiledDoor } from './router.interface';

// Which route a request reaches: its door matched by its method and its path, the door with the
// fewest parameters first (so that /api/tenants/:tenantId/runs/costs is not read as .../runs/:id).
// A route of the work is a tenant's only, its door under /api/tenants/:tenantId (D174): the tenant
// is a parameter of the door like any other, and a path outside it reaches no route of the work.
export class RouterService {
  private readonly doors: CompiledDoor[];

  constructor(routes: readonly FakeRoute[]) {
    this.doors = routes
      .map((route) => this.compiled(route))
      .sort((first, second) => first.names.length - second.names.length);
  }

  match(method: string, path: string): MatchedRoute | null {
    for (const door of this.doors) {
      const values = door.method === method ? door.pattern.exec(path) : null;
      if (values !== null) return { route: door.route, params: this.paramsOf(door.names, values) };
    }
    return null;
  }

  private paramsOf(names: readonly string[], values: RegExpExecArray): ReadonlyMap<string, string> {
    return new Map(names.map((name, index) => [name, decodeURIComponent(values[index + 1] ?? '')]));
  }

  private compiled(route: FakeRoute): CompiledDoor {
    const [method = '', path = ''] = route.door.split(' ');
    return {
      route,
      method,
      names: Array.from(path.matchAll(DOOR_PARAMETER), (match) => match[1]),
      pattern: new RegExp(`^${path.replace(DOOR_PARAMETER, PATH_SEGMENT)}$`),
    };
  }
}
