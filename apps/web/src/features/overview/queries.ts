import { useQuery } from '@tanstack/react-query';
import { SLOW_MS } from '@/lib/query/cadences';
import { getAlerts } from './api';
import { overviewKeys } from '@/lib/query/keys/overview';

// What needs the member, on every page: read every 15 s, it moves with checks and settings.
export const useAlerts = () =>
  useQuery({ queryKey: overviewKeys.alerts, queryFn: getAlerts, refetchInterval: SLOW_MS });
