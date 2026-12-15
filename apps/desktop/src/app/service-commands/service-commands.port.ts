import type { ApiServiceReport, ApiStep } from '../../service/api/api-service.types';
import type { ServiceReport } from '../../service/service.types';
import type { CommandResult, RunnerServiceRequest } from '../runner-app.interface';

// The services of the user the application writes and drives itself (D200): the Runner's —
// installed, started, stopped, restarted, its variables written again — and the API's, each read
// whole. No command in between: launchd and systemd are reached in this process, and what a
// command said is kept as a command's was, for the window.
export abstract class ServiceCommands {
  // A command of the Runner's service, with the values of the variables it sets.
  abstract runner(request: RunnerServiceRequest): Promise<CommandResult>;

  // The Runner's service as it is: installed, running, its pairing and the variables chosen.
  abstract runnerReport(): Promise<ServiceReport>;

  // A step of the API's service: installed, started, restarted.
  abstract api(step: ApiStep): Promise<CommandResult>;

  // The API's service as it is: installed, running, its start and its endpoint.
  abstract apiReport(): Promise<ApiServiceReport>;
}
