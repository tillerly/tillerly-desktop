import type { CallerKind } from '../../src/http/http.types';

// Who makes an example's call: the example person signed in, the Runner paired, or nobody.
export type ExampleCaller = CallerKind;
