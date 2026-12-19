import { expect, test } from '@playwright/test';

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
