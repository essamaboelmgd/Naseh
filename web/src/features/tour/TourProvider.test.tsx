import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { english } from '@/lib/i18n/english';
import { placeCard } from './placement';
import { TOUR_STEPS } from './steps';
import { useStartTour } from './tour-context';
import { TourProvider } from './TourProvider';

function Page() {
  const location = useLocation();
  const navigate = useNavigate();
  const start = useStartTour();
  return (
    <>
      <p data-testid="path">{location.pathname}</p>
      <button type="button" data-tour-return="more" onClick={() => start('more')}>
        ابدأ
      </button>
      <button type="button" onClick={() => void navigate('/elsewhere')}>
        leave
      </button>
      <button type="button" onClick={() => void navigate(-1)}>
        history back
      </button>
      <div data-tour="summary">target</div>
    </>
  );
}

const path = () => screen.getByTestId('path').textContent;
const card = () => screen.getByTestId('tour-card');
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const press = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await wait(10);
};

async function startTour() {
  render(
    <MemoryRouter initialEntries={['/more']}>
      <TourProvider>
        <Routes>
          <Route path="*" element={<Page />} />
        </Routes>
      </TourProvider>
    </MemoryRouter>,
  );
  await press('ابدأ');
}

describe('app tour', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('scrollBy', vi.fn());
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const size = this.hasAttribute('data-tour') || this.hasAttribute('data-tour-return') ? 40 : 0;
      return DOMRect.fromRect({ x: 20, y: 30, width: size, height: size });
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens the first page, lights up its anchor and focuses the card', async () => {
    await startTour();
    expect(path()).toBe('/');
    expect(screen.getByRole('dialog', { name: 'أهلاً بيك في ناصح' })).toBeInTheDocument();
    expect(screen.getByTestId('tour-spotlight')).toBeInTheDocument();
    expect(card()).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'رجوع' })).not.toBeInTheDocument();
  });

  it('asks before leaving a page with unsaved changes', async () => {
    const form = document.createElement('form');
    form.dataset.unsaved = 'true';
    document.body.append(form);
    await startTour();
    expect(path()).toBe('/more');
    await press('رجوع');
    expect(path()).toBe('/more');
    expect(screen.queryByTestId('tour-card')).not.toBeInTheDocument();
    await press('ابدأ');
    await press('ابدأ الجولة');
    expect(path()).toBe('/');
    form.remove();
  });

  it('walks forward and back across pages', async () => {
    await startTour();
    for (let step = 1; step < 4; step += 1) await press('التالي');
    expect(path()).toBe('/transactions');
    expect(screen.getByRole('dialog', { name: 'دوّر في عملياتك' })).toBeInTheDocument();
    await press('رجوع');
    expect(path()).toBe('/');
    expect(screen.getByRole('dialog', { name: 'سجّل أي عملية' })).toBeInTheDocument();
  });

  it('centres the card once a missing anchor is given up on', async () => {
    await startTour();
    await press('التالي');
    expect(card()).toHaveAttribute('data-ready', 'false');
    await wait(3000);
    expect(card()).toHaveAttribute('data-ready', 'true');
    expect(screen.queryByTestId('tour-spotlight')).not.toBeInTheDocument();
  });

  it.each(['skip', 'escape'])('leaves on %s and returns to the opener', async (how) => {
    await startTour();
    for (let step = 1; step < 4; step += 1) await press('التالي');
    if (how === 'skip') await press('تخطي');
    else fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await wait(200);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(path()).toBe('/more');
    expect(screen.getByRole('button', { name: 'ابدأ' })).toHaveFocus();
  });

  it('ends on the last step where it started', async () => {
    await startTour();
    for (let step = 1; step < TOUR_STEPS.length; step += 1) await press('التالي');
    expect(screen.queryByRole('button', { name: 'تخطي' })).not.toBeInTheDocument();
    await press('تم');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(path()).toBe('/more');
  });

  it.each(['leave', 'history back'])('closes itself on %s', async (how) => {
    await startTour();
    fireEvent.click(screen.getByText(how));
    await wait(10);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has English for every step', () => {
    const missing = TOUR_STEPS.flatMap((step) => [step.title, step.body]).filter(
      (text) => !Object.hasOwn(english, text),
    );
    expect(missing).toEqual([]);
  });
});

describe('card placement', () => {
  const card = { width: 360, height: 240 };
  const phone = { width: 390, height: 844 };
  const wide = { width: 1440, height: 900 };

  it('centres without a target', () => {
    expect(placeCard(null, card, wide)).toEqual({ left: 540, top: 330 });
  });

  it('docks to the far side of the phone, clear of the tab bar', () => {
    const high = { top: 80, left: 20, width: 300, height: 60 };
    const tabBar = { top: 770, left: 170, width: 50, height: 50 };
    expect(placeCard(high, card, phone, 90).top).toBe(844 - 90 - 12 - 240);
    expect(placeCard(tabBar, card, phone, 90).top).toBe(12);
  });

  it('goes beside a tall target on a wide screen', () => {
    const tall = { top: 20, left: 40, width: 300, height: 860 };
    expect(placeCard(tall, card, wide).left).toBe(354);
  });
});
