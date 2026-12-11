import { UseGuards } from '@nestjs/common';
import { OrganizationAdminGuard } from './organization-admin.guard';

// A route only an organization admin calls (D41). Its module imports MembersModule, which provides
// what the guard reads.
export const OrganizationAdmin = () => UseGuards(OrganizationAdminGuard);
