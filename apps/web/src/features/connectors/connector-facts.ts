import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { list, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { FactRow } from '@tillerly/ui/molecules/FactRows';
import { HEALTH } from '@/features/credentials';

// The facts of the connector chosen, in the detail pane: the projects that use it, its last
// test, the account of its credential when it names one, and the names of its tools in a session.
export const connectorFactsOf = (
  { usedBy, checkedAt, status, credential, serverName }: ConnectorView,
  now = Date.now(),
): FactRow[] => {
  const always: FactRow[] = [
    {
      label: i18n.t('connectors:detail.facts.usedBy'),
      value: usedBy.length === 0 ? i18n.t('connectors:detail.facts.usedByNone') : list(usedBy),
    },
    {
      label: i18n.t('connectors:detail.facts.lastTest'),
      value:
        checkedAt === null
          ? i18n.t('connectors:detail.facts.never')
          : i18n.t('connectors:detail.facts.lastTestValue', {
              when: relative(checkedAt, now),
              health: i18n.t(`credentials:${HEALTH[status].label}`),
            }),
    },
  ];
  return always
    .concat(
      credential?.username
        ? [{ label: i18n.t('connectors:detail.facts.account'), value: credential.username }]
        : [],
    )
    .concat(
      serverName === null
        ? []
        : [
            {
              label: i18n.t('connectors:detail.facts.tools'),
              value: `mcp__${serverName}__…`,
              mono: true,
            },
          ],
    );
};
