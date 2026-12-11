import type { z } from 'zod';
import type {
  updateHarnessConfigurationBodySchema,
  updateModelBodySchema,
  harnessViewSchema,
  harnessUsageViewSchema,
  harnessConfigurationViewSchema,
  modelViewSchema,
  harnessGuidanceSchema,
  harnessUsageStateSchema,
  harnessLoginWaySchema,
  harnessCliLookupSchema,
} from './harnesses.validators';
import type { AgentPolicy } from '@tillerly/runner/protocol/harnesses/harnesses.types';

// What an actor may do beyond the MCP servers, which each session's projects decide.
export type ActorPolicy = Omit<AgentPolicy, 'mcp'>;

export type UpdateHarnessConfigurationBody = z.infer<typeof updateHarnessConfigurationBodySchema>;

export type UpdateModelBody = z.infer<typeof updateModelBodySchema>;

// Where the usage view of a harness comes from: nothing to read (an API key, billed per token; a
// harness that cannot tell it), or what the member's Runner read of it.
export type HarnessUsageSource = 'api_key' | 'unsupported' | 'read';

export type HarnessView = z.infer<typeof harnessViewSchema>;

export type HarnessUsageView = z.infer<typeof harnessUsageViewSchema>;

export type HarnessConfigurationView = z.infer<typeof harnessConfigurationViewSchema>;

export type ModelView = z.infer<typeof modelViewSchema>;

export type HarnessGuidance = z.infer<typeof harnessGuidanceSchema>;

export type HarnessUsageState = z.infer<typeof harnessUsageStateSchema>;

export type HarnessLoginWay = z.infer<typeof harnessLoginWaySchema>;

export type HarnessCliLookup = z.infer<typeof harnessCliLookupSchema>;
