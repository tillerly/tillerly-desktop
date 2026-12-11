import type { Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { describe, expect, test } from 'vitest';
import { ActorsController } from '../../src/actors/actors.controller';
import { DeactivationController } from '../../src/deactivation/deactivation.controller';
import { HealthController } from '../../src/health/health.controller';
import { InvitationsController } from '../../src/invitations/invitations.controller';
import { InvitationLinksController } from '../../src/invitations/invitation-links.controller';
import { ReassignController } from '../../src/reassign/reassign.controller';
import { MeController } from '../../src/members/me.controller';
import {
  ACCESS_LEVEL,
  ORGANIZATION_ONLY,
  SIGNED_IN_BY_TOKEN,
} from '../../src/members/members.constants';
import { MembersController } from '../../src/members/members.controller';
import { MemberActivityController } from '../../src/member-activity/member-activity.controller';
import { OrganizationAdminGuard } from '../../src/members/organization-admin.guard';
import { TenantSettingsController } from '../../src/tenant-settings/tenant-settings.controller';
import { TeamsController } from '../../src/teams/teams.controller';
import { PlatformController } from '../../src/platform/platform.controller';
import { PlatformTokenGuard } from '../../src/platform/platform-token.guard';
import { PlatformAccessGuard } from '../../src/platform/platform-access.guard';
import { TOKENLESS_ROUTE } from '../../src/rate-limit/rate-limit.constants';
import { SignInsController } from '../../src/sign-ins/sign-ins.controller';
import { PasswordController } from '../../src/sign-ins/password.controller';
import { PasswordLinksController } from '../../src/password-links/password-links.controller';
import { MemberPasswordLinkController } from '../../src/password-links/member-password-link.controller';
import { SuperAdminsController } from '../../src/platform/super-admins.controller';

// What each route of the people and of the organization's settings admits, read as the guards read
// it: removing a decorator fails here, where every other test calls the services directly.
const reflector = new Reflector();

type Controller = Type<object>;

const levelOf = (controller: Controller, handler: string) => {
  const method = Reflect.get(controller.prototype, handler) as Type<object>;
  return (
    reflector.getAllAndOverride<string | undefined>(ACCESS_LEVEL, [method, controller]) ?? 'team'
  );
};

const adminOnly = (controller: Controller, handler: string): boolean => {
  const method = Reflect.get(controller.prototype, handler) as Type<object>;
  const guards = (Reflect.getMetadata(GUARDS_METADATA, method) ?? []) as unknown[];
  return guards.includes(OrganizationAdminGuard);
};

const ROUTES: readonly [Controller, string, string, boolean][] = [
  [MeController, 'me', 'user', false],
  [InvitationLinksController, 'accept', 'user', false],
  [InvitationsController, 'invite', 'member', false],
  [InvitationsController, 'list', 'member', false],
  [InvitationsController, 'link', 'member', false],
  [InvitationsController, 'revoke', 'member', false],
  [MembersController, 'list', 'member', false],
  [MembersController, 'setRole', 'member', true],
  [MemberActivityController, 'list', 'member', false],
  [MemberPasswordLinkController, 'issue', 'member', true],
  [PasswordController, 'change', 'user', false],
  [DeactivationController, 'liveWork', 'member', true],
  [DeactivationController, 'deactivate', 'member', true],
  [TenantSettingsController, 'get', 'team', false],
  [TenantSettingsController, 'update', 'team', true],
  [TeamsController, 'list', 'member', false],
  [TeamsController, 'create', 'member', true],
  [TeamsController, 'rename', 'member', true],
  [TeamsController, 'setMember', 'member', false],
  [TeamsController, 'removeMember', 'member', false],
  [ActorsController, 'list', 'member', false],
  [ActorsController, 'updateConfiguration', 'member', true],
  [ActorsController, 'updateSlots', 'member', false],
];

describe('Who each route of the people and the organization settings admits (D50, D51)', () => {
  test.each(
    ROUTES.map(([controller, handler, level, admin]) => ({
      controller,
      handler,
      level,
      admin,
      route: `${controller.name}.${handler}`,
    })),
  )(
    'Given $route, when its decorators are read, then it admits a $level, and an organization admin only: $admin',
    ({ controller, handler, level, admin }) => {
      expect(levelOf(controller, handler)).toBe(level);
      expect(adminOnly(controller, handler)).toBe(admin);
    },
  );
});

describe('Who each route of the platform API admits (D114, D116): the token from the server, or a super admin signed in', () => {
  const HANDLERS: readonly [Controller, string][] = [
    [PlatformController, 'create'],
    [PlatformController, 'list'],
    [PlatformController, 'registry'],
    [PlatformController, 'invite'],
    [PlatformController, 'link'],
    [PlatformController, 'revoke'],
    [PlatformController, 'memberPasswordLink'],
  ];

  test.each(
    HANDLERS.map(([controller, handler]) => ({
      controller,
      handler,
      route: `${controller.name}.${handler}`,
    })),
  )(
    "Given $route, when its decorators are read, then the member guard leaves it alone and the platform's access guard admits it: the token from the server, or a super admin's sign-in",
    ({ controller, handler }) => {
      const method = Reflect.get(controller.prototype, handler) as Type<object>;
      const guards = (Reflect.getMetadata(GUARDS_METADATA, controller) ?? []) as unknown[];

      expect(
        reflector.getAllAndOverride<boolean | undefined>(SIGNED_IN_BY_TOKEN, [method, controller]),
      ).toBe(true);
      expect(guards).toEqual([PlatformAccessGuard]);
    },
  );

  test.each(['create', 'passwordLink'])(
    'Given SuperAdminsController.%s, when its decorators are read, then only the platform token admits it: a super admin is made from the server, never from the control panel',
    (handler) => {
      const method = Reflect.get(SuperAdminsController.prototype, handler) as Type<object>;
      const guards = (Reflect.getMetadata(GUARDS_METADATA, SuperAdminsController) ??
        []) as unknown[];

      expect(
        reflector.getAllAndOverride<boolean | undefined>(SIGNED_IN_BY_TOKEN, [
          method,
          SuperAdminsController,
        ]),
      ).toBe(true);
      expect(guards).toEqual([PlatformTokenGuard]);
    },
  );
});

describe('Who reaches the ways in, before signing in (D115), and the health (D125)', () => {
  const BEFORE_SIGN_IN: readonly [Controller, string][] = [
    [SignInsController, 'signIn'],
    [InvitationLinksController, 'lookup'],
    [InvitationLinksController, 'join'],
    [PasswordLinksController, 'lookup'],
    [PasswordLinksController, 'use'],
    [HealthController, 'check'],
  ];

  test.each(
    BEFORE_SIGN_IN.map(([controller, handler]) => ({
      controller,
      handler,
      route: `${controller.name}.${handler}`,
    })),
  )(
    'Given $route, when its decorators are read, then the member guard leaves it alone and the tight throttler counts it',
    ({ controller, handler }) => {
      const method = Reflect.get(controller.prototype, handler) as Type<object>;

      expect(
        reflector.getAllAndOverride<boolean | undefined>(SIGNED_IN_BY_TOKEN, [method, controller]),
      ).toBe(true);
      expect(
        reflector.getAllAndOverride<boolean | undefined>(TOKENLESS_ROUTE, [method, controller]),
      ).toBe(true);
    },
  );

  test('Given SignInsController.signOut, when its decorators are read, then it admits a user signed in, of an organization or not', () => {
    expect(levelOf(SignInsController, 'signOut')).toBe('user');
  });
});

describe("Which routes are an organization's people's, refused in a person's own tenant", () => {
  const organizationOnly = (controller: Controller): boolean =>
    reflector.getAllAndOverride<boolean | undefined>(ORGANIZATION_ONLY, [controller]) ?? false;

  test.each([
    [TeamsController, true],
    [MembersController, true],
    [InvitationsController, true],
    [DeactivationController, true],
    [MemberActivityController, true],
    [MemberPasswordLinkController, true],
    [ReassignController, true],
    [ActorsController, false],
    [TenantSettingsController, false],
    [InvitationLinksController, false],
  ] as const)(
    'Given %o, when its decorators are read, then it is an organization’s people’s: %s',
    (controller, only) => {
      expect(organizationOnly(controller)).toBe(only);
    },
  );
});
