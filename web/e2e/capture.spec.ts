import { expect, test } from '@playwright/test';
import { completeSetup, expectNoHorizontalOverflow, signIn, uniquePhone } from './helpers';

test('capture reviews staged items and maps a CSV before recording', async ({ page }, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'منى');

  const account = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'CIB',
    currency: 'EGP',
    archived: false,
  };
  const category = {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'أكل',
    kind: 'EXPENSE',
    icon: 'food',
    archived: false,
  };
  const candidate = {
    id: '00000000-0000-4000-8000-000000000003',
    source: 'STATEMENT',
    status: 'PENDING',
    type: 'EXPENSE',
    amount: 18500,
    currency: 'EGP',
    occurredAt: '2026-01-01T10:00:00.000Z',
    title: 'طلبات',
    sender: null,
    accountId: account.id,
    transactionId: null,
    createdAt: '2026-01-01T10:00:00.000Z',
  };
  const items = [candidate];
  let staged = 0;
  await page.route('**/v1/accounts?*', (route) => route.fulfill({ json: { accounts: [account] } }));
  await page.route('**/v1/categories', (route) =>
    route.fulfill({ json: { categories: [category] } }),
  );
  await page.route(/\/v1\/capture(?:[/?]|$)/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/v1/capture/statement') {
      const body = request.postDataJSON() as {
        columns: unknown;
        accountId: string;
        positiveIsIncome: boolean;
      };
      expect(body.columns).toEqual({ date: 0, amount: 1, title: 2 });
      expect(body.accountId).toBe(account.id);
      expect(body.positiveIsIncome).toBe(false);
      items.push({ ...candidate, id: '00000000-0000-4000-8000-000000000004', title: 'قهوة' });
      await route.fulfill({ json: { items: [items[1]], duplicateCount: 0 } });
    } else if (url.pathname === '/v1/capture/import') {
      const body = request.postDataJSON() as { items: { source: string; amount: number }[] };
      expect(body.items[0]?.source).toBe('VOICE');
      expect(body.items[0]?.amount).toBe(4200);
      staged++;
      items.push({
        ...candidate,
        id: '00000000-0000-4000-8000-000000000005',
        source: 'VOICE',
        title: 'صوت',
      });
      await route.fulfill({ json: { items: [items.at(-1)], duplicateCount: 0 } });
    } else if (url.pathname.endsWith('/confirm')) {
      const body = request.postDataJSON() as { categoryId: string; accountId: string };
      expect(body.categoryId).toBe(category.id);
      expect(body.accountId).toBe(account.id);
      const item = items.find((entry) => url.pathname.includes(entry.id));
      if (item) item.status = 'CONFIRMED';
      await route.fulfill({ json: item });
    } else {
      const source = url.searchParams.get('source');
      const matching = items.filter(
        (item) =>
          item.status === url.searchParams.get('status') && (!source || item.source === source),
      );
      await route.fulfill({
        json: { items: matching, total: matching.length, page: 1, pageSize: 20 },
      });
    }
  });

  await page.goto('/capture');
  await expect(page.getByRole('heading', { name: 'التسجيل التلقائي' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('radio', { name: 'أكل' }).click();
  await page.getByRole('button', { name: 'أكّد وسجّل' }).click();
  await expect(page.getByText('مفيش عمليات محتاجة مراجعة دلوقتي.')).toBeVisible();
  await page.getByLabel('ملف CSV').setInputFiles({
    name: 'statement.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('date,amount,description\n2026-01-01,-65,قهوة'),
  });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('حساب الكشف').selectOption(account.id);
  await dialog.getByLabel('المبلغ الموجب دخل').uncheck();
  await dialog.getByRole('button', { name: 'استورد للمراجعة' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('قهوة', { exact: true })).toBeVisible();
  await expect(page.getByText('statement.csv')).toBeVisible();
  await expect(page.getByText('1 جديدة · 0 مكررة')).toBeVisible();
  await page.getByRole('button', { name: 'إعدادات القراءة' }).click();
  await expect(
    page.getByRole('dialog').getByRole('switch', { name: 'رسائل البنوك' }),
  ).toBeDisabled();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('dialog').getByRole('button', { name: 'اقفل' }).click();
  const sourceRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === '/v1/capture' && url.searchParams.get('source') === 'STATEMENT';
  });
  await page.getByRole('button', { name: 'كشوف الحساب' }).click();
  await sourceRequest;
  await expect(page.getByText('طلبات')).toBeVisible();
  await page.goto('/capture?source=voice');
  const manual = page.getByRole('dialog');
  await expect(manual).toBeVisible();
  await manual.getByLabel('المبلغ').fill('42');
  await manual.getByLabel('الوصف (اختياري)').fill('صوت');
  await manual.getByRole('button', { name: 'راجع البيانات' }).click();
  expect(staged).toBe(0);
  await manual.getByRole('button', { name: 'وافق وضيف للمراجعة' }).click();
  await expect(manual).toBeHidden();
  expect(staged).toBe(1);
});

test('a spreadsheet is extracted only after consent and mapped before import', async ({
  page,
}, info) => {
  await signIn(page, uniquePhone(info.project.name));
  await completeSetup(page, 'منى');
  const account = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'كاش',
    currency: 'EGP',
    archived: false,
  };
  let extracted = 0;
  let imported = 0;
  await page.route('**/v1/accounts?*', (route) => route.fulfill({ json: { accounts: [account] } }));
  await page.route(/\/v1\/capture(?:[/?]|$)/, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/statement/extract')) {
      extracted++;
      expect(route.request().postDataJSON()).toMatchObject({ format: 'XLSX' });
      await route.fulfill({
        json: {
          rows: [
            ['date', 'amount'],
            ['2026-01-01', '-65'],
          ],
        },
      });
    } else if (path.endsWith('/statement')) {
      imported++;
      expect(route.request().postDataJSON()).toMatchObject({
        accountId: account.id,
        positiveIsIncome: true,
      });
      await route.fulfill({ json: { items: [], duplicateCount: 0 } });
    } else {
      await route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 20 } });
    }
  });
  await page.goto('/capture?source=statement');
  await page.getByLabel('ملف PDF أو XLSX').setInputFiles({
    name: 'statement.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('mock workbook'),
  });
  expect(extracted).toBe(0);
  await page.getByRole('button', { name: 'ابعت للاستخراج والمراجعة' }).click();
  const review = page.getByRole('dialog');
  await expect(review.getByText('statement.xlsx')).toBeVisible();
  await review.getByLabel('الصف الأول عناوين').check();
  await review.getByLabel('عمود التاريخ').selectOption('0');
  await review.getByLabel('عمود المبلغ').selectOption('1');
  await review.getByLabel('حساب الكشف').selectOption(account.id);
  await review.getByLabel('معنى المبلغ الموجب').selectOption('income');
  await review.getByRole('button', { name: 'راجع قبل الاستيراد' }).click();
  expect(imported).toBe(0);
  await review.getByRole('button', { name: 'وافق واستورد للمراجعة' }).click();
  await expect.poll(() => imported).toBe(1);
  expect(extracted).toBe(1);
});
