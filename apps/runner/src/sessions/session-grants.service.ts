import { Injectable } from '@nestjs/common';
import { MachineConfirmationsService } from '../confirmations/machine-confirmations.service';
import { PermissionRequestsService } from '../permissions/permission-requests.service';
import { CommandSecretsService } from './command-secrets.service';
import type { SessionGrants, SessionGrantsInput } from './sessions.interface';
import { JobSpecUtils } from './utils/job-spec.utils';

// What a session runs outside its sandbox, granted for as long as it runs (D193): what its machine
// confirmed of its member's Policy, asked of the Runner app before anything leaves the sandbox
// (D160) — a command refused stays in it, a command secret refused ends the run —; its command
// secrets, run before its harness, their values in its environment and each named in its log by its
// variable only (D153); and its Permission requests, from then until it ends (D154).
@Injectable()
export class SessionGrantsService {
  constructor(
    private readonly confirmations: MachineConfirmationsService,
    private readonly commandSecrets: CommandSecretsService,
    private readonly permissions: PermissionRequestsService,
    private readonly specs: JobSpecUtils,
  ) {}

  // Grants the session, hands `use` what it was granted, and forgets its Permission requests once
  // `use` is over: what it asked and was not answered is denied, and what its member answered
  // forgotten (D154).
  async within<T>(
    input: SessionGrantsInput,
    use: (grants: SessionGrants) => Promise<T>,
  ): Promise<T> {
    const { job, active, tell } = input;
    const tickets = input.area.tickets.map((ticket) => ticket.key);
    const machine = await this.confirmations.grantsOf({
      runId: job.runId,
      tickets,
      grants: job.memberPolicy,
      reason: 'policy',
      signal: active.stopping.signal,
      timeoutMs: job.timeoutMs,
      tell,
    });
    active.waitedMs = machine.waitedMs;
    // Known before its Permission requests open, which redact them from what leaves the Runner.
    input.output.secretValues = await this.commandSecrets.valuesOf(
      machine.grants.secrets,
      active.stopping.signal,
    );
    machine.grants.secrets.forEach((secret) =>
      tell(`$${secret.variable} filled by its member's command, run outside the sandbox`),
    );
    // Through its harness's permission prompt and its proxy, told in its log — a session granted
    // ask_permission; another, of a control plane before D154, asks nothing.
    const asks = this.specs.asksPermissions(job.policy);
    this.permissions.open({
      runId: job.runId,
      tickets,
      timeoutMs: job.timeoutMs,
      stopping: active.stopping.signal,
      tell,
      redact: input.redact,
      prompt: input.prompt,
      asks,
    });
    try {
      return await use({
        outsideCommands: machine.grants.commands,
        asks,
        askDestination: (destination, hold) =>
          this.permissions.destination(job.runId, destination, hold),
      });
    } finally {
      this.permissions.close(job.runId);
    }
  }
}
