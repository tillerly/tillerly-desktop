import { setupServer } from 'msw/node';
import { handlers } from './handlers';

// The API of the tests: the default handlers answer, a test overrides one with server.use(...).
export const server = setupServer(...handlers);
