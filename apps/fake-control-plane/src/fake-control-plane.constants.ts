// The fake's own port (D172): beside the API's 4100, Vite's 5173 and 5174, and the end-to-end stack's
// 4191–4194, so that it runs while `npm run dev` does.
export const FAKE_PORT = 4180;

// The variable that names another port, as --port does.
export const FAKE_PORT_VARIABLE = 'TILLERLY_FAKE_PORT';
