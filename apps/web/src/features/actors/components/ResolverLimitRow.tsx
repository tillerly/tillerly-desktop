import { MULTI_INSTANCE_ACTOR } from '@tillerly/contracts/actors/actors.constants';
import { MAX_RESOLVERS } from '@tillerly/runner/protocol/actors/actors.constants';
import { useTranslation } from 'react-i18next';
import { useManagesTenant, useTenantKind } from '@/features/members';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { PendingConfirmDialog } from '@tillerly/ui/molecules/PendingConfirmDialog';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { Stepper } from '@tillerly/ui/molecules/Stepper';
import { Async } from '@tillerly/ui/organisms/Async';
import { instancesBody, MIN_SLOTS } from '../form';
import { useActors, useUpdateActor } from '../queries';
import { TENANT_WORDS, type ResolverWords } from '../tenant-words';
import { useLoweringConfirm } from '../use-lowering-confirm';
import type { ActorView } from '@tillerly/contracts/actors/actors.types';

// The organization's limit (D72) — a person's own in their tenant —, one step at a time, 1 to the
// API's MAX_RESOLVERS: raised at once, lowered after asking, the members above it brought down to it.
const Limit = ({ resolver, words }: { resolver: ActorView; words: ResolverWords }) => {
  const { t } = useTranslation('actors');
  const update = useUpdateActor();
  const lowering = useLoweringConfirm(
    resolver.instances,
    ({ count }) => ({
      title: t('maximum.lower.title', { number: count }),
      description: t(words.limitLowered, { count }),
      confirmLabel: t('maximum.lower.confirm', { number: count }),
    }),
    (next) => update.mutate({ id: resolver.id, body: instancesBody(next) }),
  );
  return (
    <>
      <Stepper
        value={resolver.instances}
        min={MIN_SLOTS}
        max={MAX_RESOLVERS}
        onChange={lowering.choose}
        label={t(words.limitLabel)}
        decreaseLabel={t('maximum.decrease')}
        increaseLabel={t('maximum.increase')}
        disabled={update.isPending}
      />
      <p className="text-sm text-text-2">{t(words.limitRange, { count: resolver.instances })}</p>
      <ErrorNotice error={update.error} />
      <PendingConfirmDialog
        words={lowering.words}
        onConfirm={lowering.confirm}
        onCancel={lowering.cancel}
      />
    </>
  );
};

// The resolver among the agents: the one actor that runs as several instances.
const ResolverOf = ({ actors, words }: { actors: readonly ActorView[]; words: ResolverWords }) => {
  const resolver = actors.find((actor) => actor.type === MULTI_INSTANCE_ACTOR);
  if (resolver === undefined) {
    return null;
  }
  return <Limit resolver={resolver} words={words} />;
};

// The most tickets a member of the organization works at once, a setting row of Settings ›
// Organization: an admin changes it (D41), and nobody else sees it. In a person's own tenant, the
// most they work at once, on Personal settings, in words that name no organization nor member.
export const ResolverLimitRow = () => {
  const { t } = useTranslation('actors');
  const admin = useManagesTenant();
  const words = TENANT_WORDS[useTenantKind()];
  const actors = useActors();
  if (!admin) {
    return null;
  }
  return (
    <SettingRow title={t('maximum.title')} hint={t(words.limitHint)}>
      <Async query={actors}>{(list) => <ResolverOf actors={list} words={words} />}</Async>
    </SettingRow>
  );
};
