// The types of e2e-ports.mjs, for the stack and the test that import it in TypeScript.

export declare const PORTS: Readonly<{
  api: number;
  dashboard: number;
  vendors: number;
  admin: number;
}>;

export declare function takenPortsOf(ports: readonly number[]): Promise<number[]>;
export declare function portsRefusalOf(taken: readonly number[]): string | null;
