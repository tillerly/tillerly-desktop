import {
  DOOR_PARAMETER,
  IN_A_TENANT,
  NAMED_APART_IN_A_TENANT,
  NOT_IN_A_TENANT,
  PATH_SEGMENT,
} from './http.constants';
import type { FakeRoute, MatchedRoute } from './http.interface';
import type { CompiledDoor } from './router.interface';

// Which route a request reaches: its door matched by its method and its path, the door with the fewest
// parameters first (so that /api/runs/costs is not read as /api/runs/:id); else, under
// `/api/tenants/<id>/`, the door of the rest of its path, in that tenant — every route of the work but
// those NOT_IN_A_TENANT and those named apart.
export class RouterService {
  private readonly doors: CompiledDoor[];

  constructor(routes: readonly FakeRoute[]) {
    this.doors = routes
      .map((route) => this.compiled(route))
      .sort((first, second) => first.names.length - second.names.length);
  }

  match(method: string, path: string): MatchedRoute | null {
    return this.matchOf(method, path, null) ?? this.twinOf(method, path);
  }

  private twinOf(method: string, path: string): MatchedRoute | null {
    const inTenant = IN_A_TENANT.exec(path);
    const tenantId = inTenant?.[1];
    const rest = inTenant?.[2];
    if (tenantId === undefined || rest === undefined) return null;
    const before = `/api${rest}`;
    return this.hasTwin(before) ? this.matchOf(method, before, decodeURIComponent(tenantId)) : null;
  }

  private hasTwin(path: string): boolean {
    return (
      !NAMED_APART_IN_A_TENANT.has(path) &&
      !NOT_IN_A_TENANT.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
    );
  }

  private matchOf(method: string, path: string, tenantId: string | null): MatchedRoute | null {
    for (const door of this.doors) {
      const values = door.method === method ? door.pattern.exec(path) : null;
      if (values !== null) {
        return { route: door.route, params: this.paramsOf(door.names, values), tenantId };
      }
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
