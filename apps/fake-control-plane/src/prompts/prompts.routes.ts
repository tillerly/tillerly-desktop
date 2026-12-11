import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PromptSource,
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import {
  activateVersionBodySchema,
  createPromptBodySchema,
  promptActorParamSchema,
  renamePromptBodySchema,
  revisionHashParamSchema,
  saveDraftBodySchema,
  saveVersionBodySchema,
  versionNumberParamSchema,
} from '@tillerly/contracts/custom-prompts/custom-prompts.validators';
import type { CaseTable } from '../common/utils/cases.types';
import type { CasesUtils } from '../common/utils/cases.utils';
import type { ParamsUtils } from '../common/utils/params.utils';
import type { RowsUtils } from '../common/utils/rows.utils';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { PromptsBuilders } from './prompts.builders';
import {
  PROMPT_NOT_FOUND,
  PROMPT_REVISION_NOT_FOUND,
  VERSION_NOT_FOUND,
} from './prompts.constants';
import type { PromptStartContext, PromptsState } from './prompts.interface';
import type { PromptParts, PromptStart } from './prompts.types';

// The Prompt Studio (D152): the member's Custom prompts — the library, one made, renamed, archived,
// its draft saved, a version saved, read and restored, the one each actor runs —, and a revision of
// a Default prompt's part. Schema rules only: a draft changed since its editor read it is saved all
// the same (D172).
export class PromptsRoutes implements RouteGroup {
  // What a new prompt's draft starts from, by its source.
  private readonly starts: CaseTable<PromptSource, 'kind', PromptStartContext, PromptStart> = {
    blank: () => ({ text: '', originRevision: null }),
    default: (_source, start) => ({
      text: this.builders.defaultInstructionsOf(start.actorType),
      originRevision: this.builders.instructionsRevisionOf(start.actorType),
    }),
    version: (source, start) => ({
      text: this.versionById(start.state, source.versionId).text,
      originRevision: null,
    }),
  };

  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<PromptsState>,
    private readonly builders: PromptsBuilders,
    private readonly rows: RowsUtils,
    private readonly params: ParamsUtils,
    private readonly cases: CasesUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered('GET /api/tenants/:tenantId/prompts', { caller: 'person' }, (call) =>
        this.builders.library(this.stateOf(call)),
      ),
      this.define.empty(
        'PUT /api/tenants/:tenantId/prompts/active/:actorType',
        { caller: 'person', body: activateVersionBodySchema },
        (call) => this.activate(call, call.body.versionId),
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/prompts/active/:actorType',
        { caller: 'person' },
        (call) => {
          this.stateOf(call).actives.delete(this.actorOf(call));
        },
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/prompts',
        { caller: 'person', body: createPromptBodySchema },
        (call) => {
          const state = this.stateOf(call);
          const start = this.startOf(state, call.body.actorType, call.body.from);
          const prompt = this.builders.created({
            id: this.world.nextId('prompt'),
            actorType: call.body.actorType,
            name: call.body.name,
            originRevision: start.originRevision,
            draft: { text: start.text, updatedAt: this.world.now() },
          });
          state.prompts = state.prompts.concat(prompt);
          state.versions.set(prompt.id, []);
          return prompt;
        },
      ),
      this.define.answered('GET /api/tenants/:tenantId/prompts/:id', { caller: 'person' }, (call) =>
        this.promptOf(call),
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/prompts/:id',
        { caller: 'person', body: renamePromptBodySchema },
        (call) => {
          const prompt = this.promptOf(call);
          const parts = this.partsOf(prompt);
          parts.name = call.body.name;
          return this.save(call, this.builders.rebuilt(prompt, parts));
        },
      ),
      this.define.empty(
        'DELETE /api/tenants/:tenantId/prompts/:id',
        { caller: 'person' },
        (call) => {
          const prompt = this.promptOf(call);
          const parts = this.partsOf(prompt);
          parts.archived = true;
          this.save(call, this.builders.rebuilt(prompt, parts));
        },
      ),
      this.define.answered(
        'PUT /api/tenants/:tenantId/prompts/:id/draft',
        { caller: 'person', body: saveDraftBodySchema },
        (call) => this.withDraft(call, this.promptOf(call), call.body.text).draft,
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/prompts/:id/versions',
        { caller: 'person', body: saveVersionBodySchema },
        (call) => {
          const prompt = this.promptOf(call);
          return this.addVersion(call, prompt, prompt.draft.text, call.body.description ?? null);
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/prompts/:id/versions/:number',
        { caller: 'person' },
        (call) => this.versionOf(call),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/prompts/:id/versions/:number/restore',
        { caller: 'person' },
        (call) => {
          const restored = this.versionOf(call);
          const prompt = this.withDraft(call, this.promptOf(call), restored.text);
          return this.addVersion(call, prompt, restored.text, null);
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/prompt-revisions/:hash',
        { caller: 'person' },
        (call) => {
          const hash = this.params.parsed(revisionHashParamSchema, call.param('hash'));
          const revision = this.builders.revisionOf(hash);
          if (revision === undefined) {
            throw new FakeRefusal(STATUS.notFound, PROMPT_REVISION_NOT_FOUND, `${hash} not found`);
          }
          return revision;
        },
      ),
    ];
  }

