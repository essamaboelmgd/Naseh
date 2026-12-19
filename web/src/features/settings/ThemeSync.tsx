import { useEffect } from 'react';
import { useMe } from '@/features/auth/session-hooks';
import { useLocalTheme } from './preferences';

export function ThemeSync() {
  const me = useMe();
  const localTheme = useLocalTheme();
  const selected = me.data?.user.theme ?? localTheme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = selected === 'dark' || (selected === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [selected]);

  return null;
}
