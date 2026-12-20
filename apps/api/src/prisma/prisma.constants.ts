// How many times a transaction is run when PostgreSQL refuses it for a conflict with another one run
// at the same time (a serialization failure or a deadlock, P2034, D111): then the caller is answered
// BUSY_TRY_AGAIN (D122). Eight, so that 24 people of one organization joining at once all pass
// (joins-at-once.spec.ts): with five, one in 24 did not.
export const TRANSACTION_ATTEMPTS = 8;

// The pause before a transaction runs again after a conflict (D122): at random below a bound,
// so that the transactions that conflicted do not run again together, and the bound doubled with each
// conflict, from the first to the most, so that a crowd thins.
export const TRANSACTION_PAUSE_FIRST_MS = 20;
export const TRANSACTION_PAUSE_MOST_MS = 500;

// How many seconds a caller of a transaction that conflicted every time waits before it asks again.
export const BUSY_RETRY_AFTER_SECONDS = 1;

// The SQLSTATE of a trigger's RAISE EXCEPTION with no code of its own (raise_exception).
export const RAISED_BY_TRIGGER = 'P0001';

// What every connection of the API's pool starts its session with: the time zone UTC. The driver
// writes an instant as text with no zone, which PostgreSQL reads in the session's zone, and reads a
// relation's instant back as JSON in that zone: a database whose zone is the machine's — the cluster
// of Tillerly on a person's machine, born with no zone of its own — stored every instant the machine's
// offset off, and answered a relation's an hour away from a column's (D214).
export const DATABASE_SESSION_OPTIONS = '-c TimeZone=UTC';
