const DIACRITICS = /[ً-ٰٟـ]/g;

/** Folds spelling variants so "أحمد" finds "احمد" and "مدرسة" finds "مدرسه". */
export function foldText(value: string): string {
  return value
    .normalize('NFKC')
    .replace(DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}
