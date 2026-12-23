import { expect, test } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('Ask Naseh offers Premium to a free user and fits each viewport', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'سلمى');
  await page.goto('/naseh');
  await expect(page.getByRole('heading', { name: 'اسأل ناصح', level: 1 })).toBeVisible();
  const box = page.getByRole('textbox', { name: 'سؤالك لناصح' });
  await expect(box).toBeEnabled();
  await box.fill('صرفت كام الشهر ده؟');
  await page.getByRole('button', { name: 'راجع الإرسال' }).click();
  await page.getByRole('checkbox', { name: 'أوافق على إرسال البيانات دي' }).check();
  await page.getByRole('button', { name: 'وافق وابعت' }).click();
  await expect(page.getByText('اسأل ناصح متاح مع بريميوم.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'شوف بريميوم' })).toHaveAttribute(
    'href',
    '/subscription',
  );
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'assistant', info.project.name);
});
