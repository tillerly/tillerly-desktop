import { Injectable } from '@nestjs/common';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { assertNoRefusal } from '../assert';
import { FolderNotUnderRoot } from '../common.errors';
import type { DomainError } from '../domain-error';

// A folder of the Runner's named by a job — a run's, a plan's — held to one folder under its root
// (D176), whatever the id the protocol let through: the path relative to the root is one
// segment, neither the root itself, nor absolute, nor `..` — a name that is a path of its own
// (`/etc`) resolves outside the root and is refused. The Runner removes a run's folder whole
// when the run ends, so a name that left its root would remove what it named.
@Injectable()
export class PathContainmentUtils {
  // What the path relative to its root must be, each rule in turn: the first that does not hold
  // refuses it.
  private readonly rules: readonly ((inside: string) => boolean)[] = [
    (inside) => inside !== '',
    (inside) => !isAbsolute(inside),
    (inside) => inside !== '..',
    (inside) => !inside.includes(sep),
  ];

  // The folder of that name under its root; refused when it is not one folder under it.
  childOf(root: string, name: string): string {
    assertNoRefusal(this.refusalOf(root, name));
    return resolve(root, name);
  }

  // Whether a path is the folder itself or below it, by whole segments: `<dataDir>-clones` is not
  // within `<dataDir>`.
  isWithin(folder: string, path: string): boolean {
    const inside = relative(folder, path);
    return inside === '' || (!isAbsolute(inside) && inside.split(sep)[0] !== '..');
  }

  refusalOf(root: string, name: string): DomainError | null {
    const inside = relative(root, resolve(root, name));
    return this.rules.every((holds) => holds(inside)) ? null : new FolderNotUnderRoot(name, root);
  }
}
