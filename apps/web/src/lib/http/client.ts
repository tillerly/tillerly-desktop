import type { ErrorAnswer } from '@tillerly/contracts/common/common.types';
import { DESKTOP_UPDATE_REQUIRED } from '@tillerly/contracts/desktop-versions/desktop-versions.constants';
import type { UpdateRequiredAnswer } from '@tillerly/contracts/desktop-versions/desktop-versions.types';
import { requestPathOf } from './tenant';

// The dashboard's one HTTP client (D178): every request to the API, in the tenant it shows, its
// refusals as ApiError, and the query strings it sends.
//
// The codes of the failures the dashboard meets before the API answers: they have no API body.
export const CLIENT_ERROR_CODES = {
  network: 'NETWORK',
  unreadable: 'UNREADABLE_RESPONSE',
} as const;

// Every failure of a request: the API's refusal ({ code, message }), or one of CLIENT_ERROR_CODES.
// The dashboard shows the sentence of `code` in the errors bundle when it has one, else `message`,
// the API's English sentence (ErrorNotice). The issues of a body the pipe refused are not kept: a
// form refuses what the schema would, before sending.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// The rejection of a write a page awaits (`mutateAsync(…).then(done, saidBeside)`): a refusal of the
// API is said beside the control by its mutation's error, so nothing more is owed here; anything
// else is a bug, and is thrown again rather than swallowed.
export const saidBeside = (failure: unknown): void => {
  if (failure instanceof ApiError) return;
  throw failure;
};

// Tillerly Desktop under the minimum the API supports (D173): a 426 on any request, naming the
// version it sent and the one it must reach, which the update screen says.
export class UpdateRequiredError extends ApiError {
  constructor(
    status: number,
    message: string,
    readonly version: string,
    readonly minimum: string,
  ) {
    super(status, DESKTOP_UPDATE_REQUIRED, message);
    this.name = 'UpdateRequiredError';
  }
}

export type SearchValue = string | number | boolean | undefined;

const isErrorAnswer = (body: unknown): body is ErrorAnswer =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as Partial<ErrorAnswer>).code === 'string' &&
  typeof (body as Partial<ErrorAnswer>).message === 'string';

const readBody = (status: number, text: string): unknown => {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch (error) {
    // A response the dashboard cannot read is our bug: loud in the console, an ordinary error on screen.
    console.error('The API answered something that is not JSON', {
      status,
      text: text.slice(0, 200),
      error,
    });
    throw new ApiError(
      status,
      CLIENT_ERROR_CODES.unreadable,
      `The API answered ${status} with something that is not JSON`,
    );
  }
};

const isUpdateRequired = (body: ErrorAnswer): body is UpdateRequiredAnswer =>
  body.code === DESKTOP_UPDATE_REQUIRED &&
  typeof (body as Partial<UpdateRequiredAnswer>).version === 'string' &&
  typeof (body as Partial<UpdateRequiredAnswer>).minimum === 'string';

const errorOf = (response: Response, body: ErrorAnswer): ApiError =>
  isUpdateRequired(body)
    ? new UpdateRequiredError(response.status, body.message, body.version, body.minimum)
    : new ApiError(response.status, body.code, body.message);

const refusalOf = (response: Response, body: unknown): ApiError =>
  isErrorAnswer(body)
    ? errorOf(response, body)
    : new ApiError(
        response.status,
        CLIENT_ERROR_CODES.unreadable,
        `${response.status} ${response.statusText}`,
      );

const send = async (method: string, path: string, body?: object): Promise<Response> => {
  try {
    return await fetch(`/api${requestPathOf(path)}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError(
      0,
      CLIENT_ERROR_CODES.network,
      error instanceof Error ? error.message : String(error),
    );
  }
};

// The one place the dashboard calls fetch, in the tenant it shows (D174). The type of the answer is the contract's, given by the
// feature's api.ts: the compiler checks the shapes, nothing re-validates them at run time.
const request = async <T>(method: string, path: string, body?: object): Promise<T> => {
  const response = await send(method, path, body);
  if (response.status === 204) {
    return undefined as T;
  }
  const parsed = readBody(response.status, await response.text());
  if (!response.ok) {
    throw refusalOf(response, parsed);
  }
  return parsed as T;
};

export const http = {
  get: <T>(path: string) => request<T>('GET', path),
  // The API takes a JSON body on every write, an empty one included: the local access policy
  // refuses a write that is not JSON.
  post: <T>(path: string, body: object = {}) => request<T>('POST', path, body),
  put: <T>(path: string, body: object) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: object) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

// A query string from the defined values only, in their order: '' when none is defined.
export const searchParams = (params: Record<string, SearchValue>): string => {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string | number | boolean] => entry[1] !== undefined,
  );
  return entries.length === 0
    ? ''
    : `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()}`;
};
