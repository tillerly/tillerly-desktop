import { Global, Module } from '@nestjs/common';
import { API_PATHS, loadApiPaths } from './api-paths';

@Global()
@Module({
  providers: [{ provide: API_PATHS, useFactory: loadApiPaths }],
  exports: [API_PATHS],
})
export class ApiPathsModule {}
