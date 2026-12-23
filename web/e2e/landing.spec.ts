import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, snapshot, uniquePhone } from './helpers';

test('public landing fits the viewport and opens its sections', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('فلوسك بتتسجل');
  await expect(page.getByRole('heading', { name: 'كل فلوسك في مكان واحد' })).toBeVisible();
  await page.getByRole('button', { name: /بيشتغل على آيفون/ }).click();
  await expect(page.getByRole('button', { name: /بيشتغل على آيفون/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page
    .getByRole('link', { name: /Google Play/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/download\?platform=android$/);
});

test('waitlist mode sends everyone to the waitlist page and hides sign-in', async ({
  page,
}, info) => {
  await page.route('**/v1/public/launch', (route) => route.fulfill({ json: { waitlist: true } }));
  await page.goto('/welcome');
  await expect(page.getByRole('link', { name: 'انضم لقايمة الانتظار' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'دخول' })).toHaveCount(0);
  await page.locator('#plans').scrollIntoViewIfNeeded();
  await snapshot(page, 'waitlist-plans', info.project.name);

  await page.goto('/signin');
  await expect(page).toHaveURL(/\/waitlist$/);
  await expect(page.getByRole('heading', { name: 'احجز مكانك في ناصح قبل ما نفتح.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ادخل' })).toHaveCount(0);
  await page.getByLabel('الاسم').fill(`منى ${info.project.name}`);
  await page.getByLabel('رقم الموبايل').fill(uniquePhone(info.project.name));
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'waitlist-page', info.project.name);
  await expect(page.getByRole('button', { name: 'احجز مكاني' })).toBeEnabled();

  await page.goto('/signin?existing=1');
  await expect(page.getByRole('button', { name: 'ابعتلي الكود' })).toBeVisible();
});
