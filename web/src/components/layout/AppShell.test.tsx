import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BOTTOM_NAV, APP_NAV } from '@/app/nav';
import { AppShell } from './AppShell';

vi.mock('./AccountMenu', () => ({ AccountMenu: () => <button type="button">Account</button> }));
vi.mock('@/features/notifications/NotificationBell', () => ({ NotificationBell: () => <button type="button">Bell</button> }));

function show(path = '/budgets') {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route element={<AppShell nav={APP_NAV} bottomNav={APP_BOTTOM_NAV} onRecord={vi.fn()} />}><Route path="*" element={<p>Page</p>} /></Route></Routes></MemoryRouter>);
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
    expect(screen.getAllByRole('link', { name: 'الميزانيات' }).some((link) => link.getAttribute('aria-current') === 'location')).toBe(true);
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
});
