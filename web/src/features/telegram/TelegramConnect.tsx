import { useTranslation } from '@/lib/i18n/useTranslation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { buttonClass } from '@/components/ui/button-style';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  deleteTelegramLink,
  getTelegram,
  messageFor,
  postTelegramLinkCode,
  unwrap,
  type TelegramLinkCode,
} from '@/lib/api/client';

export function TelegramConnect() {
  const { t: tr } = useTranslation();
  const client = useQueryClient();
  const [link, setLink] = useState<TelegramLinkCode | null>(null);
  const [copied, setCopied] = useState(false);
  const status = useQuery({ queryKey: ['telegram'], queryFn: () => unwrap(getTelegram()) });
  const create = useMutation({
    mutationFn: () => unwrap(postTelegramLinkCode()),
    onSuccess: (value) => {
      setLink(value);
      setCopied(false);
    },
  });
  const unlink = useMutation({
    mutationFn: () => unwrap(deleteTelegramLink()),
    onSuccess: async () => {
      setLink(null);
      await client.invalidateQueries({ queryKey: ['telegram'] });
    },
  });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['telegram'] });
  };
  if (status.isPending) return <PageSpinner />;
  if (status.isError) return <ErrorNote message={messageFor(status.error)} />;
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg bg-gradient-to-br from-[#36a8e8] to-[#1976bb] p-6 text-white">
        <Send className="mb-3 size-6" aria-hidden />
        <h2 className="text-h2">{tr('سجّل مع ناصح على تليجرام')}</h2>
        <p className="mt-2 text-body">
          {tr('ابعت «قهوة 65 كاش» وراجع المصروف قبل التسجيل. فعّل ملخص الصبح بـ /daily on.')}
        </p>
      </div>
      {!status.data.configured ? (
        <Card className="p-5 text-ink-600">
          {tr('الربط مش متاح لحد ما يتم إعداد البوت على السيرفر.')}
        </Card>
      ) : status.data.linked ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <span>{tr('تليجرام متصل بحسابك')}</span>
          <Button variant="secondary" loading={unlink.isPending} onClick={() => unlink.mutate()}>
            {tr('افصل الربط')}
          </Button>
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-4 p-5">
            {[
              ['افتح البوت', '@' + (status.data.username ?? '')],
              ['ابعتله الكود ده', 'الكود صالح 10 دقايق'],
              ['جرّب تبعت أي مصروف', 'مثلًا: قهوة 65 كاش'],
            ].map(([title, note], index) => (
              <div key={title} className="flex items-center gap-3">
                <span className="grid size-7 place-items-center rounded-full bg-bg-soft">
                  {index + 1}
                </span>
                <div>
                  <p className="text-body-strong">{tr(title ?? '')}</p>
                  <p className="text-caption text-ink-600">{tr(note ?? '')}</p>
                </div>
              </div>
            ))}
          </Card>
          {link ? (
            <>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <b dir="ltr" className="break-all text-number-m">
                  {link.code}
                </b>
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(link.code)
                      .then(() => setCopied(true))
                      .catch(() => setCopied(false));
                  }}
                >
                  {tr(copied ? 'اتنسخ' : 'انسخ')}
                </Button>
              </Card>
              <div className="flex flex-wrap gap-2">
                <a
                  className={buttonClass({})}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={refresh}
                >
                  {tr('افتح تليجرام')} <Send className="size-4" />
                </a>
                <Button variant="secondary" onClick={refresh}>
                  {tr('حدّث حالة الربط')}
                </Button>
              </div>
            </>
          ) : (
            <Button loading={create.isPending} onClick={() => create.mutate()}>
              {tr('اعمل كود ربط')}
            </Button>
          )}
          {link && (
            <Button variant="ghost" loading={create.isPending} onClick={() => create.mutate()}>
              {tr('جدّد الكود')}
            </Button>
          )}
        </>
      )}
      {(create.isError || unlink.isError) && (
        <ErrorNote message={messageFor(create.error ?? unlink.error)} />
      )}
    </div>
  );
}
