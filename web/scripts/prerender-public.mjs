import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { createServer } from 'vite';

const dist = resolve(process.env.NASEH_WEB_BUILD_STAGING === '1' ? 'dist-next' : 'dist');
const template = await readFile(resolve(dist, 'index.html'), 'utf8');
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const { LandingPage } = await server.ssrLoadModule('/src/features/landing/LandingPage.tsx');
  const { PublicInfoPage } = await server.ssrLoadModule(
    '/src/features/public-info/PublicInfoPage.tsx',
  );
  const pages = [
    { path: 'welcome', component: LandingPage },
    ...['privacy', 'terms', 'help', 'download'].map((kind) => ({
      path: kind,
      component: () => createElement(PublicInfoPage, { kind }),
    })),
  ];

  for (const { path, component } of pages) {
    const markup = renderToString(
      createElement(MemoryRouter, { initialEntries: [`/${path}`] }, createElement(component)),
    );
    const html = template.replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
    if (html === template) throw new Error('The root element was not found in the Vite build');
    const directory = resolve(dist, path);
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, 'index.html'), html);
  }
} finally {
  await server.close();
}
