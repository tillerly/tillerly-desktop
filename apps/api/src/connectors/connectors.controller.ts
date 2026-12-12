import { Body, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import { ConnectorsService } from './connectors.service';
import type { CreateConnectorBody, UpdateConnectorBody, ConnectorView } from './connectors.types';
import type { CredentialInputBody, CredentialUpdateBody } from '../credentials/credentials.types';
import { createConnectorBodySchema, updateConnectorBodySchema } from './connectors.validators';
import {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '../credentials/credentials.validators';
import type { CurrentMember } from '../members/members.interface';

// The HTTP edge of the connectors and of their credential: list, add, edit, delete, test
// (`POST :id/check`), and the credential saved, its expiry changed and removed — every one the
// signed-in member's.
@TenantController('connectors')
export class ConnectorsController {
  constructor(private readonly connectors: ConnectorsService) {}

  @Get()
  list(@CurrentMemberOf() member: CurrentMember): Promise<ConnectorView[]> {
    return this.connectors.list(member);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createConnectorBodySchema)) body: CreateConnectorBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ConnectorView> {
    return this.connectors.create(body, member);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateConnectorBodySchema)) body: UpdateConnectorBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ConnectorView> {
    return this.connectors.update(member, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.connectors.delete(member, id);
  }

  @Post(':id/check')
  check(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<ConnectorView> {
    return this.connectors.check(member, id);
  }

  @Put(':id/credential')
  saveCredential(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(credentialInputBodySchema)) body: CredentialInputBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ConnectorView> {
    return this.connectors.saveCredential(member, id, body);
  }

  @Patch(':id/credential')
  updateCredential(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(credentialUpdateBodySchema)) body: CredentialUpdateBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ConnectorView> {
    return this.connectors.updateCredential(member, id, body);
  }

  @Delete(':id/credential')
  deleteCredential(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ConnectorView> {
    return this.connectors.deleteCredential(member, id);
  }
}
