/** Piastres as whole pounds with thousands separators, for sentences the server writes. */
export const formatMoney = (piastres: number): string =>
  Math.round(piastres / 100).toLocaleString('en-US');
