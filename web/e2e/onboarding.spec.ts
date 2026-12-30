import { expect, test } from '@playwright/test';
import {
  choose,
  completeSetup,
  expectNoHorizontalOverflow,
  openSecondary,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('a new user signs in, sets up, starts a trial and signs out', async ({ page }, info) => {
  await page.goto('/signin');
  await expect(page.getByRole('heading', { name: 'أهلاً بيك' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'signin', info.project.name);

  await page.getByLabel('رقم الموبايل').fill('0191234567');
  await page.getByRole('button', { name: 'ابعتلي الكود' }).click();
  await expect(page.getByText('اكتب رقم موبايل مصري صحيح')).toBeVisible();

  await signIn(page, uniquePhone(info.project.name));
  await expect(page.getByRole('heading', { name: 'نتعرّف عليك' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'setup', info.project.name);

  await page.getByLabel('اسمك').fill('منى');
  await page.getByRole('button', { name: 'التالي' }).click();
  await expect(page.getByRole('heading', { name: 'فلوسك فين؟' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'نقدي' }).check();
  await page.getByLabel('رصيد نقدي').fill('3200');
  await page.getByRole('checkbox', { name: 'CIB' }).check();
  await page.getByLabel('رصيد CIB').fill('8200');
  await expect(page.getByLabel('رصيد نقدي')).toHaveValue('3,200');
  await expect(page.getByLabel('رصيد CIB')).toHaveValue('8200');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'setup-accounts', info.project.name);
  await page.getByRole('button', { name: 'التالي' }).click();
  await choose(page.getByLabel('مرتبك بينزل يوم كام؟'), '25');
  await page.getByRole('button', { name: 'يلا بينا' }).click();

  await expect(page.getByRole('heading', { name: /منى/ })).toBeVisible();
  await expect(page.getByText('8,200').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'home', info.project.name);

  await openSecondary(page, 'الاشتراك');
  await expect(page.getByRole('heading', { name: 'باقات ناصح' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'subscription', info.project.name);
  await page.getByRole('button', { name: 'ابدأ 7 أيام ببلاش' }).click();
  await expect(page.getByText('تجربة', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ابدأ 7 أيام ببلاش' })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'باقات ناصح' })).toBeVisible();

  await openSecondary(page, 'الإعدادات');
  await page.getByRole('button', { name: 'اخرج من كل الأجهزة' }).click();
  await expect(page).toHaveURL(/\/signin$/);
});

test('a wrong code is rejected with the attempts left', async ({ page }, info) => {
  await page.goto('/signin');
  await page.getByLabel('رقم الموبايل').fill(uniquePhone(info.project.name));
  await page.getByRole('button', { name: 'ابعتلي الكود' }).click();
  await page.getByLabel('الرقم 1').click();
  await page.keyboard.type('000000');
  await expect(page.getByRole('alert')).toContainText('الكود غلط');
  await expect(page.getByRole('alert')).toContainText('فاضلك 4 محاولات');
});

test('signed-out visitors are sent to sign in', async ({ page }) => {
  await page.goto('/subscription');
  await expect(page).toHaveURL(/\/signin$/);
});

test('the menu holds every account page and signs out beside the name', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'منى');
  const menu = page.getByRole('button', { name: 'القائمة', exact: true });
  if (await menu.isVisible()) await menu.click();
  const nav = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
  for (const name of [
    'الحسابات',
    'البطاقات',
    'الالتزامات والاشتراكات',
    'تقسيم فاتورة',
    'الناس',
    'المهام والمواعيد',
    'المراجعة اليومية',
    'العيلة',
    'الاشتراك',
    'الإعدادات',
  ])
    await expect(nav.getByRole('link', { name, exact: true })).toHaveCount(1);
  await page.screenshot({ path: `test-results/screens/${info.project.name}-sidebar.png` });
  await page.getByRole('button', { name: 'خروج', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('فلوسك بتتسجل');
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/signin$/);
});
