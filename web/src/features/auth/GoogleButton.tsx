import { useEffect, useRef } from 'react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { GOOGLE_CLIENT_ID as CLIENT_ID } from './google-config';

interface GoogleCredential {
  credential: string;
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (response: GoogleCredential) => void;
      }): void;
      renderButton(element: HTMLElement, options: Record<string, unknown>): void;
    };
  };
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function loadScript(): Promise<GoogleIdentity> {
  const existing = (window as { google?: GoogleIdentity }).google;
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const loaded = (window as { google?: GoogleIdentity }).google;
      if (loaded) resolve(loaded);
      else reject(new Error('Google Identity Services did not load'));
    };
    script.onerror = () => {
      reject(new Error('Google Identity Services did not load'));
    };
    document.head.append(script);
  });
}

export function GoogleButton({ onCredential }: { onCredential: (idToken: string) => void }) {
  const { locale } = useTranslation();
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  useEffect(() => {
    callback.current = onCredential;
  });

  useEffect(() => {
    const clientId = CLIENT_ID;
    if (!clientId) return;
    let cancelled = false;
    void loadScript().then((google) => {
      if (cancelled || !container.current) return;
      google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          callback.current(response.credential);
        },
      });
      google.accounts.id.renderButton(container.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        width: container.current.offsetWidth,
        text: 'continue_with',
        locale,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  if (!CLIENT_ID) return null;
  return <div ref={container} className="flex h-11 w-full justify-center" />;
}
