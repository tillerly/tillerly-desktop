import { useSearchParams } from 'react-router';
import { searchOf } from './search';

// What Outcomes shows, as the URL holds it, and the way to change it: an entry of the history
// replaced, since a period or a figure is not a page of it. A breakdown's row is a link, a page.
export const useOutcomesSearch = (today: string) => {
  const [params, setParams] = useSearchParams();
  return {
    search: searchOf(params, today),
    show: (next: URLSearchParams) => setParams(next, { replace: true }),
  };
};
