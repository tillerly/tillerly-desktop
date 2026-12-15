import type { ComponentProps } from 'react';
import type { Button } from '@tillerly/ui/atoms/button';

export type ButtonProps = ComponentProps<typeof Button>;

// Environment of the sessions (environment.ts): what was typed for a variable until Save, and how a row
// shows.
export type VariableEdit = { kind: 'set'; value: string } | { kind: 'unset' };
export type Edits = ReadonlyMap<string, VariableEdit>;
// A row as the window shows it: as recorded, added, changed or removed until Save.
export type RowStatus = 'kept' | 'added' | 'changed' | 'removed';
export type RowAction = 'change' | 'remove' | 'undo';
export type NameRefusal = 'invalidName' | 'reserved' | 'taken';
export type VariableRow = { name: string; status: RowStatus };
// The dialog of a variable: a new one, or one named, changed.
export type VariableTarget = { kind: 'add' } | { kind: 'change'; name: string };
