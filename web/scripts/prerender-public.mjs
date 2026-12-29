import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { createServer } from 'vite';

const PAGE_META = /<!--page-meta:start-->[\s\S]*<!--page-meta:end-->/;
/** Addresses only the admin or the holder of a private link should reach. */
const HIDDEN_FROM_CRAWLERS = ['/admin', '/s/'];
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

const escape = (text) => text.replace(/[&<>"]/g, (char) => ENTITIES[char]);

function renderHead(meta, headTags) {
  const tags = headTags(meta).map(({ tag, attributes, content }) => {
    const list = Object.entries(attributes).map(([name, value]) => `${name}="${escape(value)}"`);
    const open = `<${tag} data-page-meta ${list.join(' ')}>`;
    return tag === 'script' ? `${open}${content.replaceAll('<', '\\u003c')}</script>` : open;
  });
  return [`<title>${escape(meta.title)}</title>`, ...tags].join('\n    ');
}

const sitemap = (urls) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${escape(url)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

const robots = (siteUrl) =>
  [
    'User-agent: *',
    ...HIDDEN_FROM_CRAWLERS.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');

const dist = resolve(process.env.NASEH_WEB_BUILD_STAGING === '1' ? 'dist-next' : 'dist');
const template = await readFile(resolve(dist, 'index.html'), 'utf8');
if (!PAGE_META.test(template)) throw new Error('The page metadata markers were not found');
const server = await createServer({
  mode: 'production',
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const { LandingPage } = await server.ssrLoadModule('/src/features/landing/LandingPage.tsx');
  const { WaitlistPage } = await server.ssrLoadModule('/src/features/waitlist/WaitlistPage.tsx');
  const { PublicInfoPage } = await server.ssrLoadModule(
    '/src/features/public-info/PublicInfoPage.tsx',
  );
  const { headTags, PUBLIC_PAGES, SITE_URL } = await server.ssrLoadModule(
    '/src/features/marketing/page-meta.ts',
  );
  const withHead = (html, meta) => html.replace(PAGE_META, () => renderHead(meta, headTags));
  const pages = [
    { path: 'welcome', component: LandingPage },
    { path: 'waitlist', component: WaitlistPage },
    ...['privacy', 'terms', 'help', 'download'].map((kind) => ({
      path: kind,
      component: () => createElement(PublicInfoPage, { kind }),
    })),
  ];

  for (const { path, component } of pages) {
    const markup = renderToString(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(MemoryRouter, { initialEntries: [`/${path}`] }, createElement(component)),
      ),
    );
    const html = template.replace('<div id="root"></div>', () => `<div id="root">${markup}</div>`);
    if (html === template) throw new Error('The root element was not found in the Vite build');
    const directory = resolve(dist, path);
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, 'index.html'), withHead(html, PUBLIC_PAGES[path]));
  }

  // The site root and every app address are served this file, so it speaks for the landing page.
  await writeFile(resolve(dist, 'index.html'), withHead(template, PUBLIC_PAGES.welcome));
  const listed = Object.values(PUBLIC_PAGES).flatMap(({ path }) =>
    path ? [`${SITE_URL}${path}`] : [],
  );
  await writeFile(resolve(dist, 'sitemap.xml'), sitemap(listed));
  await writeFile(resolve(dist, 'robots.txt'), robots(SITE_URL));
} finally {
  await server.close();
}
