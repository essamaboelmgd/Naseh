import { useState } from 'react';
import { BookOpen, Download, FileText, Globe, LifeBuoy, Mail } from 'lucide-react';
import { Link } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { buttonClass } from '@/components/ui/button-style';
import { CONTACT_EMAIL } from '@/features/marketing/page-meta';
import { pixelsConfigured } from '@/features/marketing/pixels';
import { usePublicPage } from '@/features/marketing/use-page-meta';
import { setGuestLocale } from '@/lib/i18n/guest-locale';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { publicInfoCopy, type PublicInfoKind, type PublicInfoLocale } from './public-info-copy';

const pageKinds = ['privacy', 'terms', 'help', 'download'] as const;
const pageIcons = { privacy: FileText, terms: BookOpen, help: LifeBuoy, download: Download };

export type PublicInfoPageProps = { kind: PublicInfoKind };

export function PublicInfoPage({ kind }: PublicInfoPageProps) {
  const { locale: appLocale } = useTranslation();
  const [picked, setPicked] = useState<PublicInfoLocale | null>(null);
  const locale = picked ?? appLocale;
  const copy = publicInfoCopy[locale];
  const page = copy.pages[kind];
  const sections =
    kind === 'privacy' && pixelsConfigured ? [...page.sections, copy.adSection] : page.sections;
  usePublicPage(kind);
  const Icon = pageIcons[kind];

  return (
    <div
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-dvh bg-bg-canvas text-ink-900"
    >
      <header className="border-b border-line-default bg-bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link to="/welcome" aria-label={copy.welcome} className="rounded-sm">
            <Logo />
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label={copy.language} className="flex items-center gap-1">
              <Globe className="size-4 text-ink-600" aria-hidden />
              {(['ar', 'en'] as const).map((language) => (
                <button
                  key={language}
                  type="button"
                  lang={language}
                  aria-pressed={locale === language}
                  onClick={() => {
                    setPicked(language);
                    setGuestLocale(language);
                  }}
                  className={`rounded-xs px-2 py-1 text-caption-medium ${locale === language ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-bg-soft'}`}
                >
                  {language === 'ar' ? 'العربية' : 'English'}
                </button>
              ))}
            </div>
            <Link to="/signin" className={buttonClass({ variant: 'brand', size: 'sm' })}>
              {copy.signIn}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-8 md:px-8 md:py-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <nav
          aria-label={copy.navigation}
          className="grid content-start gap-2 sm:grid-cols-2 lg:grid-cols-1"
        >
          {pageKinds.map((itemKind) => {
            const ItemIcon = pageIcons[itemKind];
            return (
              <Link
                key={itemKind}
                to={`/${itemKind}`}
                aria-current={kind === itemKind ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-field border px-4 py-3 text-body-strong ${kind === itemKind ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line-default bg-bg-surface text-ink-800 hover:bg-bg-soft'}`}
              >
                <ItemIcon className="size-5 shrink-0" aria-hidden />
                {copy.pages[itemKind].title}
              </Link>
            );
          })}
        </nav>

        <article className="min-w-0 rounded-lg border border-line-default bg-bg-surface p-5 sm:p-8 lg:p-10">
          <div className="mb-5 inline-flex size-12 items-center justify-center rounded-field bg-brand-50 text-brand-600">
            <Icon className="size-6" aria-hidden />
          </div>
          <p className="mb-2 text-caption-medium text-ink-600">{copy.label}</p>
          <h1 className="text-h1 text-ink-900">{page.title}</h1>
          <p className="mt-3 text-body text-ink-600">{page.intro}</p>

          <div className="mt-8 grid gap-6">
            {sections.map((section) => (
              <section key={section.title} className="border-t border-line-default pt-6">
                <h2 className="text-h2 text-ink-900">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="mt-3 text-body text-ink-600">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>

          {kind !== 'download' && (
            <aside className="mt-8 flex items-start gap-3 rounded-field bg-bg-soft p-4">
              <Mail className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden />
              <div>
                <h2 className="text-body-strong text-ink-900">{copy.contactTitle}</h2>
                <p className="mt-1 text-body text-ink-600">
                  {copy.contactNotice}{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    dir="ltr"
                    className="text-body-strong text-brand-600 hover:underline"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </p>
              </div>
            </aside>
          )}

          <div className="mt-8 flex flex-wrap gap-3 border-t border-line-default pt-6">
            <Link to="/welcome" className={buttonClass({ variant: 'secondary' })}>
              {copy.welcome}
            </Link>
            <Link to="/signin" className={buttonClass({ variant: 'brand' })}>
              {copy.signIn}
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
