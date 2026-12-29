import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { PublicInfoPage } from './PublicInfoPage';
import type { PublicInfoKind } from './public-info-copy';

vi.mock('@/features/marketing/campaign', () => ({ countVisit: () => Promise.resolve() }));

function renderPage(kind: PublicInfoKind) {
  return render(
    <MemoryRouter initialEntries={[`/${kind}`]}>
      <Routes>
        <Route path="/privacy" element={<PublicInfoPage kind="privacy" />} />
        <Route path="/terms" element={<PublicInfoPage kind="terms" />} />
        <Route path="/help" element={<PublicInfoPage kind="help" />} />
        <Route path="/download" element={<PublicInfoPage kind="download" />} />
        <Route path="/welcome" element={<p>Welcome destination</p>} />
        <Route path="/signin" element={<p>Sign-in destination</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PublicInfoPage', () => {
  it.each([
    ['privacy', 'سياسة الخصوصية'],
    ['terms', 'شروط الاستخدام'],
    ['help', 'مركز المساعدة'],
    ['download', 'تحميل ناصح'],
  ] as const)('renders %s in Arabic first with public navigation', (kind, title) => {
    const { container } = renderPage(kind);
    expect(container.firstElementChild).toHaveAttribute('dir', 'rtl');
    expect(container.firstElementChild).toHaveAttribute('lang', 'ar');
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeVisible();
    const navigation = screen.getByRole('navigation', { name: 'صفحات المعلومات' });
    expect(within(navigation).getByRole('link', { name: title })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(navigation).getAllByRole('link')).toHaveLength(4);
    expect(screen.getAllByRole('link', { name: 'الصفحة الرئيسية' })[0]).toHaveAttribute(
      'href',
      '/welcome',
    );
    expect(screen.getAllByRole('link', { name: 'تسجيل الدخول' })[0]).toHaveAttribute(
      'href',
      '/signin',
    );
  });

  it('switches language and follows information links', async () => {
    const { container } = renderPage('privacy');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(container.firstElementChild).toHaveAttribute('dir', 'ltr');
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'getnaseh@gmail.com' })).toHaveAttribute(
      'href',
      'mailto:getnaseh@gmail.com',
    );
    expect(screen.getByRole('heading', { name: 'Waitlist and site visits' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Ad measurement' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Help center' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Help center' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'العربية' }));
    expect(screen.getByRole('heading', { level: 1, name: 'مركز المساعدة' })).toBeVisible();
    await user.click(
      within(screen.getByRole('banner')).getByRole('link', { name: 'تسجيل الدخول' }),
    );
    expect(screen.getByText('Sign-in destination')).toBeVisible();
  });

  it('explains the unsigned artifact without offering a public download', () => {
    renderPage('download');
    expect(screen.getByText(/لا يتوفر حاليًا رابط تحميل عام/)).toBeVisible();
    expect(screen.getByText(/غير موقّع للفحص فقط/)).toBeVisible();
    expect(screen.queryByRole('link', { name: /\.ipa|\.zip/i })).not.toBeInTheDocument();
  });
});
