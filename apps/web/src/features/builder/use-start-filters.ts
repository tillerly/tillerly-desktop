import { useSearchParams } from 'react-router';
import { startFiltersOf } from './start-filter-params';

// The filters of Start Workflow, as the URL holds them, and the way to change them: an entry of the
// history replaced, since a filter is not a page of it.
export const useStartFilters = () => {
  const [params, setParams] = useSearchParams();
  return {
    params,
    filters: startFiltersOf(params),
    refilter: (next: URLSearchParams) => setParams(next, { replace: true }),
  };
};
