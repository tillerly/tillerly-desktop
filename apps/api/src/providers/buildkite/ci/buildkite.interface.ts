// A Buildkite build, as its link names it: the pipeline's slug and the build's number, which the
// REST API reads the build's jobs by (D163). The organization is the connector's, not the link's.
export interface BuildkiteBuildParts {
  pipeline: string;
  number: number;
}
