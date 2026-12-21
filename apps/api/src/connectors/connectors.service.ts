import { Injectable, Logger } from '@nestjs/common';
import { assertFound, assertNoRefusal, raise } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { HarnessesService } from '../harnesses/harnesses.service';
import { CredentialsService } from '../credentials/credentials.service';
import type { CredentialInputBody, CredentialUpdateBody } from '../credentials/credentials.types';
import { Transactions } from '../prisma/transactions';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { ConnectorMapper } from './connector.mapper';
import { ConnectorRepository } from './connector.repository';
import {
  ConnectorHasNoCredential,
  ConnectorInUse,
  ConnectorKeyTaken,
  ConnectorNotFound,
} from './connectors.errors';
import type {
  ConnectorForUse,
  ConnectorRecord,
  ConnectorUpdateFacts,
  IntegratedConnector,
} from './connectors.interface';
import type { CredentialData } from '../credentials/credentials.interface';
import type { CreateConnectorBody, UpdateConnectorBody, ConnectorView } from './connectors.types';
import { ConnectorProbesService } from './probes/connector-probes.service';
import { TicketTrackersService } from './trackers/ticket-trackers.service';
import { ConnectorCatalogueUtils } from './utils/connector-catalogue.utils';
import { ConnectorRulesUtils } from './utils/connector-rules.utils';

// A member's connectors and their credentials, as the Connectors page shows and changes them. What a
// run gets of them is RunConnectorsService's, what the harness reports of them ConnectorHealthService's,
// and the connection test ConnectorProbesService's.
@Injectable()
export class ConnectorsService {
  private readonly logger = new Logger('ConnectorsService');

  constructor(
    private readonly connectors: ConnectorRepository,
    private readonly mapper: ConnectorMapper,
    private readonly credentials: CredentialsService,
    private readonly harnesses: HarnessesService,
    private readonly catalogue: ConnectorCatalogueUtils,
    private readonly probes: ConnectorProbesService,
    private readonly rules: ConnectorRulesUtils,
    private readonly trackers: TicketTrackersService,
    private readonly errors: ErrorUtils,
    private readonly transactions: Transactions,
  ) {}

  // What the start gives every member (ensureDefaults), given now to members just made — a person who
  // joined or registered, their own tenant's and their organization's, an organization's first admin —,
  // so that they have their connectors at once. Their making is committed: a failure is logged and never
  // answered, and the next start gives what is missing.
  async welcome(owners: readonly OwnerRef[]): Promise<void> {
    await this.ensureDefaults(owners).catch((error: unknown) =>
      this.logger.warn(
        `The defaults of members ${owners.map((owner) => owner.memberId).join(', ')} were not all given (the next start gives them): ${this.errors.messageOf(error)}`,
      ),
    );
  }

  // The member's connectors (D30).
  async list(owner: OwnerRef): Promise<ConnectorView[]> {
    const [connectors, harnessKey] = await Promise.all([
      this.connectors.list(owner),
      this.harnesses.selectedKey(owner),
    ]);
    return connectors.map((connector) => this.toView(connector, harnessKey));
  }

  async get(owner: OwnerRef, id: string): Promise<ConnectorView> {
    const [connector, harnessKey] = await Promise.all([
      this.getOrThrow(owner, id),
      this.harnesses.selectedKey(owner),
    ]);
    return this.toView(connector, harnessKey);
  }

  // The connectors of the member a project is given, with the roles each fills; an id of no
  // connector of theirs is left out.
  async integrated(owner: OwnerRef, ids: readonly string[]): Promise<IntegratedConnector[]> {
    return (await this.connectors.findByIds(owner, ids)).map((connector) =>
      this.mapper.toIntegrated(connector),
    );
  }

  // The key is unique per member in the database: a second connector with the same key is refused there.
  async create(input: CreateConnectorBody, owner: OwnerRef): Promise<ConnectorView> {
    assertNoRefusal(this.trackers.kindRefusalOf(input.tracker));
    const id =
      (await this.connectors.create(input, owner)) ?? raise(new ConnectorKeyTaken(input.key));
    return this.get(owner, id);
  }

  async update(owner: OwnerRef, id: string, input: UpdateConnectorBody): Promise<ConnectorView> {
    await this.transactions.run(() => this.change(owner, id, input));
    if (!this.rules.retestsUpdate(input)) return this.get(owner, id);
    return this.check(owner, id);
  }

  // A project that chose it meanwhile keeps it: the foreign key refuses the delete.
  async delete(owner: OwnerRef, id: string): Promise<void> {
    const connector = await this.getOrThrow(owner, id);
    assertNoRefusal(this.rules.deleteRefusal({ connector }));
    assertNoRefusal(
      (await this.connectors.delete(owner, id)) ? null : new ConnectorInUse(connector.name, []),
    );
  }

