import { FakeRefusal } from '../http/http.errors';
import { STATUS } from '../http/http.constants';
import { TENANT_KIND, TENANT_NOT_FOUND } from '@tillerly/contracts/tenants/tenants.constants';
import { PERSONAL_TENANT_NAME } from '@tillerly/runner/protocol/tenants/tenants.constants';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';
import { EmailUtils } from '../common/utils/email.utils';
import { RowsUtils } from '../common/utils/rows.utils';
import { TimeUtils } from '../common/utils/time.utils';
import { TenantStore } from './tenant.store';
import {
  ACME_TEAM,
  ACME_TENANT,
  COLLEAGUE,
  EXAMPLE_PERSON,
  PERSONAL_TENANT,
  ROBIN_ALONE,
  ROBIN_IN_ACME,
  SAM_IN_ACME,
  TENANT_KIND_ORDER,
} from './world.constants';
import type { FakeMember, FakeTeam, FakeTenant, FakeUser, TenantSeed } from './world.interface';

// The acme world in memory (D172): its people — the users, the tenants, the members and the teams —,
// and every domain's state by tenant, each a TenantStore registered here so that a reset rebuilds them
// all. The instant it began is what the example's dates are counted back from; the ids it gives a row
// a write makes are counted, so that a test reads the same ids every time.
export class AcmeWorld {
  private users: FakeUser[] = [];
  private tenants: FakeTenant[] = [];
  private members: FakeMember[] = [];
  private teams: FakeTeam[] = [];
  private readonly stores: TenantStore<object>[] = [];
  private readonly resets: (() => void)[] = [];
  private counter = 0;
  private readonly rows = new RowsUtils();
  private readonly time = new TimeUtils();
  private readonly emails = new EmailUtils();
  startedAt = new Date();

  constructor() {
    this.reset();
  }

  // Every domain's state of a tenant, as its builder writes it from the seed.
  storeOf<State extends object>(build: (seed: TenantSeed) => State): TenantStore<State> {
    const store = new TenantStore((tenantId) => this.seedOf(tenantId), build);
    this.stores.push(store);
    return store;
  }

  // What a reset forgets beside the tenants' stores: a state of no tenant — the secrets of the routes
  // before a sign-in (a registration's code, a password link) —, rebuilt by its own callback.
  onReset(reset: () => void): void {
    this.resets.push(reset);
  }

  // The example again, as it was at the start: every write forgotten.
  reset(): void {
    this.users = [EXAMPLE_PERSON, COLLEAGUE].map((user) => this.copyOfUser(user));
    this.tenants = [PERSONAL_TENANT, ACME_TENANT];
    this.members = [ROBIN_ALONE, ROBIN_IN_ACME, SAM_IN_ACME];
    this.teams = [this.copyOfTeam(ACME_TEAM)];
    this.counter = 0;
    this.startedAt = new Date();
    for (const store of this.stores) store.reset();
    for (const forget of this.resets) forget();
  }

