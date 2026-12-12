import { http } from '@/lib/http/client';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

// The alerts of the overview, typed by the API's contract.
export const getAlerts = () => http.get<Alert[]>('/alerts');
