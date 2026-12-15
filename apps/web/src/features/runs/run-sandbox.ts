import type {
  Destination,
  DestinationRefusal,
  SandboxMode,
} from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { GroupKey } from '@/lib/i18n/keys';
import type { Column } from '@tillerly/ui/organisms/columns';
import type { RunsKey } from './labels';
import { isActive } from './run-status';
import type { RunDetailView, RunSandboxView } from '@tillerly/contracts/runs/views/views.types';

// What a session's Sandbox card says (D133): its mode, its destinations — their columns, how many
// were refused and why — and what stands in their place when there is no summary or no destination.
//
// What the Sandbox card says of a session with no summary of its sandbox (D133): it is sent with its
// result, so an active session has none yet, and an ended one may have none — its harness never ran,
// or its Runner is older than the summary.
export const summaryMissingOf = (run: Pick<RunDetailView, 'status'>): RunsKey =>
  isActive(run.status) ? 'sandbox.pending' : 'sandbox.missing';

// What stands in place of the destinations: a sandbox that reaches no host, or none, says so; a
// confined one lists them, or says it reached none. Null: the list.
const DESTINATIONS_MESSAGE: Record<SandboxMode, (sandbox: RunSandboxView) => RunsKey | null> = {
  none: () => 'sandbox.none',
  read_only: () => 'sandbox.read_only',
  confined: (sandbox) => (sandbox.destinations.length === 0 ? 'sandbox.noDestination' : null),
};

export const destinationsMessageOf = (sandbox: RunSandboxView): RunsKey | null =>
  DESTINATIONS_MESSAGE[sandbox.mode](sandbox);

export const SANDBOX_MODE: Record<SandboxMode, RunsKey> = {
  confined: 'sandbox.mode.confined',
  read_only: 'sandbox.mode.read_only',
  none: 'sandbox.mode.none',
};

export const DESTINATION_REFUSAL: Record<DestinationRefusal, RunsKey> = {
  unreachable_host: 'sandbox.refusal.unreachable_host',
  loopback: 'sandbox.refusal.loopback',
  link_local: 'sandbox.refusal.link_local',
  not_allowed: 'sandbox.refusal.not_allowed',
};

// The columns of the destinations, in order; DestinationRow renders its cells in the same.
export const DESTINATION_COLUMNS: readonly Column<GroupKey<'runs', 'sandbox.columns'>>[] = [
  { label: 'sandbox.columns.destination' },
  { label: 'sandbox.columns.connections', numeric: true },
];

// What the button over the destinations says: what pressing it does.
export const DESTINATIONS_TOGGLE = { open: 'sandbox.hide', closed: 'sandbox.show' } as const;

// How many destinations were refused: the table opens by itself when one was.
export const refusedCount = (sandbox: RunSandboxView): number =>
  sandbox.destinations.filter((destination) => destination.refused !== null).length;

// A destination as a host and a port are written: an IPv6 address in brackets.
export const destinationText = ({ host, port }: Pick<Destination, 'host' | 'port'>): string =>
  host.includes(':') ? `[${host}]:${port}` : `${host}:${port}`;
