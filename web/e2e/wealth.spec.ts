import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  choose,
  pricingAdminPhone,
  completeSetup,
  expectNoHorizontalOverflow,
  FIXED_CODE,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

const API = `http://localhost:${process.env.E2E_API_PORT ?? 4100}/v1`;

/** Gold, one stock and one coin are priced by an admin, the way the owner does it by hand. */
async function setPrices(request: APIRequestContext, phone: string) {
  await request.post(`${API}/auth/otp/request`, { data: { phone } });
  const verified = await request.post(`${API}/auth/otp/verify`, {
    data: { phone, code: FIXED_CODE },
  });
  const { accessToken } = (await verified.json()) as { accessToken: string };
  const prices = await request.put(`${API}/admin/prices`, {
    headers: { authorization: `Bearer ${accessToken}` },
    data: {
      prices: [
        { kind: 'GOLD', symbol: '24', price: 456000 },
        { kind: 'STOCK', symbol: 'COMI', name: 'CIB', price: 8400 },
        { kind: 'CRYPTO', symbol: 'BTC', name: 'Bitcoin', price: 319000000 },
      ],
    },
  });
  expect(prices.ok()).toBeTruthy();
}

async function addAsset(page: Page, kind: string, fields: Record<string, string>) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: kind, exact: true }).click();
  for (const [label, value] of Object.entries(fields)) {
    await dialog.getByLabel(label).fill(value);
  }
  await dialog.getByRole('button', { name: 'ضيف الأصل' }).click();
  await expect(dialog).toBeHidden();
}

test('net worth, gold, a stock, a sale, an alert and no free limit', async ({
  page,
  request,
}, info) => {
  const project = info.project.name;
  await setPrices(request, pricingAdminPhone(project));
  await signIn(page, uniquePhone(project));
  await completeSetup(page, 'منى');

  await page.goto('/net-worth');
  await expect(page.getByRole('heading', { name: 'صافي الثروة' })).toBeVisible();
  await expect(page.getByText('لسه مفيش أصول')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'net-worth-empty', project);

  await page.getByRole('button', { name: 'ضيف أصل' }).first().click();
  await addAsset(page, 'دهب', { الكمية: '10', 'اللي دفعته': '44000' });
  await expect(page.getByText('دهب').first()).toBeVisible();

  await page.goto('/gold');
  await expect(page.getByText('قيمة دهبك النهارده')).toBeVisible();
  await expect(page.getByText('عيار 21').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'gold', project);

  await page.goto('/investments');
  await expect(page.getByText('لسه مفيش استثمارات')).toBeVisible();
  await page.getByRole('button', { name: 'ضيف أول استثمار' }).click();
  const coin = page.getByRole('dialog');
  await coin.getByRole('button', { name: 'عملة رقمية', exact: true }).click();
  await choose(coin.getByLabel('العملة الرقمية', { exact: true }), 'BTC');
  await coin.getByLabel('الكمية').fill('40');
  await coin.getByLabel('اللي دفعته').fill('3220');
  await coin.getByRole('button', { name: 'ضيف الأصل' }).click();
  await expect(coin).toBeHidden();
  await expect(page.getByText('40 BTC').first()).toBeVisible();

  await page.goto('/investments?tab=stocks');
  await page.getByRole('button', { name: 'ضيف استثمار' }).click();
  const share = page.getByRole('dialog');
  await share.getByRole('button', { name: 'سهم', exact: true }).click();
  await share.getByLabel('السهم', { exact: true }).click();
  await share.page().getByLabel('ابحث', { exact: true }).fill('ci');
  await snapshot(page, 'stock-search', project);
  await share.getByRole('option', { name: /COMI/ }).click();
  await expect(share.getByText(/آخر إقفال 84\.00/)).toBeVisible();
  await share.getByLabel('عدد الأسهم').fill('10');
  await share.getByLabel('اللي دفعته').fill('800');
  await share.getByRole('button', { name: 'ضيف الأصل' }).click();
  await expect(share).toBeHidden();
  await expect(page.getByText(/CIB/).first()).toBeVisible();
  await page.goto('/investments');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'investments', project);

  await page.getByRole('link', { name: /BTC/ }).first().click();
  await page.waitForURL(/\/holdings\/.+/);
  await page.getByRole('button', { name: 'بعت', exact: true }).click();
  const sale = page.getByRole('dialog');
  await sale.getByRole('button', { name: 'سجّل البيع' }).click();
  await expect(sale.getByText(/اكتب|الكمية/).first()).toBeVisible();
  await sale.getByLabel('الكمية اللي بعتها').fill('10');
  await sale.getByRole('button', { name: 'سجّل البيع' }).click();
  await expect(sale).toBeHidden();
  await expect(page.getByText('30 BTC').first()).toBeVisible();
  await snapshot(page, 'holding-detail', project);

  await page.goto('/price-alerts');
  await page.getByRole('button', { name: 'تنبيه جديد' }).first().click();
  const alert = page.getByRole('dialog');
  await alert.getByRole('radio', { name: 'كريبتو' }).click();
  await choose(alert.getByLabel('العملة الرقمية', { exact: true }), 'BTC');
  await alert.getByLabel('السعر المستهدف').fill('70');
  await alert.getByRole('button', { name: 'ضيف التنبيه' }).click();
  await expect(alert).toBeHidden();
  await expect(page.getByText('عندك تنبيه واحد')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'alerts', project);

  await page.goto('/net-worth');
  for (const name of ['إيجار', 'شقة', 'أرض']) {
    await page.getByRole('button', { name: 'ضيف أصل' }).first().click();
    await addAsset(page, 'أصل تاني', { الاسم: name, 'قيمته دلوقتي': '100000' });
  }
  await page.getByRole('button', { name: 'ضيف أصل' }).first().click();
  const fourth = page.getByRole('dialog');
  await addAssetAttempt(fourth);
  await expect(fourth).toBeHidden();
  await snapshot(page, 'holdings-unlimited', project);
});

async function addAssetAttempt(dialog: ReturnType<Page['getByRole']>) {
  await dialog.getByRole('button', { name: 'أصل تاني', exact: true }).click();
  await dialog.getByLabel('الاسم').fill('مخزن');
  await dialog.getByLabel('قيمته دلوقتي').fill('50000');
  await dialog.getByRole('button', { name: 'ضيف الأصل' }).click();
}
