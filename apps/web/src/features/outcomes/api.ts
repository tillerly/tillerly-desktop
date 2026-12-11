import type { OutcomesQuery, OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';
import { http, searchParams } from '@/lib/http/client';

// GET /api/outcomes (D149): a scope's figures over a period and the one before it.
export const getOutcomes = (query: OutcomesQuery) =>
  http.get<OutcomesView>(
    `/outcomes${searchParams({
      scope: query.scope,
      id: query.id,
      from: query.from,
      to: query.to,
      bucket: query.bucket,
      tz: query.tz,
    })}`,
  );
