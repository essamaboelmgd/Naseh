import { expect, type Page } from '@playwright/test';

const ADMIN_PHONES: Record<string, string> = {
  mobile: '01000000001',
  tablet: '01000000002',
  desktop: '01000000003',
};

export function adminPhone(projectName: string) {
  return ADMIN_PHONES[projectName] ?? '01000000001';
}
export const FIXED_CODE = '123456';

let counter = 0;
export function uniquePhone(projectName: string) {
  counter += 1;
  const project = { mobile: 1, tablet: 2, desktop: 3 }[projectName] ?? 9;
  const tail = String(Date.now() % 100000).padStart(5, '0');
  return `012${project}${String(counter).padStart(2, '0')}${tail}`;
}

export async function signIn(page: Page, phone: string) {
  await page.goto('/signin');
  await page.getByLabel('رقم الموبايل').fill(phone);
  await page.getByRole('button', { name: 'ابعتلي الكود' }).click();
  await expect(page.getByRole('heading', { name: 'اكتب الكود' })).toBeVisible();
  await page.getByLabel('الرقم 1').click();
  await page.keyboard.type(FIXED_CODE);
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, 'page should not scroll sideways').toBeLessThanOrEqual(0);
}

export async function snapshot(page: Page, name: string, projectName: string) {
  await page.screenshot({
    path: `test-results/screens/${projectName}-${name}.png`,
    fullPage: true,
  });
}

/** Subscription and settings sit behind the "المزيد" tab on small screens. */
export async function openSecondary(page: Page, name: string) {
  const more = page.getByRole('link', { name: 'المزيد' });
  if (await more.isVisible()) await more.click();
  await page.getByRole('link', { name }).filter({ visible: true }).first().click();
}
