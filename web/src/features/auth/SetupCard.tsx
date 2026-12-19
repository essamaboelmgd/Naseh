import { useTranslation } from '@/lib/i18n/useTranslation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SetupCardProps {
  step: number;
  steps: number;
  title: string;
  description: string;
  children: ReactNode;
}

export function SetupCard({ step, steps, title, description, children }: SetupCardProps) {
  const { t: tr } = useTranslation();
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 rounded-lg border border-line-default bg-bg-surface p-5 sm:p-9">
      <div
        role="progressbar"
        aria-label={tr('خطوات الإعداد')}
        aria-valuemin={1}
        aria-valuemax={steps}
        aria-valuenow={step}
        className="flex gap-2"
      >
        {Array.from({ length: steps }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-[5px] flex-1 rounded-pill',
              index < step ? 'bg-brand-500' : 'bg-line-default',
            )}
          />
        ))}
      </div>
      <h1 className="text-[32px] leading-[1.2] font-bold tracking-[-0.02em] sm:text-display sm:leading-[1.1]">
        {title}
      </h1>
      <p className="max-w-[640px] text-body text-ink-600">{description}</p>
      {children}
    </div>
  );
}
