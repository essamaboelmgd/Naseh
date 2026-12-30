import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  actionsAdminPhone,
  completeSetup,
  expectNoHorizontalOverflow,
  FIXED_CODE,
  signIn,
  uniquePhone,
} from './helpers';

let admin: Page;
const RUN = Date.now().toString(36).slice(-4).toUpperCase();

test.beforeAll(async ({ browser }, info) => {
  admin = await browser.newPage();
  await signIn(admin, actionsAdminPhone(info.project.name));
  await expect(admin.getByRole('heading', { name: /عصام/ })).toBeVisible();
});
test.afterAll(() => admin.close());

async function customer(browser: Browser, project: string, name: string) {
  const page = await browser.newPage();
  await signIn(page, uniquePhone(project));
  await completeSetup(page, name);
  return page;
}

async function openCustomer(name: string) {
  await admin.goto(`/admin/users?search=${encodeURIComponent(name)}`);
  await admin
    .getByRole('link', { name: new RegExp(name) })
    .first()
    .click();
  await expect(admin.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
}

const dialog = () => admin.getByRole('dialog');

test('payment methods are ordered and removed, and a rejected order tells the person why', async ({
  browser,
}, info) => {
  test.slow();
  const project = info.project.name;
  const names = admin.getByLabel('الاسم');
  await admin.goto('/admin/payment-methods');
  await expect(admin.getByRole('button', { name: 'احفظ طرق الدفع' })).toBeVisible();
  while ((await names.count()) > 0)
    await admin.getByRole('button', { name: /^شيل / }).first().click();
  for (const [index, method] of ['إنستاباي', 'فودافون كاش'].entries()) {
    await admin.getByRole('button', { name: 'طريقة جديدة' }).click();
    await names.nth(index).fill(method);
    await admin.getByLabel('الرقم أو العنوان اللي بيتحوّل عليه').nth(index).fill('01000000000');
  }
  await admin.getByRole('button', { name: 'طلّع لفوق فودافون كاش' }).click();
  await admin.getByRole('button', { name: 'احفظ طرق الدفع' }).click();
  await expect(admin.getByRole('status')).toHaveText('اتحفظت');
  await admin.reload();
  await expect(names.first()).toHaveValue('فودافون كاش');
  await expect(names.nth(1)).toHaveValue('إنستاباي');
  await admin.getByRole('button', { name: 'شيل إنستاباي' }).click();
  await admin.getByRole('button', { name: 'احفظ طرق الدفع' }).click();
  await expect(admin.getByRole('status')).toHaveText('اتحفظت');
  await admin.reload();
  await expect(names).toHaveCount(1);

  const name = `مرفوض ${project} ${RUN}`;
  const page = await customer(browser, project, name);
  await page.goto('/subscription');
  await page.getByRole('button', { name: 'اشترك', exact: true }).first().click();
  await page.getByRole('button', { name: 'كمّل', exact: true }).click();
  await page.getByText('فودافون كاش').first().click();
  await page.getByRole('button', { name: 'حوّلت الفلوس، كمّل' }).click();
  await page.getByLabel('الرقم أو الاسم اللي حوّلت منه').fill(`NO-${project}-${RUN}`);
  await page.getByRole('button', { name: 'أكّد وابعت الطلب' }).click();
  await expect(page.getByText('طلبك وصل، بنراجعه ونفعّله')).toBeVisible();

  await admin.goto('/admin/orders');
  await admin
    .getByRole('listitem')
    .filter({ hasText: name })
    .getByRole('button', { name: 'راجع الطلب' })
    .click();
  await admin.getByRole('button', { name: 'ارفض الطلب' }).click();
  await admin.getByLabel('السبب اللي هيظهر للشخص').fill('التحويل ما وصلش');
  await admin.getByRole('button', { name: 'أكّد الرفض' }).click();
  await expect(dialog()).toHaveCount(0);
  await page.goto('/subscription');
  await expect(page.getByText('التحويل ما وصلش')).toBeVisible();
  await expect(page.getByRole('button', { name: 'اشترك', exact: true }).first()).toBeVisible();
});

test('an expense is added, edited and deleted', async ({ browserName }, info) => {
  const title = `سيرفر ${browserName} ${info.project.name} ${RUN}`;
  await admin.goto('/admin/finance');
  await admin.getByRole('button', { name: 'سجّل حركة' }).click();
  await dialog().getByLabel('النوع').selectOption('EXPENSE');
  await dialog().getByLabel('المبلغ').fill('120');
  await dialog().getByLabel('اتصرف على إيه').fill(title);
  await dialog().getByRole('button', { name: 'احفظ', exact: true }).click();
  const row = admin.getByRole('listitem').filter({ hasText: title });
  await expect(row).toContainText('120');
  await row.getByRole('button', { name: `عدّل ${title}` }).click();
  await dialog().getByLabel('المبلغ').fill('150.5');
  await dialog().getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(row).toContainText('150.5');
  await row.getByRole('button', { name: `امسح الحركة ${title}` }).click();
  await dialog().getByRole('button', { name: 'امسح الحركة' }).click();
  await expect(dialog()).toHaveCount(0);
  await expect(row).toHaveCount(0);
});

test('a code is switched off and deleted, and an offer is switched off', async ({
  browserName,
}, info) => {
  const code = `OFF${info.project.name.toUpperCase()}${RUN}`;
  await admin.goto('/admin/promo-codes');
  await admin.getByRole('button', { name: 'كود خصم جديد' }).click();
  await admin.getByLabel('الكود', { exact: true }).fill(code);
  await admin.getByLabel('الخصم', { exact: true }).fill('10');
  await admin.getByRole('button', { name: 'احفظ', exact: true }).click();
  const row = admin.getByRole('listitem').filter({ hasText: code });
  await row.getByRole('button', { name: /عدّل/ }).click();
  await dialog().getByRole('switch').first().click();
  await dialog().getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(row).toContainText('مقفول');
  await row.getByRole('button', { name: `امسح الكود ${code}` }).click();
  await dialog().getByRole('button', { name: 'امسح الكود' }).click();
  await expect(row).toHaveCount(0);

  const offer = `عرض ${browserName} ${info.project.name} ${RUN}`;
  await admin.goto('/admin/offers');
  await admin.getByRole('button', { name: 'عرض جديد' }).click();
  await dialog().getByLabel('اسم العرض').fill(offer);
  await dialog().getByLabel('الرسالة اللي هيقراها الشخص').fill('أسبوع هدية');
  await dialog().getByRole('button', { name: 'احفظ العرض' }).click();
  await expect(dialog()).toHaveCount(0);
  const heading = admin.getByRole('heading', { name: offer });
  const card = admin
    .locator('div')
    .filter({ has: heading })
    .filter({ hasText: 'عدّل العرض' })
    .last();
  await card.getByRole('button', { name: 'عدّل العرض' }).click();
  await dialog().getByRole('switch').first().click();
  await dialog().getByRole('button', { name: 'احفظ العرض' }).click();
  await expect(card).toContainText('مقفول');
});

test('phone, email and address blocks are added, and a blocked number cannot join', async ({
  page,
}, info) => {
  const phone = uniquePhone(info.project.name);
  const last = String((Date.now() % 250) + 1);
  const blocks = [
    ['PHONE', 'رقم الموبايل', phone],
    ['EMAIL', 'الإيميل', `spam-${info.project.name}-${RUN.toLowerCase()}@example.com`],
    ['IP', 'عنوان الـ IP', `203.0.113.${last}`],
  ] as const;
  await admin.goto('/admin/blocks');
  for (const [kind, , value] of blocks) {
    await admin.getByRole('button', { name: 'احظر', exact: true }).click();
    await dialog().getByLabel('هتحظر بإيه').selectOption(kind);
    await dialog().locator('input[dir="ltr"]').first().fill(value);
    await dialog().getByLabel('السبب').fill(`سبام ${RUN}`);
    await dialog().getByRole('button', { name: 'احظر', exact: true }).click();
    await expect(dialog()).toHaveCount(0);
  }
  await admin.getByPlaceholder('دوّر بالرقم أو الإيميل أو السبب').fill(`سبام ${RUN}`);
  await expect(admin.getByRole('listitem').filter({ hasText: `سبام ${RUN}` })).toHaveCount(3);
  await expectNoHorizontalOverflow(admin);

  await page.goto('/signin');
  await page.getByLabel('رقم الموبايل').fill(phone);
  await page.getByRole('button', { name: 'ابعتلي الكود' }).click();
  const code = page.getByLabel('الرقم 1');
  await expect(code.or(page.getByRole('alert')).first()).toBeVisible();
  if (await code.isVisible()) {
    await code.click();
    await page.keyboard.type(FIXED_CODE);
  }
  await expect(page.getByRole('alert').first()).toContainText('الدخول من هنا مقفول');
  await expect(page).toHaveURL(/\/signin/);

  for (let left = 3; left > 0; left -= 1) {
    const rows = admin.getByRole('listitem').filter({ hasText: `سبام ${RUN}` });
    await rows.first().getByRole('button', { name: 'شيل الحظر' }).click();
    await dialog().getByRole('button', { name: 'شيل الحظر' }).click();
    await expect(rows).toHaveCount(left - 1);
  }
});

test('a person becomes an admin and loses it again', async ({ browser }, info) => {
  const name = `مساعد ${info.project.name} ${RUN}`;
  const page = await customer(browser, info.project.name, name);
  await openCustomer(name);
  await admin.getByRole('button', { name: 'خليه أدمن' }).click();
  await dialog().getByRole('button', { name: 'خليه أدمن' }).click();
  await expect(admin.getByRole('button', { name: 'شيل صلاحية الأدمن' })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'نظرة عامة', level: 1 })).toBeVisible();
  await admin.getByRole('button', { name: 'شيل صلاحية الأدمن' }).click();
  await dialog().getByRole('button', { name: 'شيل صلاحية الأدمن' }).click();
  await expect(admin.getByRole('button', { name: 'خليه أدمن' })).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});
