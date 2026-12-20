import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CommandGroup, CommandItem } from '@tillerly/ui/atoms/command';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Async } from '@tillerly/ui/organisms/Async';
import { nextPageErrorOf } from '@tillerly/ui/organisms/next-page';
import { LOAD_MORE, offeredBranchesOf } from '../branch-choices';
import { useBranches } from '../queries';
import type { BranchView } from '@tillerly/contracts/projects/projects.types';

// A line of the list that is not a choice: why there is no branch to choose.
const BranchNote = ({ children }: { children: ReactNode }) => (
  <p className="px-2 py-1.5 text-sm text-muted-foreground">{children}</p>
);

type Branches = ReturnType<typeof useBranches>;

// The last choice of the list while the code host has more branches: it reads the next page
// in place, and says why the page did not come.
const LoadMoreBranches = ({ branches }: { branches: Branches }) => {
  const { t } = useTranslation('workspace');
  if (!branches.hasNextPage) {
    return null;
  }
  return (
    <CommandGroup>
      <CommandItem
        value={LOAD_MORE}
        disabled={branches.isFetchingNextPage}
        onSelect={() => void branches.fetchNextPage()}
      >
        {t(
          branches.isFetchingNextPage
            ? 'configure.baseBranch.loadingMore'
            : 'configure.baseBranch.loadMore',
        )}
      </CommandItem>
      <ErrorNotice error={nextPageErrorOf(branches)} />
    </CommandGroup>
  );
};

interface BranchOptionsProps {
  projectId: string;
  search: string;
  // A branch never offered, whatever the search: Start's base branch; null for none.
  excluded: string | null;
  onPick: (branch: string) => void;
}

// The branches of the project's repository on its code host that the search finds, the most recently
// committed first, a page at a time (D120), each with the open pull request it is the source of
// (D136). No branch is typed by hand: one the code host does not list is not offered, nor the one
// left out. The base branch of a project's form and the branch of Start (builder) choose from it.
export const BranchOptions = ({ projectId, search, excluded, onPick }: BranchOptionsProps) => {
  const { t } = useTranslation('workspace');
  const branches = useBranches(projectId, search);
  return (
    <Async
      query={branches}
      loading={<BranchNote>{t('configure.baseBranch.loading')}</BranchNote>}
      isEmpty={(found) => offeredBranchesOf(found, excluded).length === 0}
      empty={<BranchNote>{t('configure.baseBranch.noMatch')}</BranchNote>}
    >
      {(found) => (
        <>
          <CommandGroup heading={t('configure.baseBranch.branches')}>
            {offeredBranchesOf(found, excluded).map(({ name, pullRequestId }: BranchView) => (
              <CommandItem key={name} value={name} onSelect={() => onPick(name)}>
                <span className="truncate font-mono text-xs">{name}</span>
                {pullRequestId !== null && (
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                    {t('configure.branchPullRequest', { id: pullRequestId })}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
          <LoadMoreBranches branches={branches} />
        </>
      )}
    </Async>
  );
};
