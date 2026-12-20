import { MULTI_INSTANCE_ACTOR } from '@tillerly/contracts/actors/actors.constants';
import { useTranslation } from 'react-i18next';
import { useTenantKind } from '@/features/members';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { PendingConfirmDialog } from '@tillerly/ui/molecules/PendingConfirmDialog';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { Stepper } from '@tillerly/ui/molecules/Stepper';
import { Async } from '@tillerly/ui/organisms/Async';
import { MIN_SLOTS, slotsBody } from '../form';
import { useActors, useUpdateResolverSlots } from '../queries';
import { TENANT_WORDS, type ResolverWords } from '../tenant-words';
import { useLoweringConfirm } from '../use-lowering-confirm';
import type { ActorView } from '@tillerly/contracts/actors/actors.types';

// The member's own resolvers (D58), one step at a time, 1 to the organization's limit (D72) — in a
// person's own tenant, the most they set —: more is sent at once, fewer asks first, naming the
// resolvers whose tickets wait.
const OwnResolvers = ({ resolver, words }: { resolver: ActorView; words: ResolverWords }) => {
  const { t } = useTranslation('actors');
  const update = useUpdateResolverSlots();
  const lowering = useLoweringConfirm(
    resolver.slots,
    ({ count, stopped, first, last }) => ({
      title: t('slots.lower.title', { number: count }),
      description: t('slots.lower.description', { count: stopped, first, last }),
      confirmLabel: t('slots.lower.confirm', { number: count }),
    }),
    (next) => update.mutate({ id: resolver.id, body: slotsBody(next) }),
  );
  return (
    <SettingRow title={t('slots.label')} hint={t(words.slotsHint, { maximum: resolver.instances })}>
      <Stepper
        value={resolver.slots}
        min={MIN_SLOTS}
        max={resolver.instances}
        onChange={lowering.choose}
        label={t('slots.label')}
        decreaseLabel={t('slots.decrease')}
        increaseLabel={t('slots.increase')}
        disabled={update.isPending}
      />
      <p className="text-sm text-text-2">{t('slots.range', { count: resolver.slots })}</p>
      <ErrorNotice error={update.error} />
      <PendingConfirmDialog
        words={lowering.words}
        onConfirm={lowering.confirm}
        onCancel={lowering.cancel}
      />
    </SettingRow>
  );
};

// The resolver among the agents: the one actor that runs as several instances.
const ResolverOf = ({ actors, words }: { actors: readonly ActorView[]; words: ResolverWords }) => {
  const resolver = actors.find((actor) => actor.type === MULTI_INSTANCE_ACTOR);
  if (resolver === undefined) {
    return null;
  }
  return <OwnResolvers resolver={resolver} words={words} />;
};

// Tickets worked at once, a row of Settings › Harness: the member's resolvers.
export const TicketsAtOnceRow = () => {
  const actors = useActors();
  const words = TENANT_WORDS[useTenantKind()];
  return <Async query={actors}>{(list) => <ResolverOf actors={list} words={words} />}</Async>;
};
