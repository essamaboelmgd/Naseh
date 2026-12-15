import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { SplitPreview } from './split-math';

interface SharePreviewProps {
  preview: SplitPreview;
  names: readonly string[];
}

/** Display only: the server works the shares out again when the bill is saved. */
export function SharePreview({ preview, names }: SharePreviewProps) {
  return (
    <Card className="flex flex-col gap-4 p-5" aria-label="معاينة الأنصبة">
      <h2 className="text-h3">معاينة الأنصبة</h2>
      <ul className="flex flex-col divide-y divide-line-default">
        {names.map((name, index) => (
          <li key={`${name}-${String(index)}`} className="flex items-center justify-between py-2.5">
            <span className="text-body">{name}</span>
            <Money value={preview.shares[index] ?? 0} />
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-1.5 border-t border-line-default pt-3 text-caption text-ink-600">
        <div className="flex justify-between">
          <dt>قبل الضريبة والخدمة</dt>
          <dd>
            <Money value={preview.subtotal} />
          </dd>
        </div>
        {preview.tax > 0 && (
          <div className="flex justify-between">
            <dt>الضريبة</dt>
            <dd>
              <Money value={preview.tax} />
            </dd>
          </div>
        )}
        {preview.service > 0 && (
          <div className="flex justify-between">
            <dt>الخدمة</dt>
            <dd>
              <Money value={preview.service} />
            </dd>
          </div>
        )}
        <div className="flex justify-between text-ink-900">
          <dt className="text-body-strong">الإجمالي</dt>
          <dd>
            <Money value={preview.total} size="m" />
          </dd>
        </div>
      </dl>
    </Card>
  );
}
