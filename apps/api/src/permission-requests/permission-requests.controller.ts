import { Body, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { PermissionRequestsService } from './permission-requests.service';
import type {
  AnswerPermissionRequestBody,
  PermissionRequestsQuery,
  PermissionRequestView,
} from './permission-requests.types';
import {
  answerPermissionRequestBodySchema,
  permissionRequestIdParamSchema,
  permissionRequestsQuerySchema,
} from './permission-requests.validators';

// /api/permission-requests (D154): the member's own Permission requests, read and answered by
// them alone.
@TenantController('permission-requests')
export class PermissionRequestsController {
  constructor(private readonly requests: PermissionRequestsService) {}

  @Get()
  list(
    @CurrentMemberOf() member: CurrentMember,
    @Query(new ZodValidationPipe(permissionRequestsQuerySchema)) query: PermissionRequestsQuery,
  ): Promise<PermissionRequestView[]> {
    return this.requests.list(member, query);
  }

  @Post(':id/answer')
  @HttpCode(200)
  answer(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(permissionRequestIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(answerPermissionRequestBodySchema))
    body: AnswerPermissionRequestBody,
  ): Promise<PermissionRequestView> {
    return this.requests.answer(member, id, body.answer);
  }
}
