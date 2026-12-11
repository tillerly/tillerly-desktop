import { Injectable } from '@nestjs/common';
import { TextUtils } from '../../../common/utils/text.utils';
import type { HarnessEventParser } from '../../harnesses.interface';
import type { HarnessEvent } from '../../../protocol/harnesses/harnesses.types';
import {
  DETAIL_LENGTH,
  NOT_JSON,
  SHORT_LENGTH,
  TODO_MARKS,
  TOOL_SUBJECT_KEYS,
  TOOL_TARGET_KEYS,
} from '../claude.constants';
import type { ClaudeEventHandler, ClaudePartRenderer } from '../claude.interface';
import type { ClaudeContentPart, ClaudeStreamEvent } from '../claude.types';
import { streamEventSchema, todosSchema } from '../claude.validators';

// Turns Claude Code's stream-json events into dashboard log lines: what the agent says it is doing,
// every tool call with its main argument, failed tool calls, API retries, and the final result.
// Lines that are not JSON (CLI errors) are kept as they are.
@Injectable()
export class ClaudeEventParserUtils implements HarnessEventParser {
  private readonly handlers: readonly ClaudeEventHandler[] = [
    {
      matches: (event) => event.type === 'system' && event.subtype === 'init',
      parse: (event, nested) => this.init(event, nested),
    },
    {
      matches: (event) => event.type === 'system' && event.subtype === 'api_retry',
      parse: (event, nested) => this.retry(event, nested),
    },
    {
      matches: (event) => event.type === 'assistant' && event.message !== undefined,
      parse: (event, nested) => this.assistant(event, nested),
    },
    {
      matches: (event) => event.type === 'user' && event.message !== undefined,
      parse: (event, nested) => this.toolErrors(event, nested),
    },
    { matches: (event) => event.type === 'result', parse: (event) => this.result(event) },
  ];

  // What each part of an assistant message shows; a part of another type shows nothing.
  private readonly parts: ReadonlyMap<string, ClaudePartRenderer> = new Map<
    string,
    ClaudePartRenderer
  >([
    ['text', { render: (part, nested) => this.text(part, nested) }],
    ['tool_use', { render: (part, nested) => this.toolUse(part, nested) }],
  ]);

  constructor(private readonly texts: TextUtils) {}

  parseLine(line: string): HarnessEvent[] {
    const trimmed = line.trim();
    if (trimmed === '') {
      return [];
    }
    const json = this.jsonOf(trimmed);
    if (json === NOT_JSON) {
      return [{ type: 'log', kind: 'system', message: trimmed, nested: false }];
    }
    const parsed = streamEventSchema.safeParse(json);
    if (!parsed.success) {
      return [];
    }
    const event = parsed.data;
    return (
      this.handlers
        .find((handler) => handler.matches(event))
        ?.parse(event, Boolean(event.parent_tool_use_id)) ?? []
    );
  }

