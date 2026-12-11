import { setupServer } from 'msw/node';
// The API of the tests: no default answer, each test states what the API says (server.use(...)).
export const server = setupServer();
