import { http } from '@/lib/http/client';
import type { Alert } from '@tillerly/contracts/overview/overview.types';

export const getAlerts = () => http.get<Alert[]>('/alerts');
