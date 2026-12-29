import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { adConsent, pixelsConfigured, saveAdConsent, trackPageView } from './pixels';

const COPY = {
  ar: {
    label: 'قياس الإعلانات',
    text: 'نستخدم أدوات ميتا وتيك توك نعرف بيها أنهي إعلان جاب ناس، من غير اسمك أو رقمك.',
    more: 'التفاصيل',
    accept: 'موافق',
    decline: 'لأ، شكرًا',
  },
  en: {
    label: 'Ad measurement',
    text: 'We use Meta and TikTok tools to see which ad brought visitors, without your name or number.',
    more: 'Details',
    accept: 'Allow',
    decline: 'No, thanks',
  },
};

/** Asks before any ad pixel loads. It never appears while no pixel is configured. */
export function AdConsent({ locale = 'ar' }: { locale?: 'ar' | 'en' }) {
  const [asking, setAsking] = useState(false);
  const copy = COPY[locale];

  useEffect(() => {
    if (!pixelsConfigured) return;
    trackPageView();
    const timer = setTimeout(() => setAsking(adConsent() === null), 0);
    return () => clearTimeout(timer);
  }, []);

  if (!asking) return null;
  const answer = (consent: 'granted' | 'denied') => {
    saveAdConsent(consent);
    setAsking(false);
  };
  return (
    <section
      aria-label={copy.label}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl flex-col gap-3 rounded-[20px] border border-line-default bg-bg-surface p-4 text-caption text-ink-600 shadow-float sm:flex-row sm:items-center"
    >
      <p className="flex-1">
        {copy.text}{' '}
        <Link to="/privacy" className="text-brand-600 hover:underline">
          {copy.more}
        </Link>
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => answer('denied')}>
          {copy.decline}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => answer('granted')}>
          {copy.accept}
        </Button>
      </div>
    </section>
  );
}
