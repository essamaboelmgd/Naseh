import { say } from '@/lib/i18n/ui-text';

export function creditUsedText(
  owed: number,
  limit: number | null,
  balance: (value: number) => string,
) {
  return limit === null
    ? say(`مستخدم ${balance(owed)}`, `Used ${balance(owed)}`)
    : say(
        `مستخدم ${balance(owed)} من ${balance(limit)}`,
        `Used ${balance(owed)} of ${balance(limit)}`,
      );
}
