import { expect, test, type Page } from '@playwright/test';
import {
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

async function addAccount(page: Page, kind: string, name: string, balance: string) {
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: kind }).click();
  await dialog.getByLabel('اسم الحساب').fill(name);
  await dialog.getByLabel('الرصيد دلوقتي').fill(balance);
  await dialog.getByRole('button', { name: 'ضيف الحساب' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
}

test('a user adds accounts, records money and finds it again', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'سلمى');
  await expect(page.getByText('لسه مفيش حسابات')).toBeVisible();

  await page.getByRole('link', { name: 'ضيف أول حساب' }).click();
  await expect(page.getByRole('heading', { name: 'حساباتك' })).toBeVisible();
  await addAccount(page, 'كاش', 'المحفظة', '1000');
  await addAccount(page, 'محفظة إلكترونية', 'فودافون كاش', '500');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'accounts', info.project.name);

  await page.goto('/');
  await page.getByRole('button', { name: 'سجّل عملية' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('المبلغ', { exact: true }).fill('١٨٥');
  await dialog.getByRole('button', { name: 'سجّل', exact: true }).click();
  await expect(dialog.getByText('اختار فئة.')).toBeVisible();
  await dialog.getByRole('radio', { name: 'أكل وطلبات' }).click();
  await dialog.getByRole('button', { name: 'تفاصيل أكتر' }).click();
  await dialog.getByLabel('الاسم').fill('طلبات');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'record', info.project.name);
  await dialog.getByRole('button', { name: 'سجّل', exact: true }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByTestId('net-panel')).toContainText('185');
  const flow = page.getByTestId('daily-flow-chart').first();
  await expect(flow).toBeVisible();
  await expect(page.getByTestId('daily-flow-readout')).toHaveCount(0);
  const slider = flow.getByRole('slider');
  const box = await slider.boundingBox();
  await slider.hover({ position: { x: (box?.width ?? 2) - 2, y: (box?.height ?? 2) / 2 } });
  await expect(page.getByTestId('daily-flow-readout').first()).toContainText('185');
  await expect(page.getByText('طلبات').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'dashboard', info.project.name);

  await page.getByRole('button', { name: 'سجّل عملية' }).click();
  await dialog.getByRole('radio', { name: 'تحويل' }).click();
  await dialog.getByLabel('المبلغ', { exact: true }).fill('200');
  const destination = dialog.getByLabel('إلى حساب');
  const wallet = destination.locator('option', { hasText: 'فودافون كاش' });
  await destination.selectOption((await wallet.getAttribute('value')) ?? '');
  await dialog.getByLabel('رسوم التحويل').fill('1');
  await expect(dialog.getByTestId('balance-after')).toContainText('فاضل بعد التحويل');
  await dialog.getByRole('button', { name: 'سجّل', exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('link', { name: 'العمليات' }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: 'العمليات', level: 1 })).toBeVisible();
  await expect(page.getByText(/(^|\s)عمليتين/)).toBeVisible();
  if (info.project.name === 'mobile') {
    await expect(page.getByTestId('day-net').first()).toBeVisible();
  }
  await page.getByPlaceholder('دوّر بالتاجر، الفئة، المبلغ أو الملاحظة').fill('طلبات');
  await expect(page.getByText(/عملية واحدة/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'transactions', info.project.name);

  await page.getByRole('button', { name: /طلبات/ }).click();
  const detail = page.getByRole('article', { name: 'تفاصيل العملية' });
  await expect(detail.getByRole('heading', { name: 'طلبات' })).toBeVisible();
  await detail.getByRole('button', { name: 'استرجاع' }).click();
  await detail.getByLabel('المبلغ اللي رجع').fill('50');
  await detail.getByRole('button', { name: 'سجّل الاسترجاع' }).click();
  await expect(detail.getByText('اترجع منها')).toBeVisible();
  await snapshot(page, 'transaction-detail', info.project.name);

  await page.goto('/accounts');
  await page.getByRole('link', { name: /المحفظة/ }).click();
  await expect(page.getByRole('heading', { name: 'المحفظة' })).toBeVisible();
  await page.getByRole('button', { name: 'عدّل الرصيد' }).click();
  await page.getByRole('dialog').getByLabel('الرصيد الحقيقي').fill('600');
  await page.getByRole('button', { name: 'احفظ الرصيد' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('600').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'account-detail', info.project.name);
});
