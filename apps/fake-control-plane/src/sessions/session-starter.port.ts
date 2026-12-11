import type { SessionStart } from './sessions.interface';
import type { StartedSession } from './sessions.types';

// What starts a session when the dashboard asks for one (D172): Start Workflow, Run triage, a plan's
// turn. Its run is queued in the runs of the tenant, and a job is sent to the person's Runner when one
// is connected — never otherwise: the fake sends no job of its own.
export abstract class SessionStarter {
  abstract start(start: SessionStart): StartedSession;
}
