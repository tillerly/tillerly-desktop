import type { FakeRoute } from './http.interface';

// A door read once: its method, the names of its parameters in order, and the pattern of its path.
export interface CompiledDoor {
  route: FakeRoute;
  method: string;
  names: readonly string[];
  pattern: RegExp;
}
