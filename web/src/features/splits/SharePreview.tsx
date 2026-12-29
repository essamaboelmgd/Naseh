import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { SplitPreview } from '@/lib/api/client';
import { ME_KEY } from './split-form';

interface SharePreviewProps {
  /** The server's answer; nothing until the bill can be priced. */
  preview: SplitPreview | undefined;
  participants: readonly { key: string; name: string }[];
  pending?: boolean;
}

/** Display only: the numbers come from the server, the same ones it saves with the bill. */
export function SharePreview({ preview, participants, pending = false }: SharePreviewProps) {
  const { t: tr } = useTranslation();
  const shares = new Map(preview?.shares.map((entry) => [entry.key, entry.share]));
  return (
    <Card
      className="flex flex-col gap-4 p-5"
      aria-label={tr('معاينة الأنصبة')}
      aria-busy={pending || undefined}
    >
      <h2 className="text-h3">{tr('معاينة الأنصبة')}</h2>
      <ul className="flex flex-col divide-y divide-line-default">
        {participants.map(({ key, name }) => (
          <li key={key} className="flex items-center justify-between py-2.5">
            <span className="text-body">{key === ME_KEY ? say('أنا', 'Me') : name}</span>
            <Money value={shares.get(key) ?? 0} />
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-1.5 border-t border-line-default pt-3 text-caption text-ink-600">
        <div className="flex justify-between">
          <dt>{tr('قبل الضريبة والخدمة')}</dt>
          <dd>
            <Money value={preview?.subtotal ?? 0} />
          </dd>
        </div>
        {preview && preview.taxAmount > 0 && (
          <div className="flex justify-between">
            <dt>{tr('الضريبة')}</dt>
            <dd>
              <Money value={preview.taxAmount} />
            </dd>
          </div>
        )}
        {preview && preview.serviceAmount > 0 && (
          <div className="flex justify-between">
            <dt>{tr('الخدمة')}</dt>
            <dd>
              <Money value={preview.serviceAmount} />
            </dd>
          </div>
        )}
        <div className="flex justify-between text-ink-900">
          <dt className="text-body-strong">{tr('الإجمالي')}</dt>
          <dd>
            <Money value={preview?.total ?? 0} size="m" />
          </dd>
        </div>
      </dl>
    </Card>
  );
}
