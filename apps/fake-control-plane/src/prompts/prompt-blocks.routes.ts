import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import {
  createPromptBlockBodySchema,
  duplicatePromptBlockBodySchema,
  promptBlockIdParamSchema,
  promptBlocksQuerySchema,
  updatePromptBlockBodySchema,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.validators';
import type { ParamsUtils } from '../common/utils/params.utils';
import type { RowsUtils } from '../common/utils/rows.utils';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { PromptsBuilders } from './prompts.builders';
import { PROMPT_BLOCK_NOT_FOUND } from './prompts.constants';
import type { PromptsState } from './prompts.interface';

// The library of blocks (D152): the platform's built-in ones and the member's own, searched, one made,
// copied, changed or deleted. Schema rules only: a built-in block is changed and deleted all the same
// (D172).
export class PromptBlocksRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<PromptsState>,
    private readonly builders: PromptsBuilders,
    private readonly rows: RowsUtils,
    private readonly params: ParamsUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/prompt-blocks',
        { caller: 'person', query: promptBlocksQuerySchema },
        (call) =>
          this.stateOf(call).blocks.filter(
            (block) =>
              (call.query.actor === undefined || block.actors.includes(call.query.actor)) &&
              this.matches(block, call.query.q),
          ),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/prompt-blocks',
        { caller: 'person', body: createPromptBlockBodySchema },
        (call) =>
          this.added(call, this.builders.createdBlock(this.world.nextId('block'), call.body)),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/prompt-blocks/:id/duplicate',
        { caller: 'person', body: duplicatePromptBlockBodySchema },
        (call) =>
          this.added(call, this.builders.copied(this.world.nextId('block'), this.blockOf(call))),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/prompt-blocks/:id',
        { caller: 'person', body: updatePromptBlockBodySchema },
        (call) => {
          const block = this.builders.updatedBlock(this.blockOf(call), call.body);
          const state = this.stateOf(call);
          state.blocks = this.rows.replaced(state.blocks, block);
          return block;
        },
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/prompt-blocks/:id',
        { caller: 'person' },
        (call) => {
          const state = this.stateOf(call);
          state.blocks = this.rows.removed(state.blocks, this.idOf(call), PROMPT_BLOCK_NOT_FOUND);
        },
      ),
    ];
  }

  // A search of the names and descriptions, whatever the case.
  private matches(block: PromptBlockView, query: string): boolean {
    const words = `${block.name} ${block.description ?? ''}`.toLowerCase();
    return words.includes(query.toLowerCase());
  }

  private added(call: FakeCall<object, object>, block: PromptBlockView): PromptBlockView {
    const state = this.stateOf(call);
    state.blocks = state.blocks.concat(block);
    return block;
  }

  private stateOf(call: FakeCall<object, object>): PromptsState {
    return this.store.of(call.person().tenant.id);
  }

  private idOf(call: FakeCall<object, object>): string {
    return this.params.parsed(promptBlockIdParamSchema, call.param('id'));
  }

  private blockOf(call: FakeCall<object, object>): PromptBlockView {
    return this.rows.found(this.stateOf(call).blocks, this.idOf(call), PROMPT_BLOCK_NOT_FOUND);
  }
}
