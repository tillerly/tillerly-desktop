import { join, resolve } from 'node:path';
import type { ApiPaths } from './api-paths.interface';

// Where the API's own files are, beside its code (`API_PATHS`, `loadApiPaths`): the actors' prompts
// and the providers' guides.
export const API_PATHS = Symbol('API_PATHS');

// Where the API's own files are, beside its code: the actors' prompts (apps/api/prompts) and the
// providers' fragments of them, read from their sources (apps/api/src/providers/<vendor>/prompts)
// — the compiler copies no markdown, and the API runs from its repository's checkout —, found
// from the API's code, where AppConfig's are in the data directory. The API serves no dashboard (D106).
export const loadApiPaths = (): ApiPaths => ({
  promptsDir: resolve(join(__dirname, '..', '..', 'prompts')),
  providersDir: resolve(join(__dirname, '..', '..', 'src', 'providers')),
});
