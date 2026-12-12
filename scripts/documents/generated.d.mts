// The types of generated.mjs, for the test that imports it in TypeScript.

export interface GraphNode {
  id: string;
  title: string;
  kind: string;
  owns: string;
  path: string;
  code: string[];
}

export interface GraphEdge {
  from: string;
  to: string;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GeneratorInput {
  graph: Graph;
  files: string[];
  readText: (path: string) => string;
  scripts: Record<string, string>;
  sentences: Record<string, string>;
}

export interface MissingRow {
  path: string;
  reason: string;
}

export interface Generated {
  documents: Map<string, string>;
  missing: MissingRow[];
  commandProblems: string[];
}

export declare const GENERATED: string;
export declare const GRAPH_FILE: string;
export declare const COMMANDS_FILE: string;
export declare const COMMANDS_JSON: string;
export declare const generatedOf: (id: string) => string;
export declare const commandProblemsOf: (
  scripts: Record<string, string>,
  sentences: Record<string, string>,
) => string[];
export declare const generatedDocuments: (input: GeneratorInput) => Generated;
