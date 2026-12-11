// What a paged list tells of its last request for one more page.
export interface NextPageState {
  isFetchNextPageError: boolean;
  error: unknown;
}

// The failure of "Load more", shown under it; the pages already loaded stay as they are. A failed
// first load or refresh is Async's, not this.
export const nextPageErrorOf = ({ isFetchNextPageError, error }: NextPageState): unknown =>
  isFetchNextPageError ? error : null;
