import { expect, test } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

test('create a habit from a suggestion, tick, edit and delete it', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'عصام');

  await page.goto('/habits');
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'قراءة القرآن' }).click();
  const habit = page.getByRole('checkbox', { name: 'قراءة القرآن' });
  await expect(habit).not.toBeChecked();

  const saved = page.waitForResponse(
    (response) => response.url().includes('/days/') && response.request().method() === 'PUT',
  );
  await habit.click();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await expect(habit).toBeChecked();
  await expect(page.getByText('عملت 1 من 1 النهارده')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'habits', info.project.name);

  await page.getByRole('button', { name: 'تعديل قراءة القرآن' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('اسم العادة').fill('ورد القرآن');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'ورد القرآن' })).toBeChecked();

  await page.getByRole('button', { name: 'حذف ورد القرآن' }).click();
  await dialog.getByRole('button', { name: 'أكد الحذف' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: 'ابدأ أول عادة' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
