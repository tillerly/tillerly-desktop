// Whether the service is serving or stopping: once it stops, the dispatch writes nothing.
export type DispatchPhase = 'serving' | 'stopping';

// Whether a run the dispatch holds is still to be handed to the Runner, or was stopped meanwhile.
export type HeldState = 'held' | 'stopped';
