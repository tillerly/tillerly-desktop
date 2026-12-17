// The headers every JSON request carries, each as its name and its value: what it accepts, and what
// its body is when it sends one.
export const VENDOR_JSON_ACCEPT: [string, string] = ['Accept', 'application/json'];
export const VENDOR_JSON_CONTENT_TYPE: [string, string] = ['Content-Type', 'application/json'];

// What a vendor answers for what it does not have, or does not show the credential.
export const VENDOR_NOT_FOUND_STATUS = 404;

// The whole size of a resource a vendor answered a range of: the total of
// `Content-Range: bytes <start>-<end>/<total>`.
export const VENDOR_CONTENT_RANGE_TOTAL = /\/(\d+)\s*$/;

// A byte inside a UTF-8 character, not its first (10xxxxxx), and how many a character has at most: a
// tail cut at a byte skips those it begins with, so that it begins on a character.
export const UTF8_CONTINUATION_MASK = 0xc0;
export const UTF8_CONTINUATION = 0x80;
export const UTF8_MAX_CONTINUATIONS = 3;

// The word of a vendor's credential, in the sentences of its connection's failures (D196): a token
// alone, or a credential (an email and a token, a key).
export const VENDOR_TOKEN = 'token';
export const VENDOR_CREDENTIAL = 'credential';
