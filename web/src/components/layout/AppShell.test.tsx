import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BOTTOM_NAV, APP_NAV } from '@/app/nav';
import { TourProvider } from '@/features/tour/TourProvider';
import { AppShell } from './AppShell';

const signOut = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@/features/auth/session-hooks', () => ({
  useMe: () => ({
    data: { user: { name: 'عصام', phone: '+201012345678' }, subscription: { planCode: 'FREE' } },
  }),
  useSignOut: () => signOut,
}));
vi.mock('@/features/notifications/NotificationBell', () => ({
  NotificationBell: () => <button type="button">Bell</button>,
}));

function show(path = '/budgets', adminLink?: boolean) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TourProvider>
        <Routes>
          <Route
            element={
              <AppShell
                nav={APP_NAV}
                bottomNav={APP_BOTTOM_NAV}
                onRecord={vi.fn()}
                {...(adminLink === undefined ? {} : { adminLink })}
              />
            }
          >
            <Route path="*" element={<p>Page</p>} />
          </Route>
        </Routes>
      </TourProvider>
    </MemoryRouter>,
  );
}

describe('AppShell sidebar', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('scrollTo', vi.fn());
  });

  it('renders groups and marks the active nested route', () => {
    show('/budgets/example');
    expect(screen.getAllByText('التخطيط').length).toBeGreaterThan(0);
    expect(screen.getAllByText('الثروة').length).toBeGreaterThan(0);
    expect(
      screen
        .getAllByRole('link', { name: 'الميزانيات' })
        .some((link) => link.getAttribute('aria-current') === 'location'),
    ).toBe(true);
  });

  it('collapses to a rail and remembers the choice', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'اطوي القائمة' }));
    expect(localStorage.getItem('naseh.sidebar.collapsed')).toBe('true');
    expect(screen.getAllByRole('button', { name: 'وسّع القائمة' }).length).toBeGreaterThan(0);
  });

  it('opens and closes the phone drawer', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'القائمة' }));
    expect(screen.getByRole('dialog', { name: 'القائمة الرئيسية' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists every account page in the sidebar and opens the tour', () => {
    show('/', true);
    for (const [name, href] of [
      ['الاشتراك', '/subscription'],
      ['الإعدادات', '/settings'],
      ['الأدمن', '/admin'],
    ] as const)
      expect(screen.getAllByRole('link', { name })[0]).toHaveAttribute('href', href);
    fireEvent.click(screen.getAllByRole('button', { name: 'جولة ناصح' })[0] as HTMLElement);
    expect(screen.getByRole('dialog', { name: 'أهلاً بيك في ناصح' })).toBeInTheDocument();
  });

  it('hides the admin link from everyone else', () => {
    show('/');
    expect(screen.queryByRole('link', { name: 'الأدمن' })).not.toBeInTheDocument();
  });

  it('signs out from the button beside the name', () => {
    show('/');
    expect(screen.getAllByText('عصام').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: 'خروج' })[0] as HTMLElement);
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
