import { expect, test, type Page } from '@playwright/test';
import {
  choose,
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

const dateKey = (daysFromNow: number) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);

async function start(page: Page, project: string, name: string) {
  await signIn(page, uniquePhone(project));
  await completeSetup(page, name);
}

test('a certificate return can be recorded, corrected and removed, then redeemed', async ({
  page,
}, info) => {
  const project = info.project.name;
  await start(page, project, 'سلمى');
  await page.goto('/investments');
  await page.getByRole('button', { name: 'ضيف أول استثمار' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'شهادة', exact: true }).click();
  await dialog.getByLabel('اسم الشهادة').fill('شهادة البنك');
  await dialog.getByLabel('المبلغ', { exact: true }).fill('10000');
  await dialog.getByLabel('العائد السنوي').fill('20');
  await dialog.getByLabel('تاريخ البداية').fill(dateKey(-60));
  await dialog.getByLabel('تاريخ الاستحقاق').fill(dateKey(300));
  await dialog.getByRole('button', { name: 'ضيف الأصل' }).click();
  await expect(dialog).toBeHidden();
  await page
    .getByRole('link', { name: /شهادة البنك/ })
    .first()
    .click();

  await page.getByRole('button', { name: 'تسجيل عائد فعلي' }).click();
  await dialog.getByLabel('العائد الفعلي').fill('150');
  await dialog.getByRole('button', { name: 'تأكيد' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: /^تعديل عائد/ }).click();
  await dialog.getByLabel('العائد الفعلي').fill('175');
  await dialog.getByRole('button', { name: 'تأكيد' }).click();
  await expect(dialog).toBeHidden();
  const removal = page.getByRole('button', { name: /^مسح عائد/ });
  await expect(page.getByRole('listitem').filter({ has: removal })).toContainText('175');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'certificate-return', project);
  await removal.click();
  await dialog.getByRole('button', { name: 'تأكيد' }).click();
  await expect(page.getByText('لسه مفيش عوائد متسجلة.')).toBeVisible();

  await page.getByRole('button', { name: 'استرداد أصل الشهادة' }).click();
  await dialog.getByLabel('أصل المبلغ المسترد').fill('10000');
  await dialog.getByRole('button', { name: 'تأكيد' }).click();
  await expect(dialog).toBeHidden();
});

test('the expense of a split bill keeps its money and can change its words', async ({
  page,
}, info) => {
  const project = info.project.name;
  await start(page, project, 'كريم');
  await page.goto('/accounts');
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'كاش' }).click();
  await dialog.getByLabel('اسم الحساب').fill('المحفظة');
  await dialog.getByLabel('الرصيد دلوقتي').fill('1000');
  await dialog.getByRole('button', { name: 'ضيف الحساب' }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/splits/new');
  await page.getByLabel('اسم الحساب').fill('عشا الخميس');
  await page.getByLabel('مبلغ الحساب').fill('300');
  await page.getByRole('combobox', { name: 'ضيف مشترك' }).fill('نور');
  await page.getByRole('button', { name: 'ضيف', exact: true }).click();
  await choose(page.getByRole('combobox', { name: 'دفعت من حساب' }), { label: 'المحفظة' });
  await page.getByRole('button', { name: 'اعمل التقسيم' }).click();
  await expect(page.getByRole('button', { name: 'تعديل الاسم' })).toBeVisible();

  await page.goto('/transactions');
  await page.getByText('عشا الخميس').first().click();
  await dialog.getByRole('button', { name: 'تعديل', exact: true }).click();
  await expect(dialog.getByText(/المبلغ والحساب ثابتين هنا/)).toBeVisible();
  await snapshot(page, 'split-expense-edit', project);
  await dialog.getByLabel('ملاحظة (اختياري)').fill('كان عيد ميلاد');
  await dialog.getByRole('button', { name: /احفظ/ }).click();
  await expect(dialog.getByRole('textbox', { name: 'ملاحظة', exact: true })).toHaveValue(
    'كان عيد ميلاد',
  );
});
