import { expect, test, type Page } from '@playwright/test';
import {
  expectNoHorizontalOverflow,
  openSecondary,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

async function addCashAccount(page: Page, name: string, balance: string) {
  await page.goto('/accounts');
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'كاش' }).click();
  await dialog.getByLabel('اسم الحساب').fill(name);
  await dialog.getByLabel('الرصيد دلوقتي').fill(balance);
  await dialog.getByRole('button', { name: 'ضيف الحساب' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
}

async function addDebt(
  page: Page,
  options: { direction: 'ليك' | 'عليك'; person: string; amount: string; account?: string },
) {
  await page.getByRole('button', { name: 'دين جديد' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: options.direction, exact: true }).click();
  await dialog.getByRole('combobox', { name: 'الشخص' }).fill(options.person);
  await dialog.getByLabel('المبلغ').fill(options.amount);
  if (options.account) await dialog.getByLabel('الحساب').selectOption({ label: options.account });
  await dialog.getByRole('button', { name: 'ضيف الدين' }).click();
  await expect(dialog).toBeHidden();
}

async function expectBalance(page: Page, text: string) {
  await page.goto('/accounts');
  await expect(page.getByText(text).first()).toBeVisible();
}

test('lending, borrowing, statements and bill splitting work end to end', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(150_000);
  const project = info.project.name;
  await signIn(page, uniquePhone(project));
  await page.getByLabel('اسمك').fill('منى');
  await page.getByRole('button', { name: 'يلا بينا' }).click();
  await expect(page.getByRole('heading', { name: /منى/ })).toBeVisible();
  await addCashAccount(page, 'المحفظة', '5000');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /منى/ })).toBeVisible();
  await openSecondary(page, 'الديون');
  await expect(page).toHaveURL(/\/debts$/);
  await expect(page.getByText('لسه مفيش ديون')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'debts-empty', project);

  await page.getByRole('button', { name: 'دين جديد' }).first().click();
  const empty = page.getByRole('dialog');
  await empty.getByRole('button', { name: 'ضيف الدين' }).click();
  await expect(empty.getByText('اختار الشخص أو اكتب اسمه.')).toBeVisible();
  await expect(empty.getByText('اكتب مبلغ أكبر من صفر.')).toBeVisible();
  await snapshot(page, 'debt-dialog', project);
  await empty.getByRole('button', { name: 'إلغاء' }).click();

  await addDebt(page, { direction: 'ليك', person: 'سلمى', amount: '500', account: 'المحفظة' });
  const salma = page.getByTestId('person-group').filter({ hasText: 'سلمى' });
  await expect(salma).toBeVisible();
  await expect(salma.getByText('٥٠٠').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'debts', project);
  await expectBalance(page, '٤٬٥٠٠');

  await page.goto('/transactions');
  await expect(page.getByRole('button', { name: /سلفة لـسلمى/ })).toBeVisible();
  await page.getByRole('button', { name: /سلفة لـسلمى/ }).click();
  const detailPanel = page.getByLabel('تفاصيل العملية');
  await expect(detailPanel.getByRole('link', { name: 'افتح الدين' })).toBeVisible();
  await expect(detailPanel.getByRole('button', { name: 'مسح' })).toHaveCount(0);
  await snapshot(page, 'transaction-debt', project);
  await detailPanel.getByRole('link', { name: 'افتح الدين' }).click();

  await expect(page.getByRole('heading', { name: 'سلفة لـسلمى' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'debt-detail', project);
  await page.getByRole('button', { name: 'سجّل سداد' }).click();
  const partial = page.getByRole('dialog');
  await expect(partial.getByLabel('المبلغ')).toHaveValue('500');
  await partial.getByLabel('المبلغ').fill('200');
  await partial.getByRole('button', { name: 'سجّل السداد' }).click();
  await expect(partial).toBeHidden();
  await expect(page.getByText('اتسدد جزء').first()).toBeVisible();
  await expect(page.getByRole('meter', { name: 'نسبة السداد' })).toHaveAttribute(
    'aria-valuenow',
    '40',
  );
  await expectBalance(page, '٤٬٧٠٠');

  await page.goBack();
  await page.getByRole('button', { name: 'سجّل سداد' }).click();
  const rest = page.getByRole('dialog');
  await expect(rest.getByLabel('المبلغ')).toHaveValue('300');
  await rest.getByLabel('المبلغ').fill('301');
  await rest.getByRole('button', { name: 'سجّل السداد' }).click();
  await expect(rest.getByText('المبلغ أكبر من اللي فاضل.')).toBeVisible();
  await rest.getByLabel('المبلغ').fill('300');
  await rest.getByRole('button', { name: 'سجّل السداد' }).click();
  await expect(rest).toBeHidden();
  await expect(page.getByText('اتسدد', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'سجّل سداد' })).toHaveCount(0);
  await snapshot(page, 'debt-settled', project);
  await expectBalance(page, '٥٬٠٠٠');

  await page.goto('/debts');
  await expect(page.getByTestId('person-group').filter({ hasText: 'سلمى' })).toHaveCount(0);
  await addDebt(page, { direction: 'عليك', person: 'أحمد', amount: '300' });
  const ahmed = page.getByTestId('person-group').filter({ hasText: 'أحمد' });
  await expect(ahmed.getByText('عليك').first()).toBeVisible();
  await page.getByRole('radio', { name: 'ليك', exact: true }).click();
  await expect(page.getByText('مفيش ديون بالفلتر ده.')).toBeVisible();
  await page.getByRole('radio', { name: 'الكل', exact: true }).click();
  await expect(ahmed).toBeVisible();

  await page.goto('/people');
  await page.getByRole('searchbox').fill('سلم');
  await expect(page.getByRole('link', { name: /سلمى/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /أحمد/ })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'people', project);
  await page.getByRole('link', { name: /سلمى/ }).click();
  await expect(page.getByRole('heading', { name: 'سلمى' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'person', project);

  await page.getByRole('button', { name: 'تعديل', exact: true }).click();
  const edit = page.getByRole('dialog');
  await edit.getByLabel('أسماء تانية').fill('سلومة');
  await edit.getByRole('button', { name: 'ضيف الاسم' }).click();
  await expect(edit.getByRole('list', { name: 'الأسماء التانية' })).toContainText('سلومة');
  await edit.getByRole('button', { name: 'احفظ' }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole('list', { name: 'الأسماء التانية' })).toContainText('سلومة');

  await page.getByRole('link', { name: 'كشف حساب' }).click();
  await expect(page.getByRole('heading', { name: 'سلمى' })).toBeVisible();
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader', { name: 'مدين' })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: 'دائن' })).toBeVisible();
  await expect(table.getByRole('row')).toHaveCount(4);
  await expect(table.getByText('سداد · سلفة لـسلمى')).toHaveCount(2);
  await expect(table.getByRole('row').last()).toContainText('متساوي');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'statement', project);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'اطبع' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'الرئيسية' })).toBeHidden();
  await page.screenshot({ path: `test-results/screens/${project}-statement-print.png` });
  await page.emulateMedia({ media: 'screen' });

  await openSecondary(page, 'تقسيم فاتورة');
  await expect(page.getByText('لسه مقسمتش فاتورة')).toBeVisible();
  await snapshot(page, 'splits-empty', project);
  await page.getByRole('link', { name: 'تقسيم جديد' }).first().click();
  await page.getByRole('button', { name: 'اعمل التقسيم' }).click();
  await expect(page.getByText('اكتب اسم للحساب، مثلاً «عشا الجمعة».')).toBeVisible();
  await expect(page.getByText('ضيف شخص واحد على الأقل غيرك.')).toBeVisible();
  await page.getByLabel('اسم الحساب').fill('عشا الجمعة');
  await page.getByLabel('مبلغ الحساب').fill('900');
  for (const name of ['سارة', 'خالد']) {
    await page.getByRole('combobox', { name: 'ضيف مشترك' }).fill(name);
    await page.getByRole('button', { name: 'ضيف', exact: true }).click();
  }
  await page.getByLabel('دفعت من حساب').selectOption({ label: 'المحفظة' });
  const preview = page.getByLabel('معاينة الأنصبة');
  await expect(preview.getByRole('listitem')).toHaveCount(3);
  await expect(preview.getByText('٩٠٠').first()).toBeVisible();
  await expect(preview.getByText('٣٠٠')).toHaveCount(3);
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'split-builder', project);

  await page.getByRole('radio', { name: 'بالأصناف' }).click();
  await expect(page.getByLabel('اسم الصنف')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'split-builder-items', project);
  await page.getByRole('radio', { name: 'بالتساوي' }).click();
  await page.getByRole('button', { name: 'اعمل التقسيم' }).click();

  await expect(page.getByRole('heading', { name: 'عشا الجمعة' })).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'سارة' })).toContainText('لسه');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'split-detail', project);
  const splitUrl = page.url();
  const link = await page.getByLabel('لينك المشاركة').inputValue();
  expect(link).toMatch(new RegExp(`^${new URL(page.url()).origin}/s/.+`));
  await expectBalance(page, '٤٬١٠٠');

  await page.goto('/debts');
  await expect(page.getByTestId('person-group').filter({ hasText: 'سارة' })).toBeVisible();
  await expect(page.getByTestId('person-group').filter({ hasText: 'خالد' })).toBeVisible();
  await snapshot(page, 'debts-after-split', project);

  const friend = await browser.newContext({
    locale: 'ar-EG',
    viewport: page.viewportSize() ?? { width: 390, height: 844 },
  });
  const guest = await friend.newPage();
  await guest.goto(link);
  await expect(guest.getByRole('heading', { name: 'عشا الجمعة' })).toBeVisible();
  await expect(guest.getByRole('listitem', { name: 'سارة' })).toBeVisible();
  await expectNoHorizontalOverflow(guest);
  await snapshot(guest, 'split-public', project);
  await guest.getByRole('button', { name: 'حوّلت سارة' }).click();
  await expect(guest.getByText('قلت إنك حوّلت، مستني التأكيد')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'حوّلت سارة' })).toHaveCount(0);
  await snapshot(guest, 'split-public-claimed', project);
  await friend.close();

  await page.goto(splitUrl);
  await expect(page.getByRole('listitem', { name: 'سارة' })).toContainText('بيقول إنه دفع');
  await page
    .getByRole('listitem', { name: 'سارة' })
    .getByRole('button', { name: 'سجّل إنه دفع' })
    .click();
  const settle = page.getByRole('dialog');
  await settle.getByRole('button', { name: 'سجّل إنه دفع' }).click();
  await expect(settle).toBeHidden();
  await expect(page.getByRole('listitem', { name: 'سارة' })).toContainText('دفع');
  await expect(page.getByRole('listitem', { name: 'سارة' })).not.toContainText('بيقول');
  await snapshot(page, 'split-detail-settled', project);

  await page.goto('/splits');
  await expect(page.getByRole('link', { name: /عشا الجمعة/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'splits', project);

  await page.goto('/debts');
  await page.getByRole('button', { name: 'حدد', exact: true }).click();
  await page.getByTestId('person-group').filter({ hasText: 'خالد' }).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'سدد المحدد' }).click();
  await snapshot(page, 'debts-settle-selected', project);
  const bulk = page.getByRole('dialog');
  await bulk.getByRole('button', { name: 'سدّد', exact: true }).click();
  await expect(bulk).toBeHidden();
  await expect(page.getByTestId('person-group').filter({ hasText: 'خالد' })).toHaveCount(0);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'الديون' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'home-debts', project);
  await page.getByRole('link', { name: 'شوف الكل' }).click();
  await expect(page).toHaveURL(/\/debts$/);

  await page.goto('/people');
  await page.getByRole('button', { name: 'شخص جديد' }).first().click();
  const created = page.getByRole('dialog');
  await created.getByLabel('الاسم', { exact: true }).fill('نهى');
  await created.getByRole('button', { name: 'ضيف الشخص' }).click();
  await expect(page.getByRole('heading', { name: 'نهى' })).toBeVisible();
  await page.getByRole('button', { name: 'ادمجه في شخص تاني' }).click();
  const merge = page.getByRole('dialog');
  await merge.getByLabel('ادمجه في').selectOption({ label: 'أحمد' });
  await snapshot(page, 'person-merge', project);
  await merge.getByRole('button', { name: 'ادمج', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'أحمد' })).toBeVisible();

  await page.getByRole('button', { name: 'امسح الشخص' }).click();
  await page.getByRole('button', { name: 'أكيد؟ هيتمسح' }).click();
  await expect(page.getByText('الشخص ده لسه عليه ديون', { exact: false })).toBeVisible();

  await page.goto('/more');
  await expect(page.getByRole('main').getByRole('link', { name: 'الديون' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'تقسيم فاتورة' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'more-debts', project);
});

test('the public split page tells a dead link apart', async ({ page }, info) => {
  await page.goto('/s/not-a-real-token-123');
  await expect(page.getByRole('heading', { name: 'اللينك ده مش شغال' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'split-public-dead', info.project.name);
});
