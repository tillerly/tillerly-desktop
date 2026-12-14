import { ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from '@tillerly/ui/atoms/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ScrollingDialogContent } from '@tillerly/ui/molecules/ScrollingDialogContent';
import { siteTrackersOf } from '../form';
import { connectorPath } from '@/lib/pages/paths/connectors';
import { AddConnector } from './AddConnector';
import { AddSite } from './AddSite';
import { RichText } from './RichText';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

type Adding = 'server' | 'site' | null;

// Add a connector, in the page's header: your own MCP server, or a site of a ticket tracker,
// each in its dialog; the one added is shown, to set its credential.
export const AddConnectorMenu = ({
  connectors,
}: {
  // The trackers a site can be of are theirs: none while they are read.
  connectors: readonly ConnectorView[] | undefined;
}) => {
  const { t } = useTranslation('connectors');
  const navigate = useNavigate();
  const [adding, setAdding] = useState<Adding>(null);
  const close = (open: boolean) => setAdding(open ? adding : null);
  const added = (connector: ConnectorView) => {
    setAdding(null);
    void navigate(inShownTenant(connectorPath(connector.id)));
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            {t('page.add')}
            <ChevronDownIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setAdding('server')}>
            {t('page.addServer')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAdding('site')}>
            {t('page.addSite')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={adding === 'server'} onOpenChange={close}>
        <ScrollingDialogContent>
          <DialogHeader>
            <DialogTitle>{t('add.title')}</DialogTitle>
            <DialogDescription>
              <RichText i18nKey="add.description" />
            </DialogDescription>
          </DialogHeader>
          <AddConnector onAdded={added} />
        </ScrollingDialogContent>
      </Dialog>
      <Dialog open={adding === 'site'} onOpenChange={close}>
        <ScrollingDialogContent>
          <DialogHeader>
            <DialogTitle>{t('addSite.title')}</DialogTitle>
            <DialogDescription>{t('addSite.description')}</DialogDescription>
          </DialogHeader>
          <AddSite trackers={siteTrackersOf(connectors)} onAdded={added} />
        </ScrollingDialogContent>
      </Dialog>
    </>
  );
};
