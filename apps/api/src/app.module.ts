import { Module } from '@nestjs/common';
import { RateLimitModule } from './rate-limit/rate-limit.module';
import { ScheduleModule } from '@nestjs/schedule';
import { ActorsModule } from './actors/actors.module';
import { BootstrapModule } from './bootstrap/bootstrap.module';
import { InvitationsModule } from './invitations/invitations.module';
import { SignInsModule } from './sign-ins/sign-ins.module';
import { PasswordLinksModule } from './password-links/password-links.module';
import { PasswordResetsModule } from './password-resets/password-resets.module';
import { RegistrationsModule } from './registrations/registrations.module';
import { TenantSettingsModule } from './tenant-settings/tenant-settings.module';
import { PlatformModule } from './platform/platform.module';
import { BuilderModule } from './builder/builder.module';
import { CommonModule } from './common/common.module';
import { DomainEventsModule } from './domain-events/domain-events.module';
import { ConfigModule } from './config/config.module';
import { ApiPathsModule } from './config/api-paths.module';
import { CONNECTOR_PLUGINS } from './providers/providers';
import { ConnectorsModule } from './connectors/connectors.module';
import { HarnessesModule } from './harnesses/harnesses.module';
import { HealthModule } from './health/health.module';
import { McpModule } from './mcp/mcp.module';
import { OverviewModule } from './overview/overview.module';
import { PlansModule } from './plans/plans.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { RunsModule } from './runs/runs.module';
import { SettingsModule } from './settings/settings.module';
import { TenancyModule } from './tenancy/tenancy.module';
import { FollowUpModule } from './follow-up/follow-up.module';
import { ReassignModule } from './reassign/reassign.module';
import { DeactivationModule } from './deactivation/deactivation.module';
import { MemberActivityModule } from './member-activity/member-activity.module';
import { OutcomesModule } from './outcomes/outcomes.module';
import { PoliciesModule } from './policies/policies.module';
import { CustomPromptsModule } from './custom-prompts/custom-prompts.module';
import { PermissionRequestsModule } from './permission-requests/permission-requests.module';
import { WorkModule } from './work/work.module';
import { NotificationsModule } from './notifications/notifications.module';
import { WorktreesModule } from './worktrees/worktrees.module';

// The API's root module: the service's modules and the schedule module, in an order that matters —
// Nest runs the global guards in the order it meets their modules. No static module: the API serves
// no dashboard (D106).
@Module({
  imports: [
    ConfigModule,
    // Before TenancyModule: Nest runs the global guards in the order it meets their modules, and a
    // request is throttled before MemberGuard reads who sent it (D97).
    RateLimitModule,
    ApiPathsModule,
    PrismaModule,
    CommonModule,
    TenancyModule,
    DomainEventsModule,
    SettingsModule,
    TenantSettingsModule,
    ScheduleModule.forRoot(),
    BootstrapModule,
    HarnessesModule,
    ConnectorsModule.forPlugins(CONNECTOR_PLUGINS),
    ProjectsModule,
    WorkModule,
    FollowUpModule,
    ReassignModule,
    DeactivationModule,
    MemberActivityModule,
    OutcomesModule,
    PoliciesModule,
    CustomPromptsModule,
    RunsModule,
    PermissionRequestsModule,
    WorktreesModule,
    NotificationsModule,
    ActorsModule,
    PlansModule,
    BuilderModule,
    SignInsModule,
    PasswordLinksModule,
    InvitationsModule,
    RegistrationsModule,
    PasswordResetsModule,
    PlatformModule,
    McpModule,
    OverviewModule,
    HealthModule,
  ],
})
export class AppModule {}
