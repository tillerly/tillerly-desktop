import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@tillerly/ui/atoms/input-group';

type PasswordInputProps = Omit<ComponentProps<typeof InputGroupInput>, 'type'>;

// A password field the person can read back before sending it: a button shows and hides what they
// typed, in place of a second field to type it again. The button says what it will do.
export const PasswordInput = (props: PasswordInputProps) => {
  const { t } = useTranslation(UI_NAMESPACE);
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOffIcon : EyeIcon;
  return (
    <InputGroup>
      <InputGroupInput type={shown ? 'text' : 'password'} {...props} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label={shown ? t('password.hide') : t('password.show')}
          onClick={() => setShown((current) => !current)}
        >
          <Icon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
};
