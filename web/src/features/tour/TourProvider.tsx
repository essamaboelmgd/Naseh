import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { findVisible } from './dom';
import { TOUR_STEPS } from './steps';
import { TourContext, type TourReturn } from './tour-context';
import { TourOverlay } from './TourOverlay';

interface Run {
  id: string;
  index: number;
  origin: string;
  originKey: string;
  /** True once a tour page has opened, so returning to the origin means the person left. */
  moved: boolean;
  returnTo: TourReturn;
}

const FOCUS_TRIES = 50;

/** Returns focus to the opener, which may not be back on screen for a moment. */
function useReturnFocus(returnTo: TourReturn | null) {
  useEffect(() => {
    if (!returnTo) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const opener = findVisible(`[data-tour-return="${returnTo}"]`);
      opener?.focus({ preventScroll: true });
      tries += 1;
      if (opener || tries >= FOCUS_TRIES) window.clearInterval(timer);
    }, 60);
    return () => window.clearInterval(timer);
  }, [returnTo]);
}

export function TourProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [run, setRun] = useState<Run | null>(null);
  const [returnTo, setReturnTo] = useState<TourReturn | null>(null);
  /** Where the tour was asked for from, while the person decides about unsaved changes. */
  const [asking, setAsking] = useState<TourReturn | null>(null);
  const { t } = useTranslation();
  const onTourPage = run !== null && (location.state as { tour?: string } | null)?.tour === run.id;

  if (run) {
    if (onTourPage && !run.moved) setRun({ ...run, moved: true });
    else if (!onTourPage && (run.moved || location.key !== run.originKey)) setRun(null);
  }

  const begin = useCallback(
    (from: TourReturn) => {
      const id = crypto.randomUUID();
      setReturnTo(null);
      setRun({
        id,
        index: 0,
        origin: `${location.pathname}${location.search}${location.hash}`,
        originKey: location.key,
        moved: false,
        returnTo: from,
      });
      void navigate(TOUR_STEPS[0]?.route ?? location.pathname, { state: { tour: id } });
    },
    [location, navigate],
  );

  const start = useCallback(
    (from: TourReturn) => {
      if (document.querySelector('[data-unsaved]')) setAsking(from);
      else begin(from);
    },
    [begin],
  );

  const step = run ? TOUR_STEPS[run.index] : undefined;
  const arrived = onTourPage && location.pathname === step?.route;

  const finish = () => {
    if (!run) return;
    setRun(null);
    setReturnTo(run.returnTo);
    void (onTourPage ? navigate(-1) : navigate(run.origin, { replace: true }));
  };

  const go = (index: number) => {
    if (!run || !arrived) return;
    const next = TOUR_STEPS[index];
    if (!next) {
      finish();
      return;
    }
    setRun({ ...run, index });
    if (next.route !== location.pathname)
      void navigate(next.route, { replace: true, state: { tour: run.id } });
  };

  useReturnFocus(returnTo);

  return (
    <TourContext.Provider value={start}>
      {children}
      {asking && (
        <ConfirmDialog
          title={t('عندك تعديلات متحفظتش')}
          confirmLabel={t('ابدأ الجولة')}
          busy={false}
          error={null}
          onConfirm={() => {
            setAsking(null);
            begin(asking);
          }}
          onClose={() => setAsking(null)}
        >
          {t(
            'الجولة هتنقلك بين الصفحات، والتعديلات اللي كتبتها هنا هتضيع. احفظها الأول أو ابدأ من غيرها.',
          )}
        </ConfirmDialog>
      )}
      {run && step && (
        <TourOverlay
          step={step}
          index={run.index}
          count={TOUR_STEPS.length}
          arrived={arrived}
          onNext={() => go(run.index + 1)}
          onBack={() => go(run.index - 1)}
          onSkip={finish}
        />
      )}
    </TourContext.Provider>
  );
}
