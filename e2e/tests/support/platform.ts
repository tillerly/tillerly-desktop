import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { API_URL, PLATFORM_TOKEN_VARIABLE } from '../../stack/stack.constants';
import type { BuiltinPromptBlockRow, CreatedSuperAdminRow } from './support.interface';

// The platform as the specs call it, from the server at the API's own port with the run's platform
// token (D114, D116): a super admin made, any call of the platform API, and the built-in blocks of
// a spec deleted.
//
// A super admin made as the platform makes one (D116): from the server, at the API's own port,
// with the platform's token of the run. Answers the link they choose their password by.
export const createSuperAdmin = async (
  request: APIRequestContext,
  email: string,
  name: string,
): Promise<string> => {
  const token = process.env[PLATFORM_TOKEN_VARIABLE];
  expect(token, 'the platform token of the run').toBeDefined();
  const response = await request.post(`${API_URL}/api/platform/super-admins`, {
    data: { email, name },
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok(), `POST /api/platform/super-admins: ${response.status()}`).toBe(true);
  const created = (await response.json()) as CreatedSuperAdminRow;
  return created.url;
};

// A call of the platform API as the platform makes it (D114): from the server, at the API's own port,
// with the platform's token of the run. Its answer, whatever its status.
export const platformCall = (
  request: APIRequestContext,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  data?: object,
): Promise<APIResponse> => {
  const token = process.env[PLATFORM_TOKEN_VARIABLE];
  expect(token, 'the platform token of the run').toBeDefined();
  return request.fetch(`${API_URL}/api/platform${path}`, {
    method,
    data,
    headers: { Authorization: `Bearer ${token}` },
  });
};

// The built-in blocks whose id starts with a spec's prefix, deleted: the stack's database outlives a
// run, and a block an earlier run left would sit among the ones a spec counts.
export const deleteBuiltinBlocksOf = async (
  request: APIRequestContext,
  prefix: string,
): Promise<void> => {
  const listed = (await (
    await platformCall(request, 'GET', '/prompt-blocks')
  ).json()) as BuiltinPromptBlockRow[];
  await Promise.all(
    listed
      .filter((block) => block.id.startsWith(prefix))
      .map((block) => platformCall(request, 'DELETE', `/prompt-blocks/${block.id}`)),
  );
};
