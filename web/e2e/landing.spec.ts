import { expect, test } from '@playwright/test';
import { choose, expectNoHorizontalOverflow, snapshot, uniquePhone } from './helpers';

test('public landing fits the viewport and opens its sections', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('فلوسك بتتسجل');
  await expect(page.getByRole('heading', { name: 'كل فلوسك في مكان واحد' })).toBeVisible();
  await page.getByRole('button', { name: /بيشتغل على آيفون/ }).click();
  await expect(page.getByRole('button', { name: /بيشتغل على آيفون/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page
    .getByRole('link', { name: /Google Play/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/download\?platform=android$/);
});

test('waitlist mode closes new accounts and keeps sign-in open', async ({ page }, info) => {
  await page.route('**/v1/public/launch', (route) =>
    route.fulfill({ json: { waitlist: true, founderOffer: true } }),
  );
  await page.goto('/welcome');
  await expect(page.getByRole('link', { name: 'انضم لقايمة الانتظار' }).first()).toBeVisible();
  await page.locator('#plans').scrollIntoViewIfNeeded();
  await snapshot(page, 'waitlist-plans', info.project.name);

  await page.goto('/signin');
  await expect(page.getByRole('button', { name: 'ابعتلي الكود' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'حساب جديد' })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'waitlist-signin', info.project.name);
  await page.getByRole('link', { name: 'انضم لقايمة الانتظار' }).click();
  await expect(page).toHaveURL(/\/waitlist$/);
  await expect(
    page.getByRole('heading', { name: 'احجز مكانك في ناصح قبل ما نفتح.' }),
  ).toBeVisible();
  await snapshot(page, 'waitlist-page', info.project.name);
  await page.getByRole('link', { name: /عندك حساب/ }).click();
  await expect(page).toHaveURL(/\/signin$/);
});

test('joining the waitlist from an ad, then joining again', async ({ page }, info) => {
  await page.route('**/v1/public/launch', (route) =>
    route.fulfill({ json: { waitlist: true, founderOffer: true } }),
  );
  const phone = uniquePhone(info.project.name);
  const join = async () => {
    await page.goto('/waitlist?utm_source=tiktok&utm_campaign=v1');
    await page.getByLabel('الاسم').fill(`منى ${info.project.name}`);
    await page.getByLabel('رقم الموبايل').fill(phone);
    await page.getByLabel('الإيميل').fill(`m${phone}@example.com`);
    await choose(page.getByLabel('المحافظة'), 'giza');
  };
  await page.goto('/waitlist');
  await page.getByRole('button', { name: 'احجز مكاني' }).click();
  await expect(page.getByText('اختار محافظتك.')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'waitlist-errors', info.project.name);

  await join();
  const sent = page.waitForRequest(
    (request) => request.method() === 'POST' && /\/v1\/waitlist\/?$/.test(request.url()),
  );
  await page.getByRole('button', { name: 'احجز مكاني' }).click();
  expect((await sent).postDataJSON()).toMatchObject({ utmSource: 'tiktok', utmCampaign: 'v1' });
  await expect(page.getByRole('heading', { name: 'إنت عضو مؤسس' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'waitlist-joined', info.project.name);

  await join();
  await page.getByRole('button', { name: 'احجز مكاني' }).click();
  await expect(page.getByRole('heading', { name: 'إنت مسجل قبل كده' })).toBeVisible();
});

test('password mode asks for phone, email and password only', async ({ page }, info) => {
  await page.route('**/v1/auth/providers', (route) =>
    route.fulfill({
      json: {
        phone: false,
        phoneSignUp: 'password',
        email: false,
        password: true,
        google: false,
        apple: false,
      },
    }),
  );
  await page.goto('/signin');
  await expect(page.getByLabel('رقم الموبايل أو الإيميل')).toBeVisible();
  await expect(page.getByText(/Google|Apple/)).toHaveCount(0);
  await snapshot(page, 'password-signin', info.project.name);
  await page.getByRole('button', { name: 'حساب جديد' }).click();
  await page.getByLabel('رقم الموبايل').fill(uniquePhone(info.project.name));
  await page.getByLabel('الإيميل').fill('new@example.com');
  await page.getByLabel('كلمة المرور', { exact: true }).fill('a long test password');
  await expectNoHorizontalOverflow(page);
  await snapshot(page, 'password-signup', info.project.name);
});

test('every public page has its own title, canonical link and contact email', async ({ page }) => {
  await page.route('**/v1/public/launch', (route) =>
    route.fulfill({ json: { waitlist: true, founderOffer: true } }),
  );
  for (const path of ['welcome', 'waitlist', 'privacy', 'terms', 'help']) {
    await page.goto(`/${path}`);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      new RegExp(`/${path}/$`),
    );
    await expect(page.locator('meta[name=description]')).toHaveCount(1);
  }
  await page.goto('/privacy');
  await expect(page.getByRole('link', { name: 'getnaseh@gmail.com' })).toBeVisible();
  expect((await page.request.get('/robots.txt')).headers()['content-type']).toContain('text/plain');
  expect(await (await page.request.get('/sitemap.xml')).text()).toContain('/waitlist/');
});
