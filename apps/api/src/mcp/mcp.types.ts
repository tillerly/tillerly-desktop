import type { RunContext } from '../runs/runs.interface';

// The context of a run on a project: the triage and the resolvers.
export type ProjectRunContext = RunContext & { projectId: string };

// The context of a run on a plan: the planner and the publisher.
export type PlanRunContext = RunContext & { planId: string };