  // A credential is tried before it is stored (D223): sealed, tested with the connector the way the
  // agents will use it, refused with nothing written when the vendor refuses it — the one stored before
  // stays —, else stored as the ciphertext the test read, and the test's verdict recorded on it.
  async saveCredential(
    owner: OwnerRef,
    id: string,
    input: CredentialInputBody,
  ): Promise<ConnectorView> {
    const connector = await this.forUseOrThrow(owner, id);
    const data = this.credentials.sealFor(connector.authScheme, input);
    const verdict = await this.probes.verdictWith(
      this.mapper.withCredential(connector, this.credentials.candidateOf(data)),
    );
    assertNoRefusal(this.rules.candidateRefusal({ connector, verdict }));
    const stored = await this.transactions.run(() => this.store(connector, data));
    await this.probes.recordOn(stored, verdict);
    return this.get(owner, id);
  }

  async updateCredential(
    owner: OwnerRef,
    id: string,
    input: CredentialUpdateBody,
  ): Promise<ConnectorView> {
    const connector = await this.getOrThrow(owner, id);
    const credential = assertFound(
      connector.credential,
      () => new ConnectorHasNoCredential(connector.name),
    );
    await this.credentials.update(owner, credential.id, input);
    if (!this.rules.retestsCredentialChange(input)) return this.get(owner, id);
    return this.check(owner, id);
  }

  async deleteCredential(owner: OwnerRef, id: string): Promise<ConnectorView> {
    await this.getOrThrow(owner, id);
    await this.credentials.deleteForConnector(id);
    await this.connectors.resetStatus(owner, id);
    return this.get(owner, id);
  }

  // Tests the connector the way the agents will use it, stores the outcome (ConnectorProbesService),
  // and answers the connector as it now is.
  async check(owner: OwnerRef, id: string): Promise<ConnectorView> {
    await this.probes.check(owner, id);
    return this.get(owner, id);
  }

  // Creates the built-in connectors on first start — the catalogue's, every plug-in's in the order
  // of their list —; the human's changes are kept. Every member has the built-in connectors (D30),
  // and only those: one the catalogue dropped is deleted at every start (D167), so that an API
  // still running the code before its removal cannot bring it back for good. One a project still
  // uses is kept, and said.
  async ensureDefaults(owners: readonly OwnerRef[]): Promise<void> {
    const defaults = this.catalogue.defaults();
    const keys = defaults.map((connector) => connector.key);
    for (const owner of owners) {
      for (const connector of defaults) {
        await this.connectors.ensureDefault(connector, owner);
      }
      const kept = await this.connectors.removeRetiredDefaults(owner, keys);
      kept.forEach((key) =>
        this.logger.warn(
          `The built-in connector ${key} is no longer offered, but a project of member ${owner.memberId} still uses it: choose another connector in its configuration`,
        ),
      );
    }
  }

  // The change saved and, once the address moves to another origin, the credential given for the one
  // before deleted with it (D222): one transaction, the connector read inside it, so that the test that
  // follows never sends a token to an address it was not given for.
  private async change(owner: OwnerRef, id: string, input: UpdateConnectorBody): Promise<void> {
    const connector = await this.getOrThrow(owner, id);
    assertNoRefusal(this.rules.updateRefusal({ connector, change: input }));
    await this.connectors.update(owner, id, input);
    await this.dropMovedCredential({ connector, change: input });
  }

  // The credential given for the address before, deleted once the change moves the connector to
  // another origin (D222).
  private async dropMovedCredential(facts: ConnectorUpdateFacts): Promise<void> {
    if (!this.rules.dropsCredential(facts)) return;
    await this.credentials.deleteForConnector(facts.connector.id);
  }

  // A credential tested, stored in a transaction that reads its connector again: moved to another
  // origin while the token was tested, it is refused, the token never stored for an address it was not
  // tested on (D222, D223). The connector as stored, to record the test on.
  private async store(tested: ConnectorForUse, data: CredentialData): Promise<ConnectorForUse> {
    const now = await this.forUseOrThrow(tested, tested.id);
    assertNoRefusal(this.rules.movedRefusal({ tested, now }));
    await this.credentials.saveForConnector({ connectorId: tested.id, data, owner: tested });
    return this.forUseOrThrow(tested, tested.id);
  }

  private async forUseOrThrow(owner: OwnerRef, id: string): Promise<ConnectorForUse> {
    return assertFound(
      await this.connectors.findForUseById(owner, id),
      () => new ConnectorNotFound(id),
    );
  }

  private async getOrThrow(owner: OwnerRef, id: string): Promise<ConnectorRecord> {
    return assertFound(await this.connectors.findById(owner, id), () => new ConnectorNotFound(id));
  }

  private toView(connector: ConnectorRecord, harnessKey: string): ConnectorView {
    return this.mapper.toView(connector, {
      siteUrl: this.trackers.siteUrlOf(connector.tracker ? connector : null),
      credential: connector.credential && this.credentials.summarize(connector.credential),
      harnessKey,
      guidance: this.catalogue.guidanceOf(connector.key),
      group: this.catalogue.groupOf(connector.key, connector.tracker),
    });
  }
}
