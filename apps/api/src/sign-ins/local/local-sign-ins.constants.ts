// The route the application's main process signs the person in at, with no password (D185):
// /api/sign-ins/local.
export const LOCAL_SIGN_IN_PATH = 'sign-ins/local';

// The refusal of POST /api/sign-ins/local on an API that has no local secret: a hosted one.
export const LOCAL_SIGN_IN_NOT_FOUND = 'LOCAL_SIGN_IN_NOT_FOUND';

// The refusal of a local secret that is not this machine's.
export const LOCAL_SECRET_REFUSED = 'LOCAL_SECRET_REFUSED';

// The domain of the email the person of a person's machine is given:
// <username>@localhost, as the development seed's developer@localhost.
export const LOCAL_PERSON_DOMAIN = 'localhost';

// The subject of the person of a person's machine: local:<username>.
export const LOCAL_PERSON_SUBJECT_PREFIX = 'local:';

// Every run of characters an email's local part may not hold, as the HTML standard's address reads
// one: an '@', a space, a quote, a parenthesis... (LocalPersonUtils).
export const NOT_OF_A_LOCAL_PART = /[^a-z0-9.!#$%&'*+/=?^_`{|}~-]+/g;
