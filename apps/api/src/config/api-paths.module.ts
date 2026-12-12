import { Global, Module } from '@nestjs/common';
import { API_PATHS, loadApiPaths } from './api-paths';

// The global module that provides `API_PATHS`: where the API's own files are.
@Global()
@Module({
  providers: [{ provide: API_PATHS, useFactory: loadApiPaths }],
  exports: [API_PATHS],
})
export class ApiPathsModule {}
