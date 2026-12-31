import { expect, test, type Page } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

const ROUTES = [
  '/',
  '/',
  '/',
  '/transactions',
  '/accounts',
  '/budgets',
  '/plan',
  '/recurring',
  '/goals',
  '/net-worth',
  '/investments',
  '/gold',
  '/debts',
  '/splits',
  '/family',
  '/naseh',
  '/capture',
  '/tasks',
  '/habits',
  '/settings',
  '/',
];
const SNAPSHOTS = new Set([1, 2, 3, 4, 7, 10, 12, 16, 20, 21]);

/** Waits for the card to settle, then measures it against the screen and the spotlight. */
function layout(page: Page) {
  return page.evaluate(() => {
    const box = (id: string) =>
      document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
    const card = box('tour-card')!;
    const hole = box('tour-spotlight');
    return {
      inside:
        card.left >= 0 &&
        card.top >= 0 &&
        card.right <= innerWidth &&
        card.bottom <= innerHeight + 0.5,
      lit: Boolean(hole),
      covered: hole
        ? Math.max(0, Math.min(card.right, hole.right) - Math.max(card.left, hole.left)) *
          Math.max(0, Math.min(card.bottom, hole.bottom) - Math.max(card.top, hole.top))
        : 0,
    };
  });
}

async function walk(page: Page, label: string, project: string) {
  const card = page.getByTestId('tour-card');
  const unlit: number[] = [];
  for (const [index, route] of ROUTES.entries()) {
    const step = index + 1;
    await expect(card).toContainText(new RegExp(`\\D${step}\\D+${ROUTES.length}`));
    await expect.poll(() => new URL(page.url()).pathname).toBe(route);
    await expect(card).toHaveAttribute('data-ready', 'true');
    await expect
      .poll(() => layout(page), `step ${step}`)
      .toMatchObject({
        inside: true,
        covered: 0,
      });
    if (!(await layout(page)).lit) unlit.push(step);
    await expectNoHorizontalOverflow(page);
    if (SNAPSHOTS.has(step)) {
      await page.waitForTimeout(350);
      await page.screenshot({
        path: `test-results/screens/${project}-tour-${label}-${step}.png`,
      });
    }
    await card
      .getByRole('button', { name: step === ROUTES.length ? /تم|Done/ : /التالي|Next/ })
      .click();
  }
  await expect(page.getByRole('dialog')).toHaveCount(0);
  return unlit;
}

async function openFromMore(page: Page) {
  await page.goto('/more');
  await page.getByRole('main').getByRole('button', { name: 'جولة ناصح' }).click();
}

async function addAccount(page: Page, name: string) {
  await page.goto('/accounts');
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('اسم الحساب').fill(name);
  await dialog.getByLabel('الرصيد دلوقتي').fill('5000');
  await dialog.getByRole('button', { name: 'ضيف الحساب' }).click();
  await expect(dialog).toBeHidden();
}

test('the tour visits every page, lights it up and comes back', async ({ page }, info) => {
  test.setTimeout(180_000);
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'عصام');
  await page.goto('/more');

  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/') && !['GET', 'HEAD'].includes(request.method()))
      writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });

  await page.getByRole('main').getByRole('button', { name: 'جولة ناصح' }).click();
  const unlit = await walk(page, 'light', info.project.name);
  expect(unlit, 'no accounts yet, so only safe-to-spend and the closing card are unlit').toEqual([
    2,
    ROUTES.length,
  ]);
  await expect(page).toHaveURL(/\/more$/);
  await expect(page.getByRole('main').getByRole('button', { name: 'جولة ناصح' })).toBeFocused();
  expect(writes.filter((entry) => !entry.includes('/auth/'))).toEqual([]);
  await snapshot(page, 'tour-finished', info.project.name);
});

test('Escape, Back and the menu button leave nothing behind', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'عصام');
  await openFromMore(page);
  const card = page.getByTestId('tour-card');
  await expect(card).toBeFocused();

  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !document.activeElement?.closest('main, aside, header'))).toBe(
    true,
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/more$/);

  await openFromMore(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/more$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/budgets');
  await expect(page.getByRole('heading', { name: 'لسه معندكش ميزانيات' })).toBeVisible();
  const menu = page.getByRole('button', { name: 'القائمة', exact: true });
  const phone = await menu.isVisible();
  if (phone) await menu.click();
  await page.getByRole('button', { name: 'جولة ناصح' }).filter({ visible: true }).first().click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await card.getByRole('button', { name: 'تخطي' }).click();
  await expect(page).toHaveURL(/\/budgets$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  if (phone) await expect(menu).toBeFocused();
});

test('unsaved settings are not lost to the tour without asking', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'عصام');
  await page.goto('/settings');
  const name = page.getByLabel('الاسم', { exact: true });
  await expect(name).toHaveValue('عصام');
  await name.fill('عصام الجديد');
  const menu = page.getByRole('button', { name: 'القائمة', exact: true });
  const openTour = async () => {
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button', { name: 'جولة ناصح' }).filter({ visible: true }).first().click();
  };

  await openTour();
  const question = page.getByRole('dialog', { name: 'عندك تعديلات متحفظتش' });
  await expect(question).toBeVisible();
  await snapshot(page, 'tour-unsaved', info.project.name);
  await question.getByRole('button', { name: 'رجوع' }).click();
  await expect(name).toHaveValue('عصام الجديد');

  await openTour();
  await question.getByRole('button', { name: 'ابدأ الجولة' }).click();
  await expect(page.getByTestId('tour-card')).toBeFocused();
  await expect(question).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test('the tour reads right in dark English', async ({ page }, info) => {
  test.setTimeout(180_000);
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'عصام');
  await addAccount(page, 'البنك');
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'غامق' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.goto('/more');
  await page.getByRole('main').getByRole('button', { name: 'Naseh tour' }).click();
  const unlit = await walk(page, 'dark-en', info.project.name);
  expect(unlit).toEqual([ROUTES.length]);
  await expect(page).toHaveURL(/\/more$/);
});
