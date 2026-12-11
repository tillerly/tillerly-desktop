import { useState } from 'react';
import { CODE_STEPS_START, codeStepAfter, type CodeStep } from '@/lib/form/code-steps';
import { ResetCode } from './ResetCode';
import { ResetEmail } from './ResetEmail';

// A password forgotten, on the two halves of the sign-in (AuthSplit), in two steps of one page:
// the email, then the code and the new password. An admin's password link (D115) is unchanged.
export const PasswordResetPage = () => {
  const [step, setStep] = useState<CodeStep>(CODE_STEPS_START);
  const [email, setEmail] = useState('');
  const steps: Record<CodeStep, () => React.JSX.Element> = {
    email: () => (
      <ResetEmail
        email={email}
        onChange={setEmail}
        onSent={() => setStep((current) => codeStepAfter(current, 'sent'))}
      />
    ),
    code: () => (
      <ResetCode
        email={email}
        onAnotherEmail={() => setStep((current) => codeStepAfter(current, 'anotherEmail'))}
      />
    ),
  };
  return steps[step]();
};
