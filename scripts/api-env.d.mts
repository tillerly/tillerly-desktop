// The types of api-env.mjs, for the API's tests and the end-to-end stack, which import it in TypeScript.

export declare function mainCheckoutOf(checkout: string): string;
export declare function apiEnvFileOf(checkout: string): string;
export declare function apiEnvValueOf(checkout: string, name: string): string | undefined;
