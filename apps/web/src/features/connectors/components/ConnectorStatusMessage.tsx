import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import { STATUS_MESSAGE_CLASS } from '../connector-card';

interface ConnectorStatusMessageProps {
  status: HealthStatus;
  message: string | null;
}

// What the last check of a connector said, in the API's words.
export const ConnectorStatusMessage = ({ status, message }: ConnectorStatusMessageProps) => {
  if (!message) {
    return null;
  }
  return <p className={STATUS_MESSAGE_CLASS[status]}>{message}</p>;
};
