import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { meViewSchema } from '../../src/members/members.validators';
import type { IsolationApp } from '../isolation/isolation-app';

// A person's own way in over HTTP (D174), on the service started whole: what the registrations,
// the resets and an organization registered answer, read as the browser would.

// What the specs of a person's own way in share over HTTP (D174): a new email of nobody, a call
// posted or read with the sign-in's cookie, its body parsed with its schema, who it signed in, and
// a person registered.
//
// A password of these tests, no secret.
export const PASSWORD = 'a password of the registrations';

// What a call was answered: its status, its body as text, the sign-in's cookie it set, its Retry-After.
export interface Called {
  status: number;
  text: string;
  cookie: string;
  retryAfter: string | null;
}

// A new email, of nobody yet.
export const newEmail = (prefix: string): string =>
  `${prefix}-${randomUUID().slice(0, 8)}@acme.example`;

const calledOf = async (response: Response): Promise<Called> => ({
  status: response.status,
  text: await response.text(),
  cookie: (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '',
  retryAfter: response.headers.get('retry-after'),
});

// A POST with a JSON body and the dashboard's Origin, signed in by the cookie when one is given.
export const post = async (
  app: IsolationApp,
  path: string,
  body: object,
  cookie = '',
): Promise<Called> =>
  calledOf(
    await fetch(`${app.base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        Origin: new URL(app.config.dashboardUrl).origin,
      },
      body: JSON.stringify(body),
    }),
  );

// A GET signed in by the cookie.
export const get = async (app: IsolationApp, path: string, cookie: string): Promise<Called> =>
  calledOf(await fetch(`${app.base}${path}`, { headers: { Cookie: cookie } }));

// The JSON of an answer, read with its schema.
export const bodyOf = <Schema extends z.ZodType>(schema: Schema, called: Called): z.infer<Schema> =>
  schema.parse(JSON.parse(called.text));

// Who the cookie signs in (GET /api/me).
export const meOf = async (app: IsolationApp, cookie: string) =>
  bodyOf(meViewSchema, await get(app, '/api/me', cookie));

// A person registered with the code sent to their email: the cookie of the sign-in it began.
export const registered = async (app: IsolationApp, email: string): Promise<string> => {
  const sent = app.mails.to(email).length;
  await post(app, '/api/registrations', { email, name: 'A registered person', password: PASSWORD });
  const code = await app.mails.codeFor(email, sent + 1);
  return (await post(app, '/api/registrations/verify', { email, code, password: PASSWORD })).cookie;
};