  private activate(call: FakeCall<object, object>, versionId: string): void {
    const actorType = this.actorOf(call);
    const state = this.stateOf(call);
    const prompt = state.prompts.find((candidate) =>
      candidate.versions.some((version) => version.id === versionId),
    );
    const version = prompt?.versions.find((candidate) => candidate.id === versionId);
    if (prompt === undefined || version === undefined) {
      throw new FakeRefusal(STATUS.notFound, VERSION_NOT_FOUND, `Version ${versionId} not found`);
    }
    state.actives.set(actorType, this.builders.active(prompt.id, prompt.name, version));
  }

  private startOf(state: PromptsState, actorType: ActorType, source: PromptSource): PromptStart {
    return this.cases.handle(this.starts, 'kind', source, { state, actorType });
  }

  // The prompt's draft is the text now.
  private withDraft(call: FakeCall<object, object>, prompt: PromptView, text: string): PromptView {
    const parts = this.partsOf(prompt);
    parts.draft = { text, updatedAt: this.world.now() };
    return this.save(call, this.builders.rebuilt(prompt, parts));
  }

  // A text as the prompt's next version.
  private addVersion(
    call: FakeCall<object, object>,
    prompt: PromptView,
    text: string,
    description: string | null,
  ): PromptVersionView {
    const state = this.stateOf(call);
    const version = this.builders.version({
      id: this.world.nextId('prompt-version'),
      number: prompt.versions.length + 1,
      description,
      createdAt: this.world.now(),
      text,
    });
    state.versions.set(prompt.id, (state.versions.get(prompt.id) ?? []).concat(version));
    const parts = this.partsOf(prompt);
    parts.versions = prompt.versions.concat(this.builders.versionSummary(version));
    this.save(call, this.builders.rebuilt(prompt, parts));
    return version;
  }

  // The parts of a prompt as they are, for a change to replace one.
  private partsOf(prompt: PromptView): PromptParts {
    return {
      name: prompt.name,
      archived: prompt.archived,
      draft: prompt.draft,
      versions: prompt.versions,
    };
  }

  private versionOf(call: FakeCall<object, object>): PromptVersionView {
    const prompt = this.promptOf(call);
    const number = this.params.parsed(versionNumberParamSchema, call.param('number'));
    const version = (this.stateOf(call).versions.get(prompt.id) ?? []).find(
      (candidate) => candidate.number === number,
    );
    if (version === undefined) {
      throw new FakeRefusal(STATUS.notFound, VERSION_NOT_FOUND, `Version ${number} not found`);
    }
    return version;
  }

  private versionById(state: PromptsState, versionId: string): PromptVersionView {
    return this.rows.found(
      Array.from(state.versions.values()).flat(),
      versionId,
      VERSION_NOT_FOUND,
    );
  }

  private actorOf(call: FakeCall<object, object>): ActorType {
    return this.params.parsed(promptActorParamSchema, call.param('actorType'));
  }

  private stateOf(call: FakeCall<object, object>): PromptsState {
    return this.store.of(call.person().tenant.id);
  }

  private promptOf(call: FakeCall<object, object>): PromptView {
    return this.rows.found(this.stateOf(call).prompts, call.param('id'), PROMPT_NOT_FOUND);
  }

  private save(call: FakeCall<object, object>, prompt: PromptView): PromptView {
    const state = this.stateOf(call);
    state.prompts = this.rows.replaced(state.prompts, prompt);
    return prompt;
  }
}
