const EASTERN_ZERO = 0x660;
const EGYPTIAN_MOBILE = /^(?:(?:\+|00)?20|0)?1[0125]\d{8}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Mirrors the server's check so people see a typo before sending; the server still decides. */
export const isEgyptianMobile = (value: string) =>
  EGYPTIAN_MOBILE.test(
    value
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - EASTERN_ZERO))
      .replace(/[\s\-().\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''),
  );

export const isEmail = (value: string) => EMAIL.test(value.trim());
