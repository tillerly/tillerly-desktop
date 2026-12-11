import { Injectable } from '@nestjs/common';
import { extname, join, normalize } from 'node:path';
import { PathContainmentUtils } from '../../../common/utils/path-containment.utils';
import { CONTENT_TYPES, DASHBOARD_INDEX, DEFAULT_CONTENT_TYPE } from '../dashboard.constants';

// The file of the dashboard's bundle a path names (D180): under the bundle's folder only — a path
// that leaves it (`..`, an encoded one) names its index.html, as any path that is no file —, and the
// type it is served as.
@Injectable()
export class DashboardFilesUtils {
  constructor(private readonly containment: PathContainmentUtils) {}

  // The file a path names under the folder, or the index.html when it names none there.
  fileOf(root: string, path: string): string {
    const named = join(root, normalize(this.decoded(path)));
    return named !== root && this.containment.isWithin(root, named) ? named : this.indexOf(root);
  }

  indexOf(root: string): string {
    return join(root, DASHBOARD_INDEX);
  }

  contentTypeOf(file: string): string {
    return CONTENT_TYPES[extname(file).toLowerCase()] ?? DEFAULT_CONTENT_TYPE;
  }

  // A path the URL encoded, read; one that does not decode names no file.
  private decoded(path: string): string {
    try {
      return decodeURIComponent(path);
    } catch {
      return '';
    }
  }
}
