import { Injectable } from '@nestjs/common';
import type { ProjectsSource } from '../../protocol/settings/settings.types';
import { Checkout } from '../checkout.port';
import { CloneCheckout } from '../clone-checkout/clone-checkout.adapter';
import { FolderCheckout } from '../folder-checkout/folder-checkout.adapter';
import type { WorkingArea } from '../projects.interface';
import type { CheckoutRequest } from '../../protocol/projects/projects.types';

// The Runner's checkout: by where its member's projects come from, as the job says (D48) — the
// clones of their repositories folder, or the Runner's own clones of the code host's repositories
// (D83).
@Injectable()
export class SourceCheckout extends Checkout {
  private readonly checkouts: Record<ProjectsSource, Checkout>;

  constructor(folder: FolderCheckout, clones: CloneCheckout) {
    super();
    this.checkouts = { folder, code_host: clones };
  }

  resolve(request: CheckoutRequest, signal: AbortSignal): Promise<WorkingArea> {
    return this.checkouts[request.source].resolve(request, signal);
  }

  // The checkout that made the area lets go of what it holds; the other holds nothing of it.
  release(area: WorkingArea): void {
    Object.values(this.checkouts).forEach((checkout) => checkout.release(area));
  }
}
