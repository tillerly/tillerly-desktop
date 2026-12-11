import { ActorsBuilders } from '../actors/actors.builders';
import { EmailUtils } from '../common/utils/email.utils';
import { RowsUtils } from '../common/utils/rows.utils';
import { ActorsRoutes } from '../actors/actors.routes';
import { AlertsRoutes } from '../alerts/alerts.routes';
import type { FakeDependencies } from '../fake-control-plane.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import { InvitationsBuilders } from '../invitations/invitations.builders';
import { InvitationsRoutes } from '../invitations/invitations.routes';
import { InvitationsStore } from '../invitations/invitations.store';
import { OutcomesBuilders } from '../outcomes/outcomes.builders';
import { OutcomesRoutes } from '../outcomes/outcomes.routes';
import { CalendarUtils } from '../outcomes/utils/calendar.utils';
import { PasswordsRoutes } from '../passwords/passwords.routes';
import { PasswordsStore } from '../passwords/passwords.store';
import { RegistrationsRoutes } from '../registrations/registrations.routes';
import { RegistrationsStore } from '../registrations/registrations.store';
import { EXAMPLE_LOG_RETENTION_DAYS } from '../tenant-settings/tenant-settings.constants';
import { TenantSettingsRoutes } from '../tenant-settings/tenant-settings.routes';
import { TeamsBuilders } from '../teams/teams.builders';
import { TeamsRoutes } from '../teams/teams.routes';
import { SeatsUtils } from '../teams/utils/seats.utils';
import { PeopleBuilders } from './people.builders';
import { PeopleRoutes } from './people.routes';
import { OrganizationUtils } from './utils/organization.utils';

// The people and the settings of a tenant (D172): who is asking, the members, the teams, the
// invitations, the registrations and the passwords before a sign-in, the tenant's settings, the actors,
// the alerts, the outcomes and the health — each domain's routes over its own state in the world.
export const peopleRouteGroups = (deps: FakeDependencies): RouteGroup[] => {
  const { define, world, signIns, tokens } = deps;
  const organizations = new OrganizationUtils(world);
  const emails = new EmailUtils();
  const passwords = new PasswordsStore(world, emails);
  const actorsBuilders = new ActorsBuilders();
  const rows = new RowsUtils();
  const seats = new SeatsUtils();
  return [
    new PeopleRoutes(
      define,
      world,
      new PeopleBuilders(world),
      organizations,
      world.storeOf(() => ({ deactivated: new Set<string>() })),
      passwords,
      tokens,
    ),
    new TeamsRoutes(define, world, new TeamsBuilders(world), organizations, seats),
    new InvitationsRoutes(
      define,
      world,
      new InvitationsStore(world),
      new InvitationsBuilders(world),
      organizations,
      signIns,
      tokens,
      seats,
    ),
    new RegistrationsRoutes(define, world, signIns, new RegistrationsStore(world, emails)),
    new PasswordsRoutes(define, world, passwords, signIns),
    new TenantSettingsRoutes(
      define,
      world.storeOf(() => ({ logRetentionDays: EXAMPLE_LOG_RETENTION_DAYS })),
    ),
    new ActorsRoutes(
      define,
      world.storeOf((seed) => actorsBuilders.stateOf(seed)),
      actorsBuilders,
      rows,
    ),
    new AlertsRoutes(define),
    new OutcomesRoutes(define, new OutcomesBuilders(world, new CalendarUtils())),
  ];
};
