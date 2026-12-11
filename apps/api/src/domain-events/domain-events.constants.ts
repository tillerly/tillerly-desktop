import { MINUTE_MS } from '../common/common.constants';
// How often the events not handled yet are emitted again. A dispatch already follows every commit
// that appends an event, so this only catches a listener that failed: once a minute is soon enough
// for a box of the Builder, and costs one indexed read when nothing is pending.
export const DOMAIN_EVENTS_REPLAY_MS = MINUTE_MS;

// How many events one read of the dispatcher takes, oldest first.
export const DOMAIN_EVENTS_BATCH = 100;
