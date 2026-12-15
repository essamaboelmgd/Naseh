import { Copy, RefreshCw, Share2 } from 'lucide-react';
import { controlClass } from '@/components/ui/field-style';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { MutationError } from '@/features/finance/MutationError';

interface ShareLinkProps {
  path: string;
  title: string;
  regenerating: boolean;
  error: unknown;
  onRegenerate: () => void;
}

function shareUrl(path: string) {
  return `${window.location.origin}${path}`;
}

export function ShareLink({ path, title, regenerating, error, onRegenerate }: ShareLinkProps) {
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const url = shareUrl(path);
  const canShare = typeof navigator.share === 'function';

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
      <p className="text-caption text-ink-600">
        ابعت اللينك ده لأصحابك. من غير ما يسجلوا دخول هيشوفوا نصيبهم ويقدروا يقولوا إنهم حوّلوا.
      </p>
      <input
        readOnly
        dir="ltr"
        aria-label="لينك المشاركة"
        value={url}
        onFocus={(event) => {
          event.currentTarget.select();
        }}
        className={controlClass(false, 'text-caption')}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={<Copy className="size-4" />} onClick={copy}>
          {copied ? 'اتنسخ' : 'انسخ اللينك'}
        </Button>
        {canShare && (
          <Button
            variant="secondary"
            size="sm"
            icon={<Share2 className="size-4" />}
            onClick={() => {
              navigator.share({ title, url }).catch(() => undefined);
            }}
          >
            شارك
          </Button>
        )}
        {confirming ? (
          <Button
            variant="danger"
            size="sm"
            loading={regenerating}
            onClick={() => {
              onRegenerate();
              setConfirming(false);
            }}
          >
            أكيد؟ اللينك القديم هيقف
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw className="size-4" />}
            onClick={() => {
              setConfirming(true);
            }}
          >
            لينك جديد
          </Button>
        )}
      </div>
      <MutationError error={error} />
    </div>
  );
}
