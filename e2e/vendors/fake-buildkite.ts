import { REFUSED_TOKEN } from './vendors.constants';
import type { FakeAnswer, FakeBuild } from './vendors.interface';

// Buildkite's REST API as the BuildkiteClient reads it, under an organization's path: the builds of
// the organization on one commit, each with the git remote its pipeline declares — in the pipeline's
// own words, which need not be the project's. The builds are set by the tests through /_control.
export class FakeBuildkite {
  private builds: FakeBuild[] = [];

  reset(): void {
    this.builds = [];
  }

  putBuild(build: FakeBuild): void {
    this.builds = this.builds.filter((each) => each.id !== build.id).concat(build);
  }

  answer(path: string, params: URLSearchParams, authorization: string | undefined): FakeAnswer {
    if (authorization === undefined || authorization === `Bearer ${REFUSED_TOKEN}`) {
      return { status: 401, body: { message: 'Authentication required' } };
    }
    if (path !== '/builds') {
      return { status: 404, body: { message: 'Not Found' } };
    }
    const commit = params.get('commit');
    return {
      status: 200,
      body: this.builds
        .filter((build) => commit === null || build.commit === commit)
        .map((build) => this.buildView(build)),
    };
  }

  private buildView(build: FakeBuild): object {
    return {
      id: build.id,
      number: build.number,
      state: build.state,
      web_url: `https://buildkite.com/acme/${build.pipeline}/builds/${build.number}`,
      commit: build.commit,
      started_at: '2026-11-19T10:00:00.000Z',
      finished_at: '2026-11-19T10:05:00.000Z',
      pipeline: { slug: build.pipeline, name: build.pipeline, repository: build.repository },
    };
  }
}
