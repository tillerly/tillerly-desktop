import type { ConnectorRole } from '../../connectors/integrations/integrations.types';
import type { PlannerTurn } from '../runs.interface';
import type { Blocked, RunPlan, SessionToolsInput, Target } from './planning.interface';

// cancel: the run has nothing left to do and is dropped instead of waiting.
export type RunPreparation = { ok: true; plan: RunPlan } | Blocked;

export type TargetOrBlocked = Target | Blocked;

// The guides of the integrations a session reaches, by role: the names of their files in
// apps/api/src/providers (`<vendor>/prompts/<name>.md`), one per distinct integration.
export type RoleGuides = Record<ConnectorRole, string[]>;

// Which pages a repository's Documentation names: the ADRs' index, then the domain model.
export type DocumentationPagesKey = `${boolean}:${boolean}`;

// The variables of a prompt that hold the guides: {{ticketsGuide}}, {{documentationGuide}},
// {{logsGuide}}.
export type GuideVariables = Record<string, string>;

// The connectors of a session's projects, and the agent whose access to each role decides its guides.
export type SessionGuidesInput = Omit<SessionToolsInput, 'codeHostKeys'>;

// The epic of a planner's plan: an existing one, a new one at publish, or none.
export type PlannerEpic = Pick<PlannerTurn, 'epicKey' | 'createEpic'>;
