import { Injectable } from '@nestjs/common';
import { assertFound } from '../../../../common/assert';
import { TRAILING_SLASHES } from '../../../../common/common.constants';
import type { DomainError } from '../../../../common/domain-error';
import type { ClientConnection } from '../../../../connectors/vendors/vendors.interface';
import { VendorFailureSentencesUtils } from '../../../../connectors/vendors/utils/vendor-failure-sentences.utils';
import { BuildkiteFailureStrategy } from '../buildkite-failure.strategy';
import { VendorConnections } from '../../../../connectors/vendors/vendor-connections.port';
import { CiError } from '../../../../connectors/ci/ci.errors';
import { BUILDKITE_CONNECTOR_KEY } from '../buildkite.constants';
import type { OwnerRef } from '../../../../tenancy/tenancy.interface';

// The member's Buildkite connection, shared by the build client and the log reader (D163): the
// `buildkite` connector's URL and the headers of its credential (D31), refused in Buildkite's words
// when there is none, it expired, or the URL — which names the organization — is not saved.
@Injectable()
export class BuildkiteConnectionUtils {
  constructor(
    private readonly connections: VendorConnections,
    private readonly sentences: VendorFailureSentencesUtils,
    private readonly strategy: BuildkiteFailureStrategy,
  ) {}

  // Whether the member's Buildkite connector has a credential and a URL: a provider without one is
  // not asked for its builds (D31), and a Fix the build session waits for it.
  async isConfigured(owner: OwnerRef): Promise<boolean> {
    const connector = await this.connections.presenceOf(owner, BUILDKITE_CONNECTOR_KEY);
    return Boolean(connector?.hasCredential && connector.url);
  }

  async connect(owner: OwnerRef): Promise<ClientConnection> {
    const { url, headers } = await this.connections.forUse(
      owner,
      BUILDKITE_CONNECTOR_KEY,
      this.sentences.connectionOf(this.strategy, null),
    );
    const baseUrl = assertFound(url, () => this.noUrl());
    return { baseUrl: baseUrl.replace(TRAILING_SLASHES, ''), headers };
  }

  // The error of a request that never reached Buildkite, for its builds and its logs alike.
  unreachableOf(): (cause: string) => DomainError {
    return this.sentences.unreachableOf(this.strategy, null);
  }

  private noUrl(): CiError {
    return new CiError(
      'Buildkite has no URL saved: on the Connectors page, write https://api.buildkite.com/v2/organizations/<slug> in its API URL field and press the Save beside it',
    );
  }
}
