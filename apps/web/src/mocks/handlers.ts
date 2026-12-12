import type { ErrorAnswer } from '@tillerly/contracts/common/common.types';
import { http, HttpResponse, type HttpHandler, type JsonBodyType } from 'msw';
import { pathInTenant } from '@/lib/http/tenant';

// The API as the dashboard's tests answer it (MSW): the tenant every test acts in, the address a
// request reaches, a GET answered with a body typed by the API's contract, a refusal in the API's
// words — and no default answer: a test states what the API says.
//
// The tenant every test acts in, shown before each test (test/setup.ts): the organization of
// meView() (mocks/fixtures/members.ts), Acme.
export const TENANT_OF_THE_TESTS = 'org-acme';

// The address a request of lib/http reaches in the tests, where the API serves it (D174): a route
// of the work under the tenant of the tests, /api/tenants/<tenant><path>; a route of the person as
// it is, /api<path>.
export const apiUrl = (path: string): string =>
  `${window.location.origin}/api${pathInTenant(path, TENANT_OF_THE_TESTS)}`;

// A GET answered with a body typed by the API's contract (get<RunDetailView>(…)): a fixture that
// drifts from a view fails the type-check before it fails a test.
export const get = <T extends JsonBodyType>(path: string, body: T): HttpHandler =>
  http.get(apiUrl(path), () => HttpResponse.json(body));

// A refusal, in the API's words: { code, message } with its status.
export const refusal = (status: number, body: ErrorAnswer) =>
  HttpResponse.json({ ...body }, { status });

// No default answers: a test states what the API says for the page it renders.
export const handlers: HttpHandler[] = [];
