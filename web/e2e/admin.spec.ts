import { expect, test } from '@playwright/test';
import {
  adminPhone,
  completeSetup,
  expectNoHorizontalOverflow,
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
  await expect(page.getByRole('heading', { name: 'نظرة عامة' })).toBeVisible();
  await expect(page.getByText('كل المستخدمين')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'admin-overview', info.project.name);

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
  await page.getByLabel('الخطة').selectOption('FAMILY');
  await page.getByLabel('المدة بالأيام').fill('365');
  await page.getByRole('button', { name: 'فعّل' }).click();
  await expect(page.getByRole('status')).toHaveText('اتفعّلت');
  await expect(page.getByText('تفعيل خطة')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'admin-user', info.project.name);

  await customerPage.reload();
  await expect(customerPage.getByText('العيلة', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'أوقف الحساب' }).click();
  await expect(page.getByRole('button', { name: 'رجّع الحساب' })).toBeVisible();

  await customerPage.reload();
  await expect(customerPage).toHaveURL(/\/signin$/);

  await page.getByRole('link', { name: 'السجل' }).first().click();
  await expect(page.getByText('تعديل مستخدم').first()).toBeVisible();
});

test('regular users cannot open the admin console', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'مستخدم');
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});

test('admin records a market quote', async ({ page }, info) => {
  await signIn(page, adminPhone(info.project.name));
  await expect(page.getByRole('heading', { name: /عصام/ })).toBeVisible();
  await page.goto('/admin/prices');
  await expect(page.getByRole('heading', { name: 'أسعار الأصول' })).toBeVisible();
  await page.getByLabel('نوع الأصل').selectOption('STOCK');
  await page.getByLabel('الرمز').fill('COMI');
  await page.getByLabel('سعر الوحدة بالجنيه').fill('80.50');
  await page.getByRole('button', { name: 'احفظ السعر' }).click();
  await expect(page.getByRole('status')).toHaveText('السعر اتحفظ');
  await expect(page.getByText('COMI', { exact: false }).first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
