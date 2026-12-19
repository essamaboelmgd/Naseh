import { expect, type Page } from '@playwright/test';

const ADMIN_PHONES: Record<string, string> = {
  mobile: '01000000001',
  tablet: '01000000002',
  desktop: '01000000003',
};

export function adminPhone(projectName: string) {
  return ADMIN_PHONES[projectName] ?? '01000000001';
}
export function pricingAdminPhone(projectName: string) {
  return (
    { mobile: '01000000004', tablet: '01000000005', desktop: '01000000006' }[projectName] ??
    '01000000004'
  );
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
  const elements =
    overflow <= 0
      ? []
      : await page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .filter((element) => {
              const rect = element.getBoundingClientRect();
              return rect.left < -1 || rect.right > window.innerWidth + 1;
            })
            .slice(0, 8)
            .map((element) => element.outerHTML.slice(0, 180)),
        );
  expect(
    overflow,
    `page should not scroll sideways ${JSON.stringify(elements)}`,
  ).toBeLessThanOrEqual(0);
}

export async function snapshot(page: Page, name: string, projectName: string) {
  await page.screenshot({
    path: `test-results/screens/${projectName}-${name}.png`,
    fullPage: true,
  });
}

/** Desktop has top tabs and an avatar menu; phones go home, then behind the avatar. */
export async function openSecondary(page: Page, name: string) {
  const account = page.getByRole('button', { name: 'حسابك' });
  if (await account.isVisible()) {
    const tab = page
      .getByRole('navigation', { name: 'القائمة الرئيسية' })
      .getByRole('link', { name, exact: true });
    if (await tab.isVisible()) {
      await tab.click();
      return;
    }
    await account.click();
  } else {
    await page
      .getByRole('navigation', { name: 'القائمة', exact: true })
      .getByRole('link', { name: 'الرئيسية' })
      .click();
    await page.getByRole('link', { name: 'المزيد' }).click();
  }
  await page.getByRole('link', { name, exact: true }).filter({ visible: true }).first().click();
}

/** Walks the three setup steps, skipping the accounts and the salary day. */
export async function completeSetup(page: Page, name: string) {
  await page.getByLabel('اسمك').fill(name);
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'يلا بينا' }).click();
  await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
}
