const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/dart|okhttp/i, 'تطبيق ناصح'],
  [/android/i, 'أندرويد'],
  [/iphone|ipad/i, 'آيفون أو آيباد'],
  [/windows/i, 'ويندوز'],
  [/mac os|macintosh/i, 'ماك'],
  [/linux/i, 'لينكس'],
];

/** What kind of device a session came from; the raw browser line means nothing to an admin. */
export const deviceName = (userAgent: string | null): string =>
  SYSTEMS.find(([pattern]) => userAgent !== null && pattern.test(userAgent))?.[1] ??
  'جهاز مش معروف';
