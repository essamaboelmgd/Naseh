import { expect, test } from '@playwright/test';
import {
  choose,
  adminPhone,
  completeSetup,
  expectNoHorizontalOverflow,
  expectNoSpaceBelowPage,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('the admin grants a plan and suspends a user', async ({ browser }, info) => {
  const customerPage = await browser.newPage();
  const customerPhone = uniquePhone(info.project.name);
  await signIn(customerPage, customerPhone);
  await completeSetup(customerPage, `كريم ${info.project.name}`);

  const page = await browser.newPage();
  await signIn(page, adminPhone(info.project.name));
  await expect(page.getByRole('heading', { name: /عصام/ })).toBeVisible();

  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'نظرة عامة', level: 1 })).toBeVisible();
  await expect(page.getByText('كل المستخدمين')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'admin-overview', info.project.name);
  for (const path of ['/admin', '/admin/analytics', '/admin/finance']) {
    await page.goto(path);
    await expect(page.locator('figure').first()).toBeVisible();
    await expectNoSpaceBelowPage(page);
  }
  await page.goto('/admin');

  await page.getByRole('link', { name: 'المستخدمين' }).first().click();
  await page.getByPlaceholder('ابحث بالاسم أو الرقم أو الإيميل').fill(`كريم ${info.project.name}`);
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'admin-users', info.project.name);
  await page
    .getByRole('link', { name: new RegExp(`كريم ${info.project.name}`) })
    .first()
    .click();

  await expect(
    page.getByRole('heading', { name: new RegExp(`كريم ${info.project.name}`) }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'شحن مخصص' }).click();
  await page.getByLabel('عدد الأيام').fill('365');
  await page.getByLabel('المبلغ اللي وصلك').fill('599');
  await page.getByRole('button', { name: 'راجع قبل التفعيل' }).click();
  await page.getByRole('button', { name: 'أكّد وفعّل' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('main').getByText('بريميوم').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'admin-user', info.project.name);

  await customerPage.goto('/subscription');
  await expect(customerPage.getByRole('main').getByText('بريميوم').first()).toBeVisible();

  await page.getByRole('button', { name: 'أوقف الحساب' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'أوقف الحساب' }).click();
  await expect(page.getByRole('button', { name: 'رجّع الحساب' })).toBeVisible();

  await customerPage.reload();
  await expect(customerPage).toHaveURL(/\/signin$/);

  await page.goto('/admin/audit');
  await expect(page.getByText('تعديل حالة أو صلاحية مستخدم').first()).toBeVisible();

  await page.goto('/admin/waitlist');
  await expect(page.getByRole('heading', { name: 'الناس جاية منين' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'admin-waitlist', info.project.name);

  await page.goto('/admin/prices');
  await expect(page.getByRole('heading', { name: 'أسعار الأصول', level: 1 })).toBeVisible();
  await choose(page.getByLabel('نوع الأصل'), 'CRYPTO');
  await page.getByLabel('الرمز').fill('BTC');
  await page.getByLabel('سعر الوحدة بالجنيه').fill('80.50');
  await page.getByRole('button', { name: 'احفظ السعر' }).click();
  await expect(page.getByRole('status')).toHaveText('السعر اتحفظ');
  await expect(page.getByText('BTC', { exact: false }).first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('regular users cannot open the admin console', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'مستخدم');
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});
