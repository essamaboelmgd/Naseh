export const CONTACT_EMAIL = 'getnaseh@gmail.com';
const DEFAULT_SITE_URL = 'https://naseh.shift-agency.net';
export const SITE_URL = (
  (import.meta.env.VITE_SITE_URL as string | undefined) || DEFAULT_SITE_URL
).replace(/\/+$/, '');

export interface PageMeta {
  title: string;
  description?: string;
  /** Public path that search engines should list. Pages without one are kept out of search. */
  path?: string;
}

export interface HeadTag {
  tag: 'meta' | 'link' | 'script';
  attributes: Record<string, string>;
  content?: string;
}

const DESCRIPTION =
  'ناصح تطبيق مصري لإدارة فلوسك: مصاريفك وميزانياتك وديونك ودهبك في مكان واحد، وكل يوم تعرف تقدر تصرف كام. وعلى أندرويد بيسجّل من رسايل البنك لوحده.';

export const PUBLIC_PAGES = {
  welcome: {
    title: 'ناصح | تطبيق مصاريف وميزانية بالمصري',
    description: DESCRIPTION,
    path: '/welcome/',
  },
  waitlist: {
    title: 'احجز مكانك في ناصح | قايمة الانتظار',
    description:
      'سجّل في قايمة انتظار ناصح. أول 500 يسجلوا ياخدوا 3 شهور بريميوم مجانًا وخصم 50% بعدها.',
    path: '/waitlist/',
  },
  privacy: {
    title: 'سياسة الخصوصية | ناصح',
    description: 'إيه البيانات اللي ناصح بيستخدمها، ليه، وإزاي تصدّرها أو تطلب حذفها.',
    path: '/privacy/',
  },
  terms: {
    title: 'شروط الاستخدام | ناصح',
    description: 'شروط استخدام ناصح وحدود أدواته وعرض الأعضاء المؤسسين.',
    path: '/terms/',
  },
  help: {
    title: 'مركز المساعدة | ناصح',
    description: 'خطوات سريعة لتسجيل الدخول وتسجيل العمليات وتصدير بياناتك في ناصح.',
    path: '/help/',
  },
  download: { title: 'تحميل ناصح', description: 'حالة تطبيقات ناصح على الموبايل.' },
} satisfies Record<string, PageMeta>;

export type PublicPage = keyof typeof PUBLIC_PAGES;

const structuredData = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'ناصح',
      alternateName: 'Naseh',
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
      email: CONTACT_EMAIL,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'ناصح',
      alternateName: 'Naseh',
      url: `${SITE_URL}/`,
      inLanguage: 'ar-EG',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'SoftwareApplication',
      name: 'ناصح',
      alternateName: 'Naseh',
      description: DESCRIPTION,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web, Android',
      inLanguage: ['ar', 'en'],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EGP' },
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
});

const named = (name: string, content: string): HeadTag => ({
  tag: 'meta',
  attributes: { name, content },
});
const property = (key: string, content: string): HeadTag => ({
  tag: 'meta',
  attributes: { property: key, content },
});

/** Every head tag of a page besides its title; the browser and the prerender step share it. */
export function headTags({ title, description, path }: PageMeta): HeadTag[] {
  const url = path && `${SITE_URL}${path}`;
  const image = `${SITE_URL}/icon-512.png`;
  return [
    named('robots', url ? 'index, follow, max-image-preview:large' : 'noindex, follow'),
    ...(description ? [named('description', description)] : []),
    ...(url
      ? [
          { tag: 'link' as const, attributes: { rel: 'canonical', href: url } },
          property('og:url', url),
        ]
      : []),
    property('og:type', 'website'),
    property('og:site_name', 'ناصح'),
    property('og:locale', 'ar_EG'),
    property('og:title', title),
    ...(description ? [property('og:description', description)] : []),
    property('og:image', image),
    property('og:image:width', '512'),
    property('og:image:height', '512'),
    property('og:image:alt', 'شعار ناصح'),
    named('twitter:card', 'summary'),
    named('twitter:title', title),
    ...(description ? [named('twitter:description', description)] : []),
    named('twitter:image', image),
    ...(path === PUBLIC_PAGES.welcome.path
      ? [
          {
            tag: 'script' as const,
            attributes: { type: 'application/ld+json' },
            content: JSON.stringify(structuredData()),
          },
        ]
      : []),
  ];
}
