export interface NavMatch {
  to: string;
  /** Other sections that light this tab up. */
  also?: readonly string[];
}

const within = (path: string, section: string) =>
  section === '/' || section === '/admin'
    ? path === section
    : path === section || path.startsWith(`${section}/`);

export const isActive = (item: NavMatch, pathname: string) =>
  [item.to, ...(item.also ?? [])].some((section) => within(pathname, section));
