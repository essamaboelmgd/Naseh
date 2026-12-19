import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { LandingPage } from './LandingPage';

describe('landing page', () => {
  it('links to sign-in and explains the bank password question', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('فلوسك بتتسجل');
    expect(screen.getByRole('button', { name: /هل ناصح بيعرف باسورد البنك/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /بيشتغل على آيفون/ }));
    expect(screen.getByRole('button', { name: /بيشتغل على آيفون/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('link', { name: /App Store/ })).toHaveAttribute(
      'href',
      '/download?platform=ios',
    );
    expect(screen.getAllByRole('link', { name: /ابدأ على الويب/ }).length).toBeGreaterThan(0);
  });

  it('switches the landing page to English and back', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Your money gets tracked');
    expect(screen.getByRole('main')).toHaveAttribute('dir', 'ltr');
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(screen.getByRole('main')).toHaveAttribute('dir', 'rtl');
  });
});
