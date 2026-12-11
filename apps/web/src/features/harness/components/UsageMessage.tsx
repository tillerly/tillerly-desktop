import { USAGE_MESSAGE } from '../usage-messages';
import type { HarnessUsageView } from '@tillerly/contracts/harnesses/harnesses.types';

// What the harness said with its reading, in the shape its state asks for.
export const UsageMessage = ({
  reading,
}: {
  reading: Pick<HarnessUsageView, 'state' | 'message'>;
}) => {
  const Message = USAGE_MESSAGE[reading.state];
  if (Message === null) {
    return null;
  }
  return <Message message={reading.message ?? ''} />;
};
