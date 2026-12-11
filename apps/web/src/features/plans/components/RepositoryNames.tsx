import { repositoryNamesOf } from '../repositories';
import type { PlanRepositoryView } from '@tillerly/contracts/plans/plans.types';

// The repositories of a plan, named in a sentence. Data, never parsed as the sentence's markup.
export const RepositoryNames = ({
  repositories,
}: {
  repositories: readonly Pick<PlanRepositoryView, 'name'>[];
}) => <>{repositoryNamesOf(repositories)}</>;