  // An id for a row a write makes: `<prefix>-<n>`, counted from the start.
  nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}-${this.counter}`;
  }

  // The instant `ms` before the world began, as the contracts write a date.
  isoAgo(ms: number): string {
    return this.time.isoBefore(this.startedAt, ms);
  }

  now(): string {
    return new Date().toISOString();
  }

  userByEmail(email: string): FakeUser | undefined {
    return this.users.find((user) => this.emails.keyOf(user.email) === this.emails.keyOf(email));
  }

  userById(id: string): FakeUser | undefined {
    return this.users.find((user) => user.id === id);
  }

  // A person's name, as a view shows it; '' for an id the world does not hold.
  nameOf(userId: string): string {
    return this.userById(userId)?.name ?? '';
  }

  addUser(user: FakeUser): void {
    this.users = this.users.concat(user);
  }

  setPassword(userId: string, password: string): void {
    this.users = this.users.map((user) =>
      user.id === userId ? { id: user.id, name: user.name, email: user.email, password } : user,
    );
  }

  tenant(id: string): FakeTenant {
    const tenant = this.tenants.find((candidate) => candidate.id === id);
    if (tenant === undefined) throw this.tenantNotFound(id);
    return tenant;
  }

  // A tenant as a job and a notification name it to the Runner (D175): its id, and its
  // name — "Personal" for a person's own, which has none.
  workTenantOf(id: string): WorkTenant {
    const tenant = this.tenant(id);
    return { id: tenant.id, name: tenant.name ?? PERSONAL_TENANT_NAME };
  }

  // A person's member of a tenant, refused TENANT_NOT_FOUND when they are none.
  memberIn(userId: string, tenantId: string): FakeMember {
    const member = this.memberOf(userId, tenantId);
    if (member === undefined) throw this.tenantNotFound(tenantId);
    return member;
  }

  // The organization among a person's tenants, if they are in one.
  organizationOf(userId: string): FakeTenant | undefined {
    return this.tenantsOf(userId).find((tenant) => tenant.kind === TENANT_KIND.organization);
  }

  // A person's own tenant, made by their registration verified.
  addTenant(tenant: FakeTenant): void {
    this.tenants = this.tenants.concat(tenant);
  }

  // The tenants a person is a member of, their own first.
  tenantsOf(userId: string): FakeTenant[] {
    const own = this.members.filter((member) => member.userId === userId);
    return this.tenants
      .filter((tenant) => own.some((member) => member.tenantId === tenant.id))
      .sort((first, second) => TENANT_KIND_ORDER[first.kind] - TENANT_KIND_ORDER[second.kind]);
  }

  memberOf(userId: string, tenantId: string): FakeMember | undefined {
    return this.members.find((member) => member.userId === userId && member.tenantId === tenantId);
  }

  memberById(id: string): FakeMember | undefined {
    return this.members.find((member) => member.id === id);
  }

  // The person a member is; none for a member the world does not hold.
  userOfMember(memberId: string): FakeUser | undefined {
    return this.userById(this.memberById(memberId)?.userId ?? '');
  }

  membersOf(tenantId: string): FakeMember[] {
    return this.members.filter((member) => member.tenantId === tenantId);
  }

  addMember(member: FakeMember): void {
    this.members = this.members.concat(member);
  }

  // A member written whole, in its place: the one of its id replaced, or added last.
  saveMember(member: FakeMember): void {
    this.members = this.rows.saved(this.members, member);
  }

  teamsOf(tenantId: string): FakeTeam[] {
    return this.teams.filter((team) => team.tenantId === tenantId);
  }

  // A team of a tenant by its id; none for another tenant's.
  teamOf(tenantId: string, id: string): FakeTeam | undefined {
    return this.teamsOf(tenantId).find((team) => team.id === id);
  }

  // A team written whole, in its place: the one of its id replaced, or added last.
  saveTeam(team: FakeTeam): void {
    this.teams = this.rows.saved(this.teams, team);
  }

  // The person's tenant when a request names none (a route of the person's, /api/me) and where their
  // machine's facts are kept: their organization, else their own.
  defaultTenantOf(userId: string): FakeTenant {
    return this.organizationOf(userId) ?? this.tenant(this.tenantsOf(userId)[0]?.id ?? '');
  }

  // The tenant whose state keeps a person's machine facts (D179): their repositories folder,
  // their harnesses' CLI and what their Runner reported of it, their worktrees. The fake keeps no state
  // of a person apart from a tenant's, so it keeps them in the tenant its Runner's reports are recorded
  // in — their organization's, else their own, as the migration copied them —, and every tenant of
  // theirs reads them there.
  machineTenantOf(userId: string): string {
    return this.defaultTenantOf(userId).id;
  }

  private seedOf(tenantId: string): TenantSeed {
    return {
      tenant: this.tenant(tenantId),
      members: this.membersOf(tenantId),
      startedAt: this.startedAt,
    };
  }

  private tenantNotFound(id: string): FakeRefusal {
    return new FakeRefusal(STATUS.notFound, TENANT_NOT_FOUND, `Tenant ${id} not found`);
  }

  private copyOfUser(user: FakeUser): FakeUser {
    return { id: user.id, name: user.name, email: user.email, password: user.password };
  }

  private copyOfTeam(team: FakeTeam): FakeTeam {
    return {
      id: team.id,
      tenantId: team.tenantId,
      name: team.name,
      members: team.members.map((seat) => ({ memberId: seat.memberId, role: seat.role })),
    };
  }
}
