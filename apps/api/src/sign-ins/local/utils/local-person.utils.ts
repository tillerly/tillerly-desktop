import { Injectable } from '@nestjs/common';
import { userInfo } from 'node:os';
import type { LocalPerson } from '../../../users/users.interface';
import {
  LOCAL_PERSON_DOMAIN,
  LOCAL_PERSON_SUBJECT_PREFIX,
  NOT_OF_A_LOCAL_PART,
} from '../local-sign-ins.constants';

// The person of a person's machine (D185): the system's user the API runs as —
// a service of theirs —, named by their username, their email <username>@localhost, their subject
// local:<username>. A username holding what an email cannot (an '@', a space) has each run of it made
// a '-' in the email only.
@Injectable()
export class LocalPersonUtils {
  // The person of the system's user the process runs as: its one read of the machine.
  person(): LocalPerson {
    return this.personOf(userInfo().username);
  }

  personOf(username: string): LocalPerson {
    const localPart = username.toLowerCase().replace(NOT_OF_A_LOCAL_PART, '-');
    return {
      name: username,
      email: `${localPart}@${LOCAL_PERSON_DOMAIN}`,
      subject: `${LOCAL_PERSON_SUBJECT_PREFIX}${username}`,
    };
  }
}
