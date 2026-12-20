import { Toaster } from '@tillerly/ui/atoms/sonner';

// Where an application says what the person's own action did: at the top, in the middle, away from
// every footer — a toast at the bottom lay over a detail's Discard, Test and Save, and stayed there
// while the pointer rested where Save was pressed. The one Toaster of the dashboard and of the
// control panel.
export const AppToaster = () => <Toaster position="top-center" />;
