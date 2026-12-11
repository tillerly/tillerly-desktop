import type { ReactNode } from 'react';
import { Card, CardContent } from '@tillerly/ui/atoms/card';

// The card a draft's form takes, in the list where its card was or will be.
export const DraftFormCard = ({ children }: { children: ReactNode }) => (
  <Card size="sm">
    <CardContent>{children}</CardContent>
  </Card>
);
