import type { ReactNode } from 'react';
import { Async, type QueryState } from './Async';

interface PanesAsyncProps<T> {
  query: QueryState<T>;
  children: (data: T) => ReactNode;
}

// A page of panes read whole before it is drawn (D138): while it loads, or when its read failed,
// what it says sits in the page's padding; once read, its panes fill the page.
export function PanesAsync<T>({ query, children }: PanesAsyncProps<T>) {
  if (query.data === undefined) {
    return (
      <div className="p-6">
        <Async query={query}>{children}</Async>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Async query={query}>{children}</Async>
    </div>
  );
}
