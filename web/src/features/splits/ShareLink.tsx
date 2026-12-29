import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { MutationError } from '@/features/finance/MutationError';

import { shareUrl } from './share-url';

interface ShareLinkProps {
  path: string;
  regenerating: boolean;
  error: unknown;
  onRegenerate: () => void;
}

/** The green strip of the design: the public link and a copy button, with the hint under it. */
export function ShareLink({ path, regenerating, error, onRegenerate }: ShareLinkProps) {
  const { t: tr } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const url = shareUrl(path);

  const copy = () => {
    navigator.clipboard.writeText(url).then(
      () => {
        setCopied(true);
        window.setTimeout(() => {
          setCopied(false);
        }, 2000);
      },
      () => undefined,
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-md bg-brand-50 px-4 py-[18px]">
        <Link2 className="size-5 shrink-0 text-brand-600" aria-hidden />
        <input
          readOnly
          dir="ltr"
          aria-label={tr('لينك المشاركة')}
          value={url}
          onFocus={(event) => {
            event.currentTarget.select();
          }}
          className="min-w-0 flex-1 bg-transparent text-body-strong text-brand-600 outline-none"
        />
        <button type="button" onClick={copy} className="text-caption-medium text-brand-600">
          {tr(copied ? 'اتنسخ' : 'انسخ')}
        </button>
      </div>
      <p className="px-1 text-caption text-ink-600">
        {tr('اللي معاهوش ناصح يقدر يفتح اللينك ويشوف نصيبه ويدفع بإنستاباي.')}
      </p>
      {confirming ? (
        <button
          type="button"
          disabled={regenerating}
          onClick={() => {
            onRegenerate();
            setConfirming(false);
          }}
          className="self-start px-1 text-caption-medium text-danger-500"
        >
          {say('أكيد؟ اللينك القديم هيقف', 'Are you sure? The old link will stop working.')}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            setConfirming(true);
          }}
          className="self-start px-1 text-caption-medium text-ink-600 hover:text-ink-900"
        >
          {tr('لينك جديد')}
        </button>
      )}
      <MutationError error={error} />
    </div>
  );
}
