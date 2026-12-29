import { describe, expect, it } from 'vitest';
import { isEgyptianMobile, isEmail } from './contact-validation';

describe('contact details', () => {
  it.each(['01012345678', '+20 101 234 5678', '00201212345678', '1512345678', '٠١١١٢٣٤٥٦٧٨'])(
    'accepts %s',
    (phone) => {
      expect(isEgyptianMobile(phone)).toBe(true);
    },
  );
  it.each(['01312345678', '010123456789', '0101234567', '+15551234567', ''])(
    'refuses %s',
    (phone) => {
      expect(isEgyptianMobile(phone)).toBe(false);
    },
  );
  it('checks the shape of an email', () => {
    expect(isEmail(' mona@example.com ')).toBe(true);
    for (const bad of ['mona', 'mona@', 'mona@site', 'a b@site.com'])
      expect(isEmail(bad)).toBe(false);
  });
});
