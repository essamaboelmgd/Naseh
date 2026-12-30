import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  choose,
  billingAdminPhone,
  completeSetup,
  expectNoHorizontalOverflow,
  signIn,
  snapshot,
  uniquePhone,
} from './helpers';

let admin: Page;
const RUN = Date.now().toString(36).slice(-4).toUpperCase();

test.beforeAll(async ({ browser }, info) => {
  admin = await browser.newPage();
  await signIn(admin, billingAdminPhone(info.project.name));
  await expect(admin.getByRole('heading', { name: /عصام/ })).toBeVisible();
});
test.afterAll(() => admin.close());

async function customer(browser: Browser, project: string, name: string) {
  const page = await browser.newPage();
  const phone = uniquePhone(project);
  await signIn(page, phone);
  await completeSetup(page, name);
  return { page, phone };
}

async function openCustomer(name: string) {
  await admin.goto(`/admin/users?search=${encodeURIComponent(name)}`);
  await admin
    .getByRole('link', { name: new RegExp(name) })
    .first()
    .click();
  await expect(admin.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
}

test('a discounted subscription is bought, approved and refunded', async ({ browser }, info) => {
  test.slow();
  const project = info.project.name;
  const code = `E2E${project.toUpperCase()}${RUN}`;

  await admin.goto('/admin/payment-methods');
  await expect(admin.getByRole('button', { name: 'احفظ طرق الدفع' })).toBeVisible();
  if ((await admin.getByLabel('الاسم').count()) === 0) {
    await admin.getByRole('button', { name: 'طريقة جديدة' }).click();
    await admin.getByLabel('الاسم').fill('فودافون كاش');
    await admin.getByLabel('الرقم أو العنوان اللي بيتحوّل عليه').fill('01000000000');
    await admin.getByRole('button', { name: 'احفظ طرق الدفع' }).click();
    await expect(admin.getByRole('status')).toHaveText('اتحفظت');
  }

  await admin.goto('/admin/promo-codes');
  await admin.getByRole('button', { name: 'كود خصم جديد' }).click();
  await admin.getByLabel('الكود', { exact: true }).fill(code);
  await admin.getByLabel('الخصم', { exact: true }).fill('50');
  await admin.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(admin.getByText(code, { exact: true })).toBeVisible();

  const name = `مشترك ${project} ${RUN}`;
  const { page } = await customer(browser, project, name);
  await page.goto('/subscription');
  await page.getByRole('button', { name: 'اشترك', exact: true }).first().click();
  await page.getByLabel('كود خصم (اختياري)').fill(code);
  await page.getByRole('button', { name: 'طبّق الكود' }).click();
  const purchase = page.getByRole('dialog');
  await expect(purchase.getByText('39.5').last()).toBeVisible();
  await snapshot(page, 'buy-price', project);
  await page.getByRole('button', { name: 'كمّل', exact: true }).click();
  await page.getByText('فودافون كاش').first().click();
  await page.getByRole('button', { name: 'حوّلت الفلوس، كمّل' }).click();
  await page.getByLabel('الرقم أو الاسم اللي حوّلت منه').fill(`REF-${project}-${RUN}`);
  await page.getByRole('button', { name: 'أكّد وابعت الطلب' }).click();
  await expect(page.getByText('طلبك وصل، بنراجعه ونفعّله')).toBeVisible();
  await page.getByRole('button', { name: 'اقفل' }).last().click();

  await admin.goto('/admin');
  await expect(admin.getByRole('link', { name: /مستني تراجعه/ })).toBeVisible();
  await admin.getByRole('link', { name: /مستني تراجعه/ }).click();
  await expectNoHorizontalOverflow(admin);
  const waiting = admin.getByRole('listitem').filter({ hasText: name });
  await expect(waiting).toContainText('39.5');
  await waiting.getByRole('button', { name: 'راجع الطلب' }).click();
  await expect(admin.getByRole('dialog')).toContainText(`REF-${project}-${RUN}`);
  await snapshot(admin, 'admin-order', project);
  await admin.getByRole('button', { name: 'وصلت الفلوس، فعّل' }).click();
  await admin.getByRole('button', { name: 'فعّل الاشتراك' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('main').getByText('بريميوم').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'مدّد' }).first()).toBeVisible();

  await admin.goto('/admin/finance');
  await expect(admin.getByText('فودافون كاش').first()).toBeVisible();

  await admin.goto(`/admin/orders?status=APPROVED&search=${encodeURIComponent(name)}`);
  await admin.getByRole('listitem').filter({ hasText: name }).getByRole('button').click();
  await admin.getByRole('button', { name: 'سجّل استرجاع' }).click();
  await admin.getByLabel('السبب اللي هيظهر للشخص').fill('طلب إلغاء');
  await admin.getByRole('button', { name: 'أكّد الاسترجاع' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('المبلغ اترجع')).toBeVisible();
  await expect(page.getByRole('button', { name: 'اشترك', exact: true }).first()).toBeVisible();
});

test('a custom charge, a gift coupon and an offer each open a plan', async ({ browser }, info) => {
  test.slow();
  const project = info.project.name;
  const charged = await customer(browser, project, `شحن ${project} ${RUN}`);
  await openCustomer(`شحن ${project} ${RUN}`);
  await admin.getByRole('button', { name: 'شحن مخصص' }).click();
  await admin.getByLabel('عدد الأيام').fill('45');
  await admin.getByLabel('المبلغ اللي وصلك').fill('0');
  await admin.getByRole('button', { name: 'راجع قبل التفعيل' }).click();
  await expect(admin.getByRole('dialog').getByRole('status')).toContainText('هدية من غير فلوس');
  await admin.getByRole('button', { name: 'أكّد وفعّل' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(admin.getByRole('main').getByText('بريميوم').first()).toBeVisible();
  await charged.page.goto('/subscription');
  await expect(charged.page.getByRole('button', { name: 'مدّد' }).first()).toBeVisible();

  const coupon = `GIFT${project.toUpperCase()}${RUN}`;
  await admin.goto('/admin/promo-codes');
  await admin.getByRole('button', { name: /كوبونات تسجيل/ }).click();
  await admin.getByRole('button', { name: 'كوبون تسجيل جديد' }).click();
  await admin.getByLabel('الكود', { exact: true }).fill(coupon);
  await admin.getByLabel('أيام الهدية').fill('10');
  await admin.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(admin.getByText(coupon, { exact: true })).toBeVisible();
  const gifted = await customer(browser, project, `كوبون ${project} ${RUN}`);
  await gifted.page.goto('/subscription');
  await gifted.page.getByLabel('معاك كوبون هدية؟').fill(coupon);
  await gifted.page.getByRole('button', { name: 'فعّل الهدية' }).click();
  await expect(gifted.page.getByText('الهدية اتفعّلت')).toBeVisible();

  const offered = await customer(browser, project, `عرض ${project} ${RUN}`);
  const title = `عرض تجربة ${project} ${RUN}`;
  await admin.goto('/admin/offers');
  await admin.getByRole('button', { name: 'عرض جديد' }).click();
  await admin.getByLabel('اسم العرض').fill(title);
  await admin.getByLabel('الرسالة اللي هيقراها الشخص').fill(`هدية ليك ${project} ${RUN}`);
  await choose(admin.getByLabel('مين يشوف العرض'), { label: 'كل اللي على المجاني' });
  await admin.getByLabel('أيام الهدية').fill('14');
  await admin.getByRole('button', { name: 'احفظ العرض' }).click();
  await expect(admin.getByText(title)).toBeVisible();
  await expectNoHorizontalOverflow(admin);
  await offered.page.goto('/subscription');
  const offer = offered.page.getByRole('region', { name: 'عرض ليك' });
  await expect(offer).toBeVisible();
  await snapshot(offered.page, 'offer', project);
  await offer.getByRole('button', { name: 'خد العرض' }).click();
  await expect(offered.page.getByRole('button', { name: 'مدّد' }).first()).toBeVisible();
});

test('a plan is added, edited and deleted', async ({ browser }, info) => {
  const project = info.project.name;
  const name = `باقة ${project} ${RUN}`;
  await admin.goto('/admin/plans');
  await admin.getByRole('button', { name: 'باقة جديدة' }).click();
  await admin.getByLabel('الاسم بالعربي').fill(name);
  await admin.getByLabel('الاسم بالإنجليزي').fill(`Plan ${project} ${RUN}`);
  await admin.getByLabel('سعر الشهر').fill('30');
  await admin.getByLabel('سعر السنة').fill('300');
  await admin.getByRole('switch', { name: /ظاهرة للبيع/ }).click();
  await admin.getByRole('button', { name: 'احفظ الباقة' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(admin.getByRole('heading', { name })).toBeVisible();
  await snapshot(admin, 'admin-plans', project);

  const visitor = await browser.newPage();
  await visitor.goto('/#plans');
  await expect(visitor.getByRole('heading', { name, exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(visitor);
  await visitor.close();

  await admin.getByRole('button', { name: `عدّل باقة ${name}` }).click();
  await admin.getByLabel('سعر الشهر').fill('35');
  await admin.getByRole('button', { name: 'احفظ الباقة' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(admin.getByText('35', { exact: true }).last()).toBeVisible();

  await admin.getByRole('button', { name: `امسح باقة ${name}` }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'امسح الباقة' }).click();
  await expect(admin.getByRole('heading', { name })).toHaveCount(0);
});

test('a notification reaches one user, and a block stops them signing in', async ({
  browser,
}, info) => {
  const project = info.project.name;
  const name = `محظور ${project} ${RUN}`;
  const target = await customer(browser, project, name);
  await openCustomer(name);
  await admin.getByRole('button', { name: 'ابعت إشعار' }).click();
  await admin.getByLabel('العنوان').fill('أهلًا بيك');
  await admin.getByLabel('الكلام').fill('جرّب تضيف ميزانية');
  await choose(admin.getByLabel('لما يضغط عليه يفتح'), '/budgets');
  await admin.getByRole('button', { name: 'راجع قبل الإرسال' }).click();
  await expect(admin.getByRole('dialog').getByRole('status')).toContainText('مستخدم واحد');
  await admin.getByRole('button', { name: 'ابعت الإشعار' }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await target.page.goto('/notifications');
  await target.page.getByRole('button', { name: /^أهلًا بيك/ }).click();
  await expect(target.page).toHaveURL(/\/budgets$/);

  for (const tab of ['الاشتراك والدفع', 'فلوسه', 'الأجهزة والسجل', 'البيانات']) {
    await admin.getByRole('button', { name: tab }).click();
    await expect(admin.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
    await expectNoHorizontalOverflow(admin);
  }

  await admin.getByRole('button', { name: 'احظر', exact: true }).click();
  await admin.getByLabel('السبب').fill('تجربة الحظر');
  await admin.getByRole('dialog').getByRole('button', { name: 'احظر', exact: true }).click();
  await expect(admin.getByRole('button', { name: 'رجّع الحساب' })).toBeVisible();
  await target.page.reload();
  await expect(target.page).toHaveURL(/\/signin$/);

  await admin.goto('/admin/blocks');
  await admin.getByLabel('بحث').last().fill('تجربة الحظر');
  const row = admin.getByRole('listitem').filter({ hasText: target.phone.slice(1) });
  await expect(row).toContainText('تجربة الحظر');
  await expectNoHorizontalOverflow(admin);
  await row.getByRole('button', { name: 'شيل الحظر' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'شيل الحظر' }).click();
  await expect(row).toHaveCount(0);
});

test('ad spend shows in marketing and finance', async ({ browserName }, info) => {
  const source = `src_${browserName}_${info.project.name}`;
  await admin.goto('/admin/marketing');
  await admin.getByRole('button', { name: 'سجّل صرف إعلان' }).click();
  await admin.getByLabel('المبلغ').fill('125');
  await admin.getByLabel('المصدر (utm_source)').fill(source);
  await admin.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(admin.getByText(source).filter({ visible: true }).first()).toBeVisible();
  await expectNoHorizontalOverflow(admin);
  await admin.goto('/admin/finance');
  await expect(admin.getByText(source).filter({ visible: true }).first()).toBeVisible();
  await expectNoHorizontalOverflow(admin);
  await snapshot(admin, 'admin-finance', info.project.name);
  for (const path of ['analytics', 'broadcasts', 'audit', 'investment-types', 'more']) {
    await admin.goto(`/admin/${path}`);
    await expect(admin.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(admin.getByRole('alert')).toHaveCount(0);
    await expectNoHorizontalOverflow(admin);
    await snapshot(admin, `admin-${path}`, info.project.name);
  }
});
