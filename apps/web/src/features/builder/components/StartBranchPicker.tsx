import { useTranslation } from 'react-i18next';
import { BranchPicker, useProjects } from '@/features/workspace';
import { baseBranchOf, startBranchSentenceOf } from '../start-branch';

interface StartBranchPickerProps {
  id: string;
  describedBy: string | undefined;
  projectId: string;
  // The existing branch chosen, null for a new one.
  value: string | null;
  // The new branch the ticket would start on, as the list names it; null when unknown.
  newBranch: string | null;
  onChange: (branch: string | null) => void;
}

// The ticket branch Start puts the ticket on (D136): a new one, or one of its repository's branches
// on the code host, found by its name, each with its open pull request — its base branch never
// offered, which Start would refuse.
export const StartBranchPicker = ({
  id,
  describedBy,
  projectId,
  value,
  newBranch,
  onChange,
}: StartBranchPickerProps) => {
  const { t } = useTranslation('builder');
  const projects = useProjects();
  const shown = startBranchSentenceOf(value, newBranch);
  const newShown = startBranchSentenceOf(null, newBranch);
  return (
    <BranchPicker
      id={id}
      describedBy={describedBy}
      projectId={projectId}
      excluded={baseBranchOf(projects.data, projectId)}
      shown={t(shown.key, shown.values)}
      firstChoice={t(newShown.key, newShown.values)}
      onChange={onChange}
    />
  );
};
