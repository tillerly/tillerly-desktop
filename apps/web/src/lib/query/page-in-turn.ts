// The query function of a list read by pages, from the function that reads one page at a cursor: the one
// way an infinite query reads (the lint refuses another). TanStack Query asks the pages one after the
// other, each in the tenant shown when it is asked (lib/http/tenant.ts): a list left half read —
// another tenant shown, another page — stops there and keeps what it had. Reading the signal is what
// tells it to stop: unread, it would go on, and put the pages of the tenant shown now among those of the
// one before.
export const pageInTurn =
  <TCursor, TPage>(readPage: (cursor: TCursor) => Promise<TPage>) =>
  ({ pageParam, signal }: { pageParam: TCursor; signal: AbortSignal }): Promise<TPage> => {
    signal.throwIfAborted();
    return readPage(pageParam);
  };
