import { Link } from 'react-router';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { ManagedPlace } from './managed-place';

export function ManagedElsewhere({ place }: { place: ManagedPlace }) {
  const { t: tr } = useTranslation();
  return (
    <p role="alert" className="rounded-field bg-bg-soft p-4 text-caption text-ink-600">
      {tr(place.note)}{' '}
      <Link to={place.to} className="inline-flex min-h-11 items-center text-brand-600 underline">
        {tr(place.link)}
      </Link>
    </p>
  );
}
