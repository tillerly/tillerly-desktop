import type { ErrorAnswer } from '@tillerly/contracts/common/common.types';
import { http, HttpResponse, type HttpHandler, type JsonBodyType } from 'msw';

// What a test states the API answers (MSW): the address a request of lib/http reaches, a GET
// answered with a body typed by the contract, and a refusal in the API's words.
//
// The address a request of lib/http reaches in the tests.
export const apiUrl = (path: string): string => `${window.location.origin}/api${path}`;

// A GET answered with a body typed by the API's contract (get<RunDetailView>(…)): a fixture that
// drifts from a view fails the type-check before it fails a test.
export const get = <T extends JsonBodyType>(path: string, body: T): HttpHandler =>
  http.get(apiUrl(path), () => HttpResponse.json(body));

// A refusal, in the API's words: { code, message } with its status.
export const refusal = (status: number, body: ErrorAnswer) =>
  HttpResponse.json({ code: body.code, message: body.message }, { status });
