import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@tillerly/ui/atoms/empty';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { BUILDER_START_PATH, builderTicketPath } from '@/lib/pages/paths/builder';
import { useBuilderTickets } from './queries';
import { firstTicketOf } from './ticket-groups';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The Builder with no active ticket: what will be here, and the way to the tickets of the projects.
const EmptyBuilder = () => {
  const { t } = useTranslation('builder');
  return (
    <Page title={t('title')}>
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{t('empty.title')}</EmptyTitle>
          <EmptyDescription>{t('empty.description')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link to={inShownTenant(BUILDER_START_PATH)}>{t('start.page.title')}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </Page>
  );
};

const FirstTicket = ({ list }: { list: BuilderTicketView[] }) => {
  const first = firstTicketOf(list);
  if (first === null) {
    return <EmptyBuilder />;
  }
  return <Navigate to={inShownTenant(builderTicketPath(first.id))} replace />;
};

// /builder: the first Builder ticket that needs the member, else the first of the list, in place
// of the URL; the way to start one when there is none.
export const BuilderPage = () => {
  const active = useBuilderTickets('active');
  return <Async query={active}>{(list) => <FirstTicket list={list} />}</Async>;
};
