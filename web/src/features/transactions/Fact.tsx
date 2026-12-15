import type { ReactNode } from 'react';

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <dt className="text-body text-ink-600">{label}</dt>
      <dd className="text-end text-body-strong">{children}</dd>
    </div>
  );
}
