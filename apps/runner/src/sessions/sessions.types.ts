// How a platform's sandbox reads a name of any folder (`/**/.env`): as a glob, which it matches against
// every path (macOS's Seatbelt); or not at all, so that the files must be named by their paths — Claude
// Code's sandbox on Linux skips a glob whose part before its first wildcard is `/` (D113).
export type SandboxNames = 'globs' | 'paths';
