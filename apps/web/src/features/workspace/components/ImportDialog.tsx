import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@tillerly/ui/atoms/dialog';
import { ScrollingDialogContent } from '@tillerly/ui/molecules/ScrollingDialogContent';
import { ImportForm } from './ImportForm';

// Import from the code host: the form is made each time the dialog opens, so a search and the
// repositories checked do not outlive it.
export const ImportDialog = () => {
  const { t } = useTranslation('workspace');
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t('import.open')}</Button>
      </DialogTrigger>
      <ScrollingDialogContent>
        <DialogHeader>
          <DialogTitle>{t('import.title')}</DialogTitle>
          <DialogDescription>{t('import.description')}</DialogDescription>
        </DialogHeader>
        <ImportForm onDone={() => setOpen(false)} />
      </ScrollingDialogContent>
    </Dialog>
  );
};
