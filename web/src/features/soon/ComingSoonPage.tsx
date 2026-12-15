import { Clock, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { MenuRow } from '@/components/ui/MenuRow';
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
            <MenuRow key={link.to} to={link.to} label={link.label} icon={link.icon} />
          ))}
        </Card>
      )}
    </div>
  );
}
