import { useOpens } from '@/features/members';
import { GettingReady } from './GettingReady';
import { NoRunner } from './NoRunner';

interface NoMachineProps {
  linkedCode: string;
  onPaired: () => void;
}

// No machine paired: the way to pair one for whoever may (`online`); on the person's own machine, that
// Tillerly is getting it ready (D205).
export const NoMachine = ({ linkedCode, onPaired }: NoMachineProps) => {
  const opens = useOpens('pairMachines');
  if (!opens) {
    return <GettingReady />;
  }
  return <NoRunner linkedCode={linkedCode} onPaired={onPaired} />;
};
