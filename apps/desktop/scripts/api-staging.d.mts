// The types of api-staging.mjs, for the test that imports it in TypeScript.

export declare const BUNDLED_DEPENDENCIES: string[];
export declare const PRISMA_CLI_ROOTS: string[];
export declare const PRISMA_CLI_LEFT_OUT: string[];
export declare const PRISMA_CLIENT_KEPT: string[];
export declare const POSTGRES_PROGRAMS: string[];
export declare const BUILDER_OS: Record<string, string>;

export interface StagedSizes {
  from: number;
  to: number;
}

export declare function closureOf(
  root: string,
  names: readonly string[],
  leftOut?: readonly string[],
): string[];

export declare function stageApi(options: { repository: string; out: string }): {
  packages: number;
};

export declare function stageModules(options: { repository: string; out: string }): {
  packages: number;
};

export declare function postgresPackageOf(
  repository: string,
  platform: string,
  arch: string,
): string;

export declare function stagePostgres(options: {
  repository: string;
  platform: string;
  arch: string;
  out: string;
}): StagedSizes;

export declare function stageSchemaEngine(options: {
  repository: string;
  platform: string;
  arch: string;
  out: string;
}): Promise<void>;

export declare function sizeOf(folder: string): number;
