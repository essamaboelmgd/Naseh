import { expect, test } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('Ask Naseh shows availability and fits each viewport', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'سلمى');
  await page.goto('/naseh');
  await expect(page.getByRole('heading', { name: 'اسأل ناصح' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('خدمة ناصح مش متاحة');
  await expect(page.getByRole('textbox', { name: 'سؤالك لناصح' })).toBeDisabled();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'assistant', info.project.name);
});
