import { Injectable } from '@nestjs/common';
import { VendorError } from '../../connectors.errors';
import { VENDOR_NOT_FOUND_STATUS } from '../vendors.constants';

// A vendor asked whether it has something — a branch, a member of a project —, which answers 404 for
// none: one rule for every adapter that asks so.
@Injectable()
export class VendorAbsenceUtils {
  // What a vendor answers 404 for is none; any other failure is thrown, never taken for a no.
  noneOrThrow(error: unknown): false {
    if (error instanceof VendorError && error.status === VENDOR_NOT_FOUND_STATUS) {
      return false;
    }
    throw error;
  }
}
