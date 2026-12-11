import { Injectable } from '@nestjs/common';
import { FILE_ABSENT_CODES } from '../common.constants';
import { fileFailureSchema } from '../common.validators';

// A failure of the file system read for what it says ("A security check never fails open in silence",
// standards-review): a file or a folder that is not there (FILE_ABSENT_CODES) is what its
// absence means to the caller; any other failure — one the Runner may not read — is rejected as it
// came, never read as none. The handler of a reading's `.catch`, in place of `() => []` or
// `() => null`, which the lint refuses.
@Injectable()
export class FileFailureUtils {
  // `absent` when the failure says the path is not there — one of `codes`, FILE_ABSENT_CODES unless
  // the caller names what else means nothing there to it —; the failure rejected again otherwise.
  absentOr<T>(failure: unknown, absent: T, codes = FILE_ABSENT_CODES): Promise<T> {
    return codes.includes(fileFailureSchema.parse(failure).code)
      ? Promise.resolve(absent)
      : Promise.reject(failure);
  }
}
