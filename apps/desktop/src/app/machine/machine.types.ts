import type { MachineChange } from '../../bridge/bridge.types';
import type { RunnerServiceRequest } from '../runner-app.interface';

// A change of the machine once it names what it changes: one that named a link is of the folder the link
// leads to (LinkFolderUtils).
export type NamedChange = Exclude<MachineChange, { kind: 'allow_link_folder' }>;

// A change of the machine, by its kind (the bridge's machineChangeSchema).
export type MachineChangeKind = NamedChange['kind'];

// The changes of a list of folders, each a path.
export type FolderChangeKind =
  'add_cache' | 'remove_cache' | 'add_no_read' | 'remove_no_read' | 'allow_link' | 'disallow_link';

// The changes asked of the person first, and when: always, as they open the sandbox wider or reach what
// runs outside it; or while sessions run, as they restart what runs them. The others close something.
export type AskedChangeKind = Exclude<
  MachineChangeKind,
  'remove_cache' | 'add_no_read' | 'disallow_link'
>;
export type MachineChangeAsk = 'always' | 'while_running';

// One step of a change: the Runner's `config` command with these words, or its service written again.
export type MachineStep =
  { kind: 'config'; words: readonly string[] } | { kind: 'service'; request: RunnerServiceRequest };
