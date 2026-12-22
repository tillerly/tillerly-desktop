import type { z } from 'zod';
import type {
  connectorToolsMissSchema,
  connectorToolsSourceSchema,
  mcpRefusalBodySchema,
} from './probes.validators';

export type ConnectorToolsMiss = z.infer<typeof connectorToolsMissSchema>;

export type ConnectorToolsSource = z.infer<typeof connectorToolsSourceSchema>;

export type McpRefusalBody = z.infer<typeof mcpRefusalBodySchema>;
