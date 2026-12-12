import type { ComponentType } from 'react';

// A union whose members say which kind they are, and carry what that kind shows.
interface Kinded {
  kind: string;
}

// A view per kind of a union (a markdown node, a cell's state), in an exhaustive table, and the one
// that draws a value: a kind added to the union does not compile until it has its view.
//
// The props of the view of one kind: the value, narrowed to that kind, under the name the views
// read it by (a markdown `node`, a cell's `state`), and what every view of the table takes.
export type KindProps<
  U extends Kinded,
  K extends U['kind'],
  P = object,
  Name extends string = 'node',
> = P & Record<Name, Extract<U, { kind: K }>>;

// One view per kind: an exhaustive table, so a kind added to the union does not compile until it
// has its view — where an if chain would have shown nothing.
export type KindViews<U extends Kinded, P = object, Name extends string = 'node'> = {
  [K in U['kind']]: ComponentType<KindProps<U, K, P, Name>>;
};

// The view of a value's kind, which takes that value. The compiler cannot follow the kind from the
// table's key to the view's props: the one cast, here.
export const viewOf = <U extends Kinded, P = object, Name extends string = 'node'>(
  views: KindViews<U, P, Name>,
  value: U,
): ComponentType<P & Record<Name, U>> =>
  views[value.kind as U['kind']] as ComponentType<P & Record<Name, U>>;
