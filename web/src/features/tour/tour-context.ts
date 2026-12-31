import { createContext, useContext } from 'react';

/** Where focus goes when the tour ends: the visible element with this `data-tour-return`. */
export type TourReturn = 'sidebar' | 'menu' | 'more';

export const TourContext = createContext<(returnTo: TourReturn) => void>(() => undefined);

export const useStartTour = () => useContext(TourContext);
