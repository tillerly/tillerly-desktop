// The units of time, in milliseconds, that the formatters read. The package's own copy of the API's
// (apps/api/src/common/common.constants.ts): a package imports no application (D178), and generic
// code is each package's own (CLAUDE.md).
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
