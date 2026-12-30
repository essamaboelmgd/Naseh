import { expect, type Locator, type Page } from '@playwright/test';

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
export function billingAdminPhone(projectName: string) {
  return (
    { mobile: '01000000007', tablet: '01000000008', desktop: '01000000009' }[projectName] ??
    '01000000007'
  );
}
export function actionsAdminPhone(projectName: string) {
  return (
    { mobile: '01000000010', tablet: '01000000011', desktop: '01000000012' }[projectName] ??
    '01000000010'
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

/** Opens one of the app's dropdowns and picks by stored value, or by the text people see. */
export async function choose(field: Locator, option: string | { label: string }) {
  await field.click();
  const list = field.page().getByRole('listbox');
  await (
    typeof option === 'string'
      ? list.locator(`[role="option"][data-value="${option}"]`)
      : list.getByRole('option', { name: option.label, exact: true })
  ).click();
  await expect(list).toHaveCount(0);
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

/** Use the drawer on phones and the sidebar on larger viewports. */
export async function openSecondary(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'القائمة', exact: true });
  if (await menu.isVisible()) await menu.click();
  const scope = (await menu.isVisible())
    ? page.getByRole('dialog', { name: 'القائمة الرئيسية' })
    : page;
  const nav = scope.getByRole('navigation', { name: 'القائمة الرئيسية' });
  const link = nav.getByRole('link', { name, exact: true });
  if (await link.count()) {
    await link.click();
    return;
  }
  await scope.getByRole('link', { name, exact: true }).first().click();
}

/** Walks the three setup steps, skipping the accounts and the salary day. */
export async function completeSetup(page: Page, name: string) {
  await page.getByLabel('اسمك').fill(name);
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByRole('button', { name: 'يلا بينا' }).click();
  await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
}

/** Nothing hidden may stretch the document past the page it shows. */
export async function expectNoSpaceBelowPage(page: Page) {
  const extra = await page.evaluate(() => {
    const shown = document.getElementById('root')?.getBoundingClientRect().bottom ?? 0;
    return document.documentElement.scrollHeight - Math.max(shown + scrollY, innerHeight);
  });
  expect(extra).toBeLessThanOrEqual(1);
}
