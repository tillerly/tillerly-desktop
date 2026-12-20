import { useTranslation } from 'react-i18next';
import { baseBranchSentenceOf } from '../base-branch';
import { BranchPicker } from './BranchPicker';

interface BaseBranchPickerProps {
  id: string;
  describedBy: string | undefined;
  projectId: string;
  // The branch chosen, null to follow the default one detected.
  value: string | null;
  detected: string | null;
  onChange: (branch: string | null) => void;
}

// The base branch of a project, chosen in a list (D120): the default branch followed, or one of its
// repository's branches on the code host, found by its name.
export const BaseBranchPicker = ({
  id,
  describedBy,
  projectId,
  value,
  detected,
  onChange,
}: BaseBranchPickerProps) => {
  const { t } = useTranslation('workspace');
  const shown = baseBranchSentenceOf(value, detected);
  return (
    <BranchPicker
      id={id}
      describedBy={describedBy}
      name="chosenBaseBranch"
      projectId={projectId}
      excluded={null}
      shown={t(shown.key, shown.values)}
      firstChoice={t('configure.baseBranch.followDefault')}
      onChange={onChange}
    />
  );
};
