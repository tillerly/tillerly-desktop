import type { BuilderStep, BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { WorkflowIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@tillerly/ui/atoms/dialog';
import { BuilderCanvas } from './BuilderCanvas';

interface FlowDialogProps {
  ticket: BuilderTicketView;
  onSelectStep: (step: BuilderStep) => void;
}

// The flow of the ticket on its canvas, on demand, beside the rail (D141): a Step chosen there
// is the Step the stream shows, and the dialog closes on it.
export const FlowDialog = ({ ticket, onSelectStep }: FlowDialogProps) => {
  const { t } = useTranslation('builder');
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <WorkflowIcon />
          {t('rail.flow')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t('canvas.label', { key: ticket.key })}</DialogTitle>
          <DialogDescription>{t('canvas.description')}</DialogDescription>
        </DialogHeader>
        <div className="h-72 rounded-lg border bg-card">
          <BuilderCanvas
            ticket={ticket}
            onSelectStep={(step) => {
              onSelectStep(step);
              setOpen(false);
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};
