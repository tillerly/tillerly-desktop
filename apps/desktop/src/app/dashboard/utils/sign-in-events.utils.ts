import { Injectable } from '@nestjs/common';
import { SIGN_IN_ROUTES, SIGN_OUT_ROUTE, SIGNED_OUT_STATUS } from '../dashboard.constants';
import type { AnsweredRoute, ForwardedRoute, SignInEventRule } from '../dashboard.interface';
import type { SignInEvent } from '../dashboard.types';

// What an answer of the control plane says of the desktop sign-in (D180), the first rule
// that holds: a token issued by one of the five routes that begin a sign-in — one on any other route is
// stripped and never kept —; the sign-in ended (401), its token
// forgotten; the person signed out (a DELETE /api/sign-in answered 2xx); else nothing.
@Injectable()
export class SignInEventsUtils {
  private readonly rules: readonly SignInEventRule[] = [
    {
      holds: (answered) => answered.token !== null && this.beginsSignIn(answered.route),
      event: 'issued',
    },
    { holds: (answered) => answered.status === SIGNED_OUT_STATUS, event: 'ended' },
    {
      holds: (answered) => this.is(answered.route, SIGN_OUT_ROUTE) && this.succeeded(answered),
      event: 'signed_out',
    },
  ];

  eventOf(answered: AnsweredRoute): SignInEvent {
    return this.rules.find((rule) => rule.holds(answered))?.event ?? 'none';
  }

  // Whether a route begins a sign-in: the machine's name goes with it.
  beginsSignIn(route: ForwardedRoute): boolean {
    return SIGN_IN_ROUTES.some((known) => this.is(route, known));
  }

  private is(route: ForwardedRoute, known: ForwardedRoute): boolean {
    return route.method === known.method && route.path === known.path;
  }

  private succeeded(answered: AnsweredRoute): boolean {
    return answered.status >= 200 && answered.status < 300;
  }
}
