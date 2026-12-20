import { Injectable } from '@nestjs/common';
import {
  NULL_CHARACTER,
  NULL_CHARACTER_IN_TARGET,
  NULL_CHARACTER_REFUSED,
} from '../common.constants';
import type { JsonPlace } from '../common.interface';
import type { JsonLevel, RequestIssue } from '../common.types';
import { jsonLevelSchema } from '../common.validators';

// Where a request holds a null character (U+0000), which PostgreSQL stores in no text: its target —
// an id of the path, a value of the query —, read at the door (nullCharacterMiddleware), and the texts
// and the keys of its JSON body, read once the guards and the rate limits let it in
// (NullCharacterInterceptor). One issue naming the first place found, by its path as the pipe names a
// field (`items.0.title`); none for a request the database can store.
@Injectable()
export class NullCharacterUtils {
  // The target names no field, as a path parameter refused by the pipe names none.
  targetIssuesOf(target: string): RequestIssue[] {
    return this.issuesAt(NULL_CHARACTER_IN_TARGET.test(target) ? [''] : []);
  }

  // A key names the object holding it.
  bodyIssuesOf(body: unknown): RequestIssue[] {
    return this.issuesAt(this.firstPathIn(body));
  }

  private issuesAt(paths: string[]): RequestIssue[] {
    return paths.map((path) => ({ path, message: NULL_CHARACTER_REFUSED }));
  }

  // The body read a level at a time and never by recursion — body-parser takes a body nested a hundred
  // thousand deep, which a recursive reading would answer with a stack overflow —, the shallowest place
  // first, and read until the first place that holds the character: each place is read once, by
  // jsonLevelSchema (a value outside JSON reads as none), a text checked, a list's or an object's keys
  // checked and its items queued with a link to it. The path is written once, for the place found, so
  // that the reading costs the body's size whatever it holds. That path alone, or none.
  private firstPathIn(body: unknown): string[] {
    const places: JsonPlace[] = [{ value: body, key: '', holder: null }];
    for (let next = 0; next < places.length; next += 1) {
      const value = places[next]?.value;
      const level = jsonLevelSchema.safeParse(value).data;
      const entries = this.entriesOf(level, value);
      if (this.textOf(level).includes(NULL_CHARACTER) || this.keyHolds(entries)) {
        return [this.pathOf(places, next)];
      }
      entries.forEach(([key, item]) => places.push({ value: item, key, holder: next }));
    }
    return [];
  }

  private textOf(level: JsonLevel | undefined): string {
    return typeof level === 'string' ? level : '';
  }

  // The items of a list, by their index, or of an object, by their key — listed from the value itself,
  // since the schema's copy of an object drops an own `__proto__` key, which JSON.parse keeps; none of
  // a value that holds none.
  private entriesOf(level: JsonLevel | undefined, value: unknown): [string, unknown][] {
    return typeof level === 'object' &&
      level !== null &&
      typeof value === 'object' &&
      value !== null
      ? Object.entries(value)
      : [];
  }

  private keyHolds(entries: readonly [string, unknown][]): boolean {
    return entries.some(([key]) => key.includes(NULL_CHARACTER));
  }

  // A place's path from the body's root, its holders' keys joined as the pipe joins a field's.
  private pathOf(places: readonly JsonPlace[], index: number): string {
    const keys: string[] = [];
    for (let place = places[index]; place.holder !== null; place = places[place.holder]) {
      keys.push(place.key);
    }
    return keys.toReversed().join('.');
  }
}
