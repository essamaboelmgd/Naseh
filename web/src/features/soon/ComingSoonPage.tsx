import { ChevronLeft, Clock, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import type { SoonTopic } from './topics';

export interface SoonLink {
  to: string;
  label: string;
  icon: LucideIcon;
}

export function ComingSoonPage({ topic }: { topic: SoonTopic }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <Card>
        <EmptyState
          icon={<Clock className="size-6" />}
          title={`${topic.title} · قريبًا`}
          body={topic.body}
        />
      </Card>
      {topic.links && (
        <Card className="flex flex-col divide-y divide-line-default">
          {topic.links.map((link) => (
            <Link key={link.to} to={link.to} className="flex h-14 items-center gap-3 px-5">
              <link.icon className="size-5 text-ink-600" aria-hidden />
              <span className="flex-1 text-body-strong">{link.label}</span>
              <ChevronLeft className="size-4 text-ink-400" aria-hidden />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
