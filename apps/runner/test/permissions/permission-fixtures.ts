import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import { TextUtils } from '../../src/common/utils/text.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import type { OutboxItem } from '../../src/control-plane/control-plane.interface';
import { RunnerOutboxService } from '../../src/control-plane/outbox/runner-outbox.service';
import type { HarnessPermissionPrompt } from '../../src/harnesses/harnesses.interface';
import { PermissionRequestsService } from '../../src/permissions/permission-requests.service';
import type { PermissionSession } from '../../src/permissions/permissions.interface';
import { SessionPermissionsService } from '../../src/permissions/session-permissions.service';
import { OutsideCommandsUtils } from '../../src/permissions/utils/outside-commands.utils';
import { PermissionAsksUtils } from '../../src/permissions/utils/permission-asks.utils';
import type { PermissionAsked } from '../../src/protocol/policies/policies.types';
import { RedactionUtils } from '../../src/sessions/utils/redaction.utils';

// The Permission requests of the Runner over an outbox whose API is never reached: what a session asks
// stays in its queue, where a test reads it (`asked`), and the member's answer is handed to the
// requests as the stream would (`requests.answered`).
export const permissionsOver = (confirmations: MachineConfirmationsService) => {
  const outbox = new RunnerOutboxService({} as ControlPlane, new PauseUtils(), new TextUtils());
  const requests = new PermissionRequestsService(
    outbox,
    new PermissionAsksUtils(new OutsideCommandsUtils(), new TextUtils()),
    new OptionalUtils(),
  );
  const prompts = new SessionPermissionsService(
    requests,
    new PermissionAsksUtils(new OutsideCommandsUtils(), new TextUtils()),
    confirmations,
    new ErrorUtils(),
  );
  // The Permission requests posted so far, in order.
  const asked = (): PermissionAsked[] =>
    outbox.pending.flatMap((item: OutboxItem) =>
      item.message.kind === 'permission' ? [item.message.asked] : [],
    );
  return { outbox, requests, prompts, asked };
};

// The value of the session's command secret, GCP_TOKEN.
export const PERMISSION_SECRET = 'ya29.secret-token-value';

// A session of run-1 whose asks are taken, its log lines gathered in `told`, the value of its command
// secret written as its variable by the Runner's own redaction; its timeout a minute unless a test
// waits for it.
export const permissionSessionOf = (
  prompt: HarnessPermissionPrompt,
  told: string[],
  stopping: AbortSignal,
  timeoutMs = 60_000,
): PermissionSession => ({
  runId: 'run-1',
  tickets: ['ACME-143'],
  timeoutMs,
  stopping,
  tell: (message) => {
    told.push(message);
  },
  redact: (text) => new RedactionUtils().redact(text, { GCP_TOKEN: PERMISSION_SECRET }),
  prompt,
  asks: true,
});

// Resolves once the condition holds, checking every few milliseconds: a request posted, a waiter
// added.
export const until = async (holds: () => boolean): Promise<void> => {
  for (let tries = 0; tries < 400 && !holds(); tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};
