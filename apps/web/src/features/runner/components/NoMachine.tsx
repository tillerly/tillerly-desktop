import { useOpens } from '@/features/members';
import { GettingReady } from './GettingReady';
import { NoRunner } from './NoRunner';

interface NoMachineProps {
  inApplication: boolean;
  linkedCode: string;
  onSent: () => void;
}

// No machine paired: the way to pair one for whoever may (`online`); on the person's own machine, that
// Tillerly is getting it ready (D205) — in the application, its state says so already.
export const NoMachine = ({ inApplication, linkedCode, onSent }: NoMachineProps) => {
  const opens = useOpens('pairMachines');
  if (opens) {
    return <NoRunner inApplication={inApplication} linkedCode={linkedCode} onSent={onSent} />;
  }
  return inApplication ? null : <GettingReady />;
};
