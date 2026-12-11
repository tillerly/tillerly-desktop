import type { z } from 'zod';
import type { connectorToolsMissSchema, connectorToolsSourceSchema } from './probes.validators';

export type ConnectorToolsMiss = z.infer<typeof connectorToolsMissSchema>;

export type ConnectorToolsSource = z.infer<typeof connectorToolsSourceSchema>;
