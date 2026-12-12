import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  ONE_TIME_CODE_TRIES,
  PASSWORD_RESET_CODE_REFUSED,
  REGISTRATION_CODE_REFUSED,
} from '../../src/one-time-codes/one-time-codes.constants';
import type { UseOneTimeCode } from '../../src/one-time-codes/one-time-codes.interface';
import { OneTimeCodesService } from '../../src/one-time-codes/one-time-codes.service';
import type { OneTimeCodePurpose } from '../../src/one-time-codes/one-time-codes.types';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { newEmail } from './own-way-in';

// The one-time codes (D189) on a real PostgreSQL database, through the module's own calls: the tries
// counted in one statement whatever arrives at once, a code consumed once, what the flow asks counted as
// a try, a step's refusal undoing the code's use, and each purpose refused in its own words.
let app: IsolationApp;
let codes: OneTimeCodesService;

beforeAll(async () => {
  app = await startIsolationApp();
  codes = app.get(OneTimeCodesService);
}, 60_000);

afterAll(async () => {
  await app.close();
});

const DETAILS = { name: 'Ada', passwordHash: 'scrypt$hash' };

// A flow's own refusal, raised by its step.
class StepRefused extends Error {
  readonly code = 'STEP_REFUSED';
}

const wrongOf = (code: string): string => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

const rowOf = (purpose: OneTimeCodePurpose, email: string) =>
  app.db.prisma.oneTimeCode.findUnique({ where: { purpose_email: { purpose, email } } });

const issued = (purpose: OneTimeCodePurpose, email: string): Promise<string> =>
  codes.issue({ purpose, email, details: purpose === 'registration' ? DETAILS : null });

const typed = (
  purpose: OneTimeCodePurpose,
  email: string,
  code: string,
  right = true,
): UseOneTimeCode => ({ purpose, email, code, rightWhen: () => Promise.resolve(right) });

// The code a refusal answered, or null for a use that went through.
const refusalOf = (settled: PromiseSettledResult<unknown>): string | null =>
  settled.status === 'rejected' ? (settled.reason as { code: string }).code : null;

describe('OneTimeCodesService', () => {
  test('Given a registration’s code issued, when it is typed right, then the step runs with its details and its value is answered, the row gone', async () => {
    const email = newEmail('right');
    const code = await issued('registration', email);

    const answered = await codes.use(typed('registration', email, code), (open) =>
      Promise.resolve(open.details),
    );

    expect(answered).toEqual(DETAILS);
    expect(await rowOf('registration', email)).toBeNull();
  });

  test(`Given twelve wrong codes typed at once, when they arrive, then each is refused, no more than ${ONE_TIME_CODE_TRIES} are counted, and the right one is then refused: the code spent`, async () => {
    const email = newEmail('at-once');
    const code = await issued('registration', email);

    const settled = await Promise.allSettled(
      Array.from({ length: 12 }, () =>
        codes.use(typed('registration', email, wrongOf(code)), () => Promise.resolve('made')),
      ),
    );

    expect(settled.map(refusalOf)).toEqual(Array(12).fill(REGISTRATION_CODE_REFUSED));
    expect(await rowOf('registration', email)).toBeNull();
    await expect(
      codes.use(typed('registration', email, code), () => Promise.resolve('made')),
    ).rejects.toMatchObject({ code: REGISTRATION_CODE_REFUSED });
  });

  test(`Given ${ONE_TIME_CODE_TRIES - 1} wrong codes typed at once, when the right one follows, then each wrong one was counted and the right one still goes through`, async () => {
    const email = newEmail('under');
    const code = await issued('password_reset', email);

    await Promise.allSettled(
      Array.from({ length: ONE_TIME_CODE_TRIES - 1 }, () =>
        codes.use(typed('password_reset', email, wrongOf(code)), () => Promise.resolve('set')),
      ),
    );

    expect((await rowOf('password_reset', email))?.tries).toBe(ONE_TIME_CODE_TRIES - 1);
    expect(
      await codes.use(typed('password_reset', email, code), () => Promise.resolve('set')),
    ).toBe('set');
  });

  test('Given the right code typed twice at once, when both arrive, then the step runs once and the other use is refused', async () => {
    const email = newEmail('twice');
    const code = await issued('registration', email);
    let steps = 0;
    const step = () => {
      steps += 1;
      return Promise.resolve(steps);
    };

    const settled = await Promise.allSettled([
      codes.use(typed('registration', email, code), step),
      codes.use(typed('registration', email, code), step),
    ]);

    expect(settled.map(refusalOf).sort()).toEqual([REGISTRATION_CODE_REFUSED, null].sort());
    expect(steps).toBe(1);
  });

  test('Given a code past its 15 minutes, when it is typed right, then it is refused and its row deleted', async () => {
    const email = newEmail('expired');
    const code = await issued('password_reset', email);
    await app.db.prisma.oneTimeCode.update({
      where: { purpose_email: { purpose: 'password_reset', email } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(
      codes.use(typed('password_reset', email, code), () => Promise.resolve('set')),
    ).rejects.toMatchObject({ code: PASSWORD_RESET_CODE_REFUSED });
    expect(await rowOf('password_reset', email)).toBeNull();
  });

  test('Given the right code and what the flow asks not holding, when it is typed, then it is refused and counted as a wrong try, and the code is still good after', async () => {
    const email = newEmail('right-when');
    const code = await issued('registration', email);

    await expect(
      codes.use(typed('registration', email, code, false), () => Promise.resolve('made')),
    ).rejects.toMatchObject({ code: REGISTRATION_CODE_REFUSED });

    expect((await rowOf('registration', email))?.tries).toBe(1);
    expect(await codes.use(typed('registration', email, code), () => Promise.resolve('made'))).toBe(
      'made',
    );
  });

  test('Given a step that refuses, when the right code is typed, then the code is not used: the refusal undoes it, and the code still goes through after', async () => {
    const email = newEmail('step-refused');
    const code = await issued('registration', email);

    await expect(
      codes.use(typed('registration', email, code), () => Promise.reject(new StepRefused())),
    ).rejects.toMatchObject({ code: 'STEP_REFUSED' });

    expect(await rowOf('registration', email)).not.toBeNull();
    expect(await codes.use(typed('registration', email, code), () => Promise.resolve('made'))).toBe(
      'made',
    );
  });

  test('Given a second code issued for the email and purpose, when the first is typed, then it is refused and the second goes through: one code per purpose and email', async () => {
    const email = newEmail('replaced');
    const first = await issued('password_reset', email);
    const second = await issued('password_reset', email);

    await expect(
      codes.use(typed('password_reset', email, first), () => Promise.resolve('set')),
    ).rejects.toMatchObject({ code: PASSWORD_RESET_CODE_REFUSED });
    expect(
      await codes.use(typed('password_reset', email, second), () => Promise.resolve('set')),
    ).toBe('set');
  });

  test('Given a registration’s code and a reset’s for one email, when the reset’s is typed for the registration, then it is refused: the purposes do not mix', async () => {
    const email = newEmail('purposes');
    await issued('registration', email);
    const resetCode = await issued('password_reset', email);

    await expect(
      codes.use(typed('registration', email, resetCode), () => Promise.resolve('made')),
    ).rejects.toMatchObject({ code: REGISTRATION_CODE_REFUSED });
    expect(
      await codes.use(typed('password_reset', email, resetCode), () => Promise.resolve('set')),
    ).toBe('set');
  });
});