  private jsonOf(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return NOT_JSON;
    }
  }

  private init(event: ClaudeStreamEvent, nested: boolean): HarnessEvent[] {
    const mcpServers = event.mcp_servers.map((server) => ({
      name: server.name ?? '?',
      status: server.status ?? '?',
    }));
    const servers = mcpServers.map((server) => `${server.name} ${server.status}`).join(', ');
    return [
      { type: 'init', model: event.model, sessionId: event.session_id, mcpServers },
      {
        type: 'log',
        kind: 'system',
        message: `Started ${event.model ?? 'agent'} · MCP: ${servers || 'none'}`,
        nested,
      },
    ];
  }

  private retry(event: ClaudeStreamEvent, nested: boolean): HarnessEvent[] {
    const line: HarnessEvent = {
      type: 'log',
      kind: 'retry',
      message: `API error ${event.error_status ?? '?'} ${event.error ?? ''}, retry ${event.attempt ?? '?'}/${event.max_retries ?? '?'}`,
      nested,
    };
    const loginHint: HarnessEvent = {
      type: 'log',
      kind: 'retry',
      message: 'Authentication failed: log in again with /login, or update Claude Code',
      nested,
    };
    return event.error_status === 401 && event.attempt === 1 ? [line, loginHint] : [line];
  }

  private assistant(event: ClaudeStreamEvent, nested: boolean): HarnessEvent[] {
    return (event.message?.content ?? []).flatMap(
      (part) => this.parts.get(part.type ?? '')?.render(part, nested) ?? [],
    );
  }

  private text(part: ClaudeContentPart, nested: boolean): HarnessEvent[] {
    const text = part.text?.trim() ?? '';
    return text === '' ? [] : [{ type: 'log', kind: 'text', message: text, nested }];
  }

  private toolUse(part: ClaudeContentPart, nested: boolean): HarnessEvent[] {
    const name = part.name ?? '?';
    const input = part.input ?? {};
    if (name === 'TodoWrite') {
      return [{ type: 'log', kind: 'tool', message: `☰ Plan\n${this.todoLines(input)}`, nested }];
    }
    return [
      {
        type: 'log',
        kind: 'tool',
        message: `→ ${this.toolName(name)}${this.toolDetail(input)}`,
        nested,
        detail: this.clip(JSON.stringify(input, null, 2)),
      },
    ];
  }

  private toolErrors(event: ClaudeStreamEvent, nested: boolean): HarnessEvent[] {
    return (event.message?.content ?? [])
      .filter((part) => part.type === 'tool_result' && part.is_error === true)
      .map((part): HarnessEvent => {
        const text = this.textOf(part.content);
        return {
          type: 'log',
          kind: 'tool_error',
          message: `✗ ${this.short(text)}`,
          nested,
          detail: this.clip(text),
        };
      });
  }

  private result(event: ClaudeStreamEvent): HarnessEvent[] {
    const denials = event.permission_denials.flatMap((denial) =>
      denial.tool_name === undefined ? [] : [denial.tool_name],
    );
    return [
      {
        type: 'result',
        isError: event.is_error === true,
        subtype: event.subtype,
        durationMs: event.duration_ms,
        numTurns: event.num_turns,
        costUsd: event.total_cost_usd,
        summary: event.result,
        permissionDenials: [...new Set(denials)],
      },
    ];
  }

  private short(text: string): string {
    return this.texts.cut(text.replace(/\s+/g, ' ').trim(), SHORT_LENGTH);
  }

  private clip(text: string): string {
    return this.texts.cut(text, DETAIL_LENGTH);
  }

  private toolName(name: string): string {
    return name.replace(/^mcp__(claude_ai_)?/, '').replace('__', ' ');
  }

  private scalar(value: unknown): string | undefined {
    return typeof value === 'number'
      ? String(value)
      : typeof value === 'string'
        ? value
        : undefined;
  }

  // The main argument of a tool call: the ticket first, then what the tool acts on.
  private toolDetail(input: Record<string, unknown>): string {
    const target = TOOL_TARGET_KEYS.map((key) => this.scalar(input[key])).find(
      (value) => value !== undefined,
    );
    const subject = TOOL_SUBJECT_KEYS.map((key) => this.scalar(input[key])).find(
      (value) => value !== undefined,
    );
    const parts = [target, subject].filter(
      (part): part is string => part !== undefined && part !== '',
    );
    return parts.length === 0 ? '' : `: ${this.short(parts.join(' · '))}`;
  }

  private todoLines(input: Record<string, unknown>): string {
    return todosSchema
      .parse(input.todos)
      .map((todo) => `  ${TODO_MARKS.get(todo.status ?? '') ?? '·'} ${todo.content ?? ''}`)
      .join('\n');
  }

  private textOf(content: ClaudeContentPart['content']): string {
    return typeof content === 'string'
      ? content
      : (content ?? []).map((part) => part.text ?? '').join(' ');
  }
}
