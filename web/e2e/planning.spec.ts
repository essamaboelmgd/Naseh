import { expect, test, type Page } from '@playwright/test';
import {
  choose,
  completeSetup,
  expectNoHorizontalOverflow,
  openSecondary,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

async function addAccount(
  page: Page,
  kind: string,
  name: string,
  balance: string,
  extra?: Record<string, string>,
) {
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: kind }).click();
  await dialog.getByLabel('اسم الحساب').fill(name);
  await dialog.getByLabel('الرصيد دلوقتي').fill(balance);
  for (const [label, value] of Object.entries(extra ?? {})) {
    await dialog.getByLabel(label).fill(value);
  }
  await dialog.getByRole('button', { name: 'ضيف الحساب' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
}

async function addRecurring(
  page: Page,
  kind: string,
  name: string,
  amount: string,
  total?: string,
) {
  await page.getByRole('button', { name: 'التزام جديد' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: kind }).click();
  await dialog.getByLabel('الاسم').fill(name);
  await dialog.getByLabel('المبلغ').fill(amount);
  if (total) await dialog.getByLabel('عدد الأقساط').fill(total);
  await choose(dialog.getByLabel('الحساب'), { label: 'المحفظة' });
  await dialog.getByRole('button', { name: 'ضيف الدفعة' }).click();
  await expect(dialog).toBeHidden();
}

test('budgets, recurring payments and credit cards work end to end', async ({ page }, info) => {
  const project = info.project.name;
  await signIn(page, uniquePhone(project));
  await completeSetup(page, 'منى');

  await page.goto('/accounts');
  await addAccount(page, 'كاش', 'المحفظة', '5000');

  await openSecondary(page, 'الميزانيات');
  await expect(page.getByText('لسه معندكش ميزانيات')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'budgets-empty', project);
  await page.getByRole('button', { name: 'ميزانية جديدة' }).click();
  const budgetDialog = page.getByRole('dialog');
  await budgetDialog.getByRole('button', { name: 'ضيف الميزانية' }).click();
  await expect(budgetDialog.getByText('اكتب اسم للميزانية.')).toBeVisible();
  await budgetDialog.getByLabel('اسم الميزانية').fill('الأكل');
  await budgetDialog.getByLabel('الحد الأقصى').fill('1000');
  await budgetDialog.getByRole('button', { name: 'أكل وطلبات' }).click();
  await snapshot(page, 'budget-dialog', project);
  await budgetDialog.getByRole('button', { name: 'ضيف الميزانية' }).click();
  await expect(budgetDialog).toBeHidden();
  await expect(page.getByText('الأكل').first()).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: 'سجّل عملية' }).click();
  const record = page.getByRole('dialog');
  await record.getByLabel('المبلغ', { exact: true }).fill('200');
  await record.getByRole('radio', { name: 'أكل وطلبات' }).click();
  await record.getByRole('button', { name: 'سجّل', exact: true }).click();
  await expect(record).toBeHidden();
  await expect(page.getByRole('heading', { name: 'الميزانيات' })).toBeVisible();
  await snapshot(page, 'home-planning', project);

  await openSecondary(page, 'الميزانيات');
  await expect(page.getByRole('meter', { name: 'الأكل 20%' })).toBeVisible();
  await expect(page.getByText(/في اليوم|يومي: تقدر تصرف/).first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'budgets', project);
  await page.getByRole('link', { name: /الأكل/ }).click();
  await page.waitForURL(/\/budgets\/.+/);
  await expect(page.getByRole('heading', { name: 'الأكل' })).toBeVisible();
  await expect(page.getByText('آخر 6 فترات')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'budget-detail', project);

  await openSecondary(page, 'الالتزامات والاشتراكات');
  await expect(page.getByText('لسه مفيش مدفوعات متكررة')).toBeVisible();
  await snapshot(page, 'recurring-empty', project);
  await page.getByRole('button', { name: 'التزام جديد' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ضيف الدفعة' }).click();
  await expect(page.getByRole('dialog').getByText('اكتب اسم الدفعة.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'إلغاء' }).click();
  await addRecurring(page, 'فاتورة', 'كهربا', '300');
  await expect(
    page.getByRole('region', { name: 'كل المدفوعات' }).getByRole('link', { name: 'كهربا' }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'recurring', project);

  await page.getByRole('button', { name: 'ادفع', exact: true }).click();
  const pay = page.getByRole('dialog');
  await expect(pay.getByLabel('المبلغ')).toHaveValue('300');
  await pay.getByRole('button', { name: 'ادفع', exact: true }).click();
  await expect(pay).toBeHidden();

  await page.goto('/transactions');
  await expect(page.getByRole('button', { name: /كهربا/ })).toBeVisible();
  await page.goto('/accounts');
  await expect(page.getByText('4,500').first()).toBeVisible();

  await page.goto('/recurring');
  if (project === 'desktop') {
    await expect(page.getByText('اتدفع', { exact: true })).toBeVisible();
  } else {
    await expect(page.getByRole('progressbar', { name: 'اتدفع من التزامات الشهر' })).toBeVisible();
  }
  await page
    .getByRole('region', { name: 'كل المدفوعات' })
    .getByRole('link', { name: 'كهربا' })
    .click();
  await expect(page.getByRole('heading', { name: 'كهربا' })).toBeVisible();
  await expect(page.getByText('اتدفع', { exact: true })).toBeVisible();
  await snapshot(page, 'recurring-detail', project);
  await page.getByRole('button', { name: 'تراجع' }).click();
  await expect(page.getByText('لسه مفيش دفعات اتسجلت.')).toBeVisible();
  await page.goto('/accounts');
  await expect(page.getByText('4,800').first()).toBeVisible();

  await page.goto('/recurring');
  await addRecurring(page, 'قسط', 'ثلاجة', '500', '3');
  const installment = page
    .getByRole('region', { name: 'كل المدفوعات' })
    .getByRole('listitem')
    .filter({ hasText: 'ثلاجة' });
  await expect(installment.getByText('0 من 3')).toBeVisible();
  await installment.getByRole('button', { name: 'اتدفع برّه' }).click();
  await expect(installment.getByText('1 من 3')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'recurring-installment', project);

  await expect(page.getByRole('region', { name: 'كل المدفوعات' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'recurring-calendar', project);

  await page.goto('/accounts');
  await addAccount(page, 'كارت ائتمان', 'فيزا', '-1000', {
    'الحد الائتماني': '10000',
    'يوم كشف الحساب': '25',
    'يوم السداد': '10',
  });
  await page.getByRole('link', { name: /فيزا/ }).click();
  await expect(page.getByRole('heading', { name: 'فيزا' })).toBeVisible();
  const summary = page.getByLabel('ملخص الكارت');
  await expect(summary.getByText('مستخدم 10% من الحد')).toBeVisible();
  await expect(summary.getByText('الحد الأدنى للسداد')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'card-detail', project);
  await summary.getByRole('button', { name: 'ادفع الكارت' }).click();
  const transfer = page.getByRole('dialog');
  await expect(transfer.getByLabel('إلى حساب')).toContainText('فيزا');
  await expect(transfer.getByLabel('المبلغ', { exact: true })).toHaveValue('1000');
  await page.keyboard.press('Escape');
  await expect(transfer).toBeHidden();

  await page.goto('/more');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'more', project);
});
