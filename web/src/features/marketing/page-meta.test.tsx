import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { headTags, PUBLIC_PAGES, SITE_URL, type PublicPage } from './page-meta';
import { usePrivatePage, usePublicPage } from './use-page-meta';

vi.mock('./campaign', () => ({ countVisit: vi.fn(() => Promise.resolve()) }));

function Public({ page }: { page: PublicPage }) {
  usePublicPage(page);
  return null;
}
function Private({ title }: { title: string }) {
  usePrivatePage(title);
  return null;
}
const content = (selector: string) =>
  document.head.querySelector(selector)?.getAttribute('content') ?? null;

describe('page metadata', () => {
  it('gives each public page its own title, description and address', () => {
    const pages = Object.values(PUBLIC_PAGES);
    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.description)).size).toBe(pages.length);
    for (const page of pages) expect(page.description.length).toBeLessThanOrEqual(170);
  });

  it('replaces the tags when the page changes and hides private pages from search', () => {
    const view = render(<Public page="waitlist" />);
    expect(document.title).toBe(PUBLIC_PAGES.waitlist.title);
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE_URL}/waitlist/`,
    );
    expect(content('meta[name="robots"]')).toContain('index, follow');
    view.unmount();
    render(<Private title="تسجيل الدخول" />);
    expect(document.title).toBe('تسجيل الدخول | ناصح');
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    expect(content('meta[name="robots"]')).toBe('noindex, follow');
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('describes the app to search engines on the landing page only', () => {
    const scripts = (page: PublicPage) =>
      headTags(PUBLIC_PAGES[page]).filter((tag) => tag.tag === 'script');
    expect(scripts('waitlist')).toHaveLength(0);
    const graph = JSON.parse(scripts('welcome')[0]?.content ?? '{}') as {
      '@graph': { '@type': string }[];
    };
    expect(graph['@graph'].map((item) => item['@type'])).toEqual([
      'Organization',
      'WebSite',
      'SoftwareApplication',
    ]);
  });
});
