import { expect, test } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('tasks, daily review and family privacy', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'عصام');

  await page.goto('/tasks');
  await page.getByRole('button', { name: 'مهمة جديدة' }).first().click();
  const task = page.getByRole('dialog');
  await task.getByLabel('الاسم').fill('راجع فاتورة النت');
  await task.getByRole('button', { name: 'ضيف', exact: true }).click();
  await expect(task).toBeHidden();
  await page.getByRole('checkbox', { name: 'إكمال راجع فاتورة النت' }).click();
  await expect(page.getByRole('checkbox', { name: 'إكمال راجع فاتورة النت' })).toBeChecked();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'organizer', info.project.name);

  await page.goto('/daily-review');
  await expect(page.getByRole('heading', { name: 'مراجعة النهارده' })).toBeVisible();
  await page.getByRole('button', { name: 'تمام، خلّصت المراجعة' }).click();
  await expect(page.getByRole('button', { name: 'المراجعة خلصت' })).toBeDisabled();
  await expectNoHorizontalOverflow(page);

  await page.goto('/family');
  await page.getByRole('button', { name: 'اعمل عيلة' }).click();
  const family = page.getByRole('dialog');
  await family.getByLabel('اسم العيلة').fill('عيلة عصام');
  await family.getByLabel('ميزانية البيت').fill('14000');
  await family.getByRole('button', { name: 'اعمل العيلة' }).click();
  await expect(family).toBeHidden();
  await expect(page.getByRole('heading', { name: 'عيلة عصام' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'family', info.project.name);
  await page.getByRole('button', { name: 'الصلاحيات' }).click();
  const settings = page.getByRole('dialog');
  await settings.getByRole('switch', { name: 'مشاركة مصاريفي' }).click();
  await settings.getByRole('button', { name: 'أكد' }).click();
  await expect(settings.getByRole('switch', { name: 'مشاركة مصاريفي' })).toBeChecked();

  await page.goto('/notifications');
  await expect(page.getByRole('heading', { name: 'الإشعارات', level: 1 })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
