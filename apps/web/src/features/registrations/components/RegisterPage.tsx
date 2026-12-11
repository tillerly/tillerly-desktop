import { useState } from 'react';
import { CODE_STEPS_START, codeStepAfter, type CodeStep } from '@/lib/form/code-steps';
import { EMPTY_REGISTRATION, type RegistrationValues } from '../form';
import { RegistrationCode } from './RegistrationCode';
import { RegistrationDetails } from './RegistrationDetails';

// Where a person registers (D174), on the two halves of the sign-in (AuthSplit), in two steps of
// one page: their name, email and password, then "Check your email" and the code. The values live
// in this page's state alone — the password above all —: a reload loses them, and the person
// registers again.
export const RegisterPage = () => {
  const [step, setStep] = useState<CodeStep>(CODE_STEPS_START);
  const [values, setValues] = useState<RegistrationValues>(EMPTY_REGISTRATION);
  const steps: Record<CodeStep, () => React.JSX.Element> = {
    email: () => (
      <RegistrationDetails
        values={values}
        onChange={setValues}
        onSent={() => setStep((current) => codeStepAfter(current, 'sent'))}
      />
    ),
    code: () => (
      <RegistrationCode
        values={values}
        onAnotherEmail={() => setStep((current) => codeStepAfter(current, 'anotherEmail'))}
      />
    ),
  };
  return steps[step]();
};
