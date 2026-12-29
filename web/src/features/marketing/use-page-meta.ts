import { useEffect } from 'react';
import { countVisit } from './campaign';
import { headTags, PUBLIC_PAGES, type PageMeta, type PublicPage } from './page-meta';

const MARKER = 'data-page-meta';

function applyMeta(meta: PageMeta) {
  document.title = meta.title;
  document.head.querySelectorAll(`[${MARKER}]`).forEach((element) => element.remove());
  document.head.append(
    ...headTags(meta).map(({ tag, attributes, content }) => {
      const element = document.createElement(tag);
      element.setAttribute(MARKER, '');
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
      if (content) element.textContent = content;
      return element;
    }),
  );
}

/** Titles a page that search engines should not list. */
export function usePrivatePage(title: string) {
  useEffect(() => {
    applyMeta({ title: title === 'ناصح' ? title : `${title} | ناصح` });
  }, [title]);
}

/** Titles a public page for people, search and link previews, and counts the visit. */
export function usePublicPage(page: PublicPage) {
  useEffect(() => {
    applyMeta(PUBLIC_PAGES[page]);
    void countVisit().catch(() => undefined);
  }, [page]);
}
