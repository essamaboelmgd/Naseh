import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Input } from './Field';

/** A password field that can show what was typed. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, 'type' | 'addon'>) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Input
      {...props}
      type={shown ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      addon={
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-label={t(shown ? 'اخفي كلمة المرور' : 'اظهر كلمة المرور')}
          className="-me-2 grid size-11 place-items-center text-ink-600 hover:text-ink-900"
        >
          <Icon className="size-5" aria-hidden />
        </button>
      }
    />
  );
}
