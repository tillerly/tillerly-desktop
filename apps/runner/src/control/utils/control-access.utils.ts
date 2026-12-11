import { Injectable } from '@nestjs/common';
import { CONTROL_NOT_ALLOWED, CONTROL_NOT_FOUND, CONTROL_ROUTES } from '../control.constants';
import type {
  ControlRefusal,
  ControlRequest,
  ControlRouteMatch,
  ControlRule,
} from '../control.interface';

// What the control socket refuses (D157; its writes since D160): the first rule a request does
// not meet — a path it serves, then the method that path takes. Who may ask is the socket's mode; what
// may be asked, these.
@Injectable()
export class ControlAccessUtils {
  private readonly rules: readonly ControlRule[] = [
    {
      holds: (request) => CONTROL_ROUTES.some((route) => route.path.test(request.path)),
      refusal: CONTROL_NOT_FOUND,
    },
    { holds: (request) => this.routeOf(request) !== null, refusal: CONTROL_NOT_ALLOWED },
  ];

  refusalOf(request: ControlRequest): ControlRefusal | null {
    return this.rules.find((rule) => !rule.holds(request))?.refusal ?? null;
  }

  // The route a request asks for, by its method and its path, and the id its path names.
  routeOf(request: ControlRequest): ControlRouteMatch | null {
    return (
      CONTROL_ROUTES.flatMap((route) =>
        [request.path.match(route.path)]
          .filter((match): match is RegExpMatchArray => match !== null)
          .filter(() => route.method === request.method)
          .map((match) => ({ key: route.key, id: match[1] ?? null })),
      ).at(0) ?? null
    );
  }
}
