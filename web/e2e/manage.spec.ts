import { expect, test } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('categories can be managed and a split bill renamed', async ({ page }, info) => {
  const project = info.project.name;
  await signIn(page, uniquePhone(project));
  await completeSetup(page, 'هدى');

  await page.goto('/settings');
  await page.getByRole('link', { name: 'إدارة الفئات' }).click();
  await expect(page.getByRole('list', { name: 'فئات الدخل' })).toBeVisible();
  const expenses = page.getByRole('list', { name: 'فئات المصاريف' });
  await expect(page.getByRole('button', { name: 'مسح أخرى' })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'ضيف فئة' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('اسم الفئة').fill('هوايات');
  await dialog.getByRole('button', { name: 'بنفسجي' }).click();
  await dialog.getByRole('button', { name: 'لعب', exact: true }).click();
  await snapshot(page, 'category-dialog', project);
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'ضيف فئة فرعية في هوايات' }).click();
  await dialog.getByLabel('اسم الفئة').fill('رسم');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toBeHidden();
  await expect(expenses.getByText('رسم')).toBeVisible();

  await page.getByRole('button', { name: 'تعديل هوايات' }).click();
  await dialog.getByLabel('اسم الفئة').fill('مزاج');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(expenses.getByText('مزاج')).toBeVisible();
  await snapshot(page, 'categories', project);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'مسح مزاج' }).click();
  await expect(dialog).toContainText('لفئة "أخرى"');
  await dialog.getByRole('button', { name: 'إلغاء' }).click();
  await expect(expenses.getByText('مزاج')).toBeVisible();
  await page.getByRole('button', { name: 'مسح مزاج' }).click();
  await dialog.getByRole('button', { name: 'امسح الفئة' }).click();
  await expect(dialog).toBeHidden();
  await expect(expenses.getByText('مزاج')).toHaveCount(0);
  await expect(expenses.getByText('رسم')).toHaveCount(0);

  await page.goto('/splits/new');
  await page.getByLabel('اسم الحساب').fill('عشا الخميس');
  await page.getByLabel('مبلغ الحساب').fill('300');
  await page.getByRole('combobox', { name: 'ضيف مشترك' }).fill('نور');
  await page.getByRole('button', { name: 'ضيف', exact: true }).click();
  await page.getByRole('button', { name: 'اعمل التقسيم' }).click();
  await expect(page.getByText('عشا الخميس').first()).toBeVisible();

  await page.getByRole('button', { name: 'تعديل الاسم' }).click();
  await dialog.getByLabel('اسم الفاتورة').fill('غدا الجمعة');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('غدا الجمعة').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'split-renamed', project);
});
